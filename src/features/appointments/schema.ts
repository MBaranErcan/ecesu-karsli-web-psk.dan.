import { z } from "zod";

export const MEETING_PREFERENCES = ["online", "yuz-yuze-ankara", "farketmez"] as const;

export const APPOINTMENT_REASONS = [
  "kaygi",
  "sinav-sureci",
  "aile-ici-iletisim",
  "ozsaygi",
  "anlam-arayisi",
  "ebeveyn-danismanligi",
  "diger",
] as const;

export const APPOINTMENT_STATUSES = [
  "yeni",
  "iletisime-gecildi",
  "planlandi",
  "kapandi",
] as const;

export type MeetingPreference = (typeof MEETING_PREFERENCES)[number];
export type AppointmentReason = (typeof APPOINTMENT_REASONS)[number];
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export interface ValidationMessages {
  fullName: string;
  age: string;
  phone: string;
  email: string;
  preference: string;
  reason: string;
  message: string;
  consent: string;
}

/** İzin verilen karakter biçimi (rakam, boşluk, +, parantez, tire, nokta). */
const phonePattern = /^[+(\d][\d\s().-]{6,24}$/;

/** Geçerli 10 haneli Türkiye ulusal numarası (5xx mobil, 2xx/3xx/4xx sabit, 850 VoIP). */
const TR_NATIONAL_PHONE = /^(?:5\d{9}|[234]\d{9}|850\d{7})$/;

/**
 * +90 dışındaki uluslararası numaraları genel E.164 uzunluğunda (7–15 rakam) kabul eder;
 * +90 ile başlayan veya ülke kodu olmadan girilen Türkiye numaralarında 10 hane ve geçerli ön ek kontrolü yapar.
 */
export function isValidPhoneNumber(raw: string): boolean {
  const trimmed = raw.trim();
  if (!phonePattern.test(trimmed)) return false;

  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return false;

  // Uluslararası biçim (+... veya 00...)
  if (trimmed.startsWith("+") || digits.startsWith("00")) {
    const intlDigits = trimmed.startsWith("+") ? digits : digits.slice(2);
    if (intlDigits.startsWith("90")) {
      return TR_NATIONAL_PHONE.test(intlDigits.slice(2));
    }
    return intlDigits.length >= 7 && intlDigits.length <= 15 && !intlDigits.startsWith("0");
  }

  // Ülke kodsuz girilen Türkiye numarası: 05xx..., 5xx..., 905xx..., 0312...
  let local = digits;
  if (local.startsWith("90") && local.length === 12) {
    local = local.slice(2);
  } else if (local.startsWith("0")) {
    local = local.slice(1);
  }

  return TR_NATIONAL_PHONE.test(local);
}

export function appointmentSchema(messages: ValidationMessages) {
  return z.object({
    fullName: z.string().trim().min(2, messages.fullName).max(120, messages.fullName),
    age: z
      .string()
      .trim()
      .refine((value) => {
        if (!/^\d+$/.test(value)) return false;
        const parsed = Number(value);
        return Number.isInteger(parsed) && parsed >= 0 && parsed <= 120;
      }, messages.age)
      .transform((value) => Number(value)),
    phone: z.string().trim().refine(isValidPhoneNumber, messages.phone),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .refine(
        (value) => value === "" || (value.length <= 160 && z.string().email().safeParse(value).success),
        messages.email,
      ),
    meetingPreference: z.enum(MEETING_PREFERENCES, { message: messages.preference }),
    reason: z.enum(APPOINTMENT_REASONS, { message: messages.reason }),
    message: z
      .string()
      .transform((value) => value.replace(/\r\n/g, "\n").trim())
      .refine((value) => value.length <= 1500, messages.message)
      .optional()
      .or(z.literal("")),
    consent: z.literal("on", { message: messages.consent }),
  });
}

export type AppointmentInput = z.infer<ReturnType<typeof appointmentSchema>>;
