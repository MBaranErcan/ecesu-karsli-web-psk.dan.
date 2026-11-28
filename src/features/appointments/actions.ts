"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { getDictionary } from "@/i18n";
import { defaultLocale, isLocale } from "@/i18n/config";
import { rateLimit } from "@/lib/rate-limit";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { notifyNewAppointment } from "./notifications";
import { appointmentSchema } from "./schema";
import type { AppointmentFormState, AppointmentFormValues } from "./state";

function readString(formData: FormData, key: string): string {
  const entry = formData.get(key);
  return typeof entry === "string" ? entry : "";
}

function readValues(formData: FormData): AppointmentFormValues {
  return {
    fullName: readString(formData, "fullName"),
    age: readString(formData, "age"),
    phone: readString(formData, "phone"),
    email: readString(formData, "email"),
    meetingPreference: readString(formData, "meetingPreference"),
    reason: readString(formData, "reason"),
    message: readString(formData, "message").replace(/\r\n/g, "\n"),
    consent: readString(formData, "consent") === "on",
  };
}

/** Ters proxy arkasındaki gerçek istemci adresini bulmaya çalışır. */
async function clientKey(): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || headerList.get("x-real-ip") || "unknown";
  return `appointment:${ip}`;
}

export async function submitAppointment(
  prevState: AppointmentFormState,
  formData: FormData,
): Promise<AppointmentFormState> {
  const rawLocale = readString(formData, "locale");
  const locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const dict = getDictionary(locale);
  const copy = dict.appointment;

  // Bot koruması 1: gizli alan (honeypot) doldurulmuş olmamalı.
  if (readString(formData, "website").trim() !== "") {
    return { status: "success" };
  }

  const values = readValues(formData);
  const attempt = (prevState.attempt ?? 0) + 1;
  const fail = (
    details: Pick<AppointmentFormState, "message" | "fieldErrors">,
  ): AppointmentFormState => ({
    status: "error",
    ...details,
    values,
    attempt,
  });

  // Bot koruması 2: form insan hızında doldurulmuş olmalı.
  // İstemci saati sunucudan ilerideyse (negatif fark) kullanıcıyı hatalı engelleme.
  const startedAt = Number(readString(formData, "startedAt") || 0);
  const elapsed = Date.now() - startedAt;
  if (Number.isFinite(startedAt) && startedAt > 0 && elapsed >= 0 && elapsed < 2500) {
    return fail({ message: copy.genericError });
  }

  try {
    const limited = rateLimit(await clientKey(), 5, 10 * 60 * 1000);
    if (!limited.success) {
      return fail({ message: copy.rateLimited });
    }

    const parsed = appointmentSchema(copy.validation).safeParse({
      fullName: values.fullName,
      age: values.age,
      phone: values.phone,
      email: values.email,
      meetingPreference: values.meetingPreference,
      reason: values.reason,
      message: values.message,
      consent: values.consent ? "on" : "",
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "form");
        if (!fieldErrors[field]) fieldErrors[field] = issue.message;
      }
      return fail({ fieldErrors });
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      return fail({ message: copy.notConfigured });
    }

    const value = parsed.data;

    // Aynı e-posta (veya e-posta girilmediyse aynı telefon) ile kısa aralıkla tekrar gönderimi engelle.
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const duplicateQuery = supabase
      .from("appointment_requests")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
    const { count, error: countError } = value.email
      ? await duplicateQuery.eq("email", value.email)
      : await duplicateQuery.eq("phone", value.phone);

    if (countError) {
      console.error("Appointment duplicate check failed:", {
        code: countError.code,
        message: countError.message,
        details: countError.details,
        hint: countError.hint,
      });
    }

    if ((count ?? 0) >= 2) {
      return fail({ message: copy.rateLimited });
    }

    const { error } = await supabase.from("appointment_requests").insert({
      full_name: value.fullName,
      age: value.age,
      phone: value.phone,
      email: value.email || "",
      meeting_preference: value.meetingPreference,
      reason: value.reason,
      message: value.message ? value.message : null,
      consent: true,
      locale,
      status: "yeni",
    });

    if (error) {
      console.error("Appointment insert failed:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return fail({ message: copy.genericError });
    }

    after(async () => {
      await notifyNewAppointment({
        fullName: value.fullName,
        age: value.age,
        phone: value.phone,
        email: value.email || null,
        meetingPreference: value.meetingPreference,
        reason: value.reason,
        message: value.message ? value.message : null,
        locale,
        createdAt: new Date().toISOString(),
      });
    });

    return { status: "success" };
  } catch (err) {
    console.error("Appointment submission error:", err);
    return fail({ message: copy.genericError });
  }
}
