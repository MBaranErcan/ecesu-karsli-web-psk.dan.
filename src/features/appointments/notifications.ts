import { adminCopy } from "@/features/admin/copy";
import type { Locale } from "@/i18n/config";
import { getSettings } from "@/lib/data/settings";
import { env } from "@/lib/env";
import type { AppointmentReason, MeetingPreference } from "./schema";

export interface AppointmentNotificationPayload {
  fullName: string;
  age: number;
  phone: string;
  email: string | null;
  meetingPreference: MeetingPreference;
  reason: AppointmentReason;
  message: string | null;
  locale: Locale;
  createdAt?: string;
}

export interface NotificationContent {
  subject: string;
  text: string;
  html: string;
  whatsappText: string;
}

export interface NotificationChannelResult {
  channel: "email" | "whatsapp-callmebot" | "whatsapp-cloud";
  status: "sent" | "skipped" | "failed";
  error?: string;
}

const REQUEST_TIMEOUT_MS = 10_000;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Telefon numarasını yalnızca rakamlara indirger; TR 05xx formatını 905xx yapar. */
export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("05")) {
    return `9${digits}`;
  }
  if (digits.length === 10 && digits.startsWith("5")) {
    return `90${digits}`;
  }
  return digits;
}

export function parseEmailRecipients(raw: string): string[] {
  return raw
    .split(/[,;]+/)
    .map((item) => item.trim())
    .filter((item) => item.includes("@"));
}

function formatIstanbulDateTime(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function truncateText(text: string, maxLength: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength - 1).trimEnd()}…`;
}

export function buildAppointmentNotificationContent(
  payload: AppointmentNotificationPayload,
  siteUrl = env.siteUrl,
): NotificationContent {
  const preferenceLabel = adminCopy.preferences[payload.meetingPreference] ?? payload.meetingPreference;
  const reasonLabel = adminCopy.reasons[payload.reason] ?? payload.reason;
  const createdAtLabel = formatIstanbulDateTime(payload.createdAt);
  const adminUrl = `${siteUrl.replace(/\/$/, "")}/admin/talepler`;
  const emailValue = payload.email?.trim() || "";
  const messageText = payload.message?.trim() || "—";
  const waDigits = normalizePhoneDigits(payload.phone);
  const waQuickLink = waDigits.length >= 10 ? `https://wa.me/${waDigits}` : "";

  const subject = `Yeni Randevu Talebi: ${payload.fullName}`;

  const textLines = [
    "Yeni bir randevu talebi alındı.",
    "",
    `Ad Soyad: ${payload.fullName}`,
    `Yaş: ${payload.age}`,
    `Telefon: ${payload.phone}`,
    `E-posta: ${emailValue || "—"}`,
    `Görüşme tercihi: ${preferenceLabel}`,
    `Başvuru nedeni: ${reasonLabel}`,
    `Form dili: ${payload.locale.toUpperCase()}`,
    ...(createdAtLabel ? [`Tarih: ${createdAtLabel}`] : []),
    "",
    "Not / Mesaj:",
    messageText,
    "",
    `Yönetim paneli: ${adminUrl}`,
    ...(waQuickLink ? [`WhatsApp'tan yaz: ${waQuickLink}`] : []),
  ];

  const rows: Array<[string, string]> = [
    ["Ad Soyad", escapeHtml(payload.fullName)],
    ["Yaş", escapeHtml(String(payload.age))],
    [
      "Telefon",
      `<a href="tel:${escapeHtml(payload.phone.replace(/[^\d+]/g, ""))}" style="color:#2f483d;text-decoration:none;">${escapeHtml(payload.phone)}</a>${
        waQuickLink
          ? ` &nbsp;·&nbsp; <a href="${escapeHtml(waQuickLink)}" style="color:#2f483d;text-decoration:underline;">WhatsApp</a>`
          : ""
      }`,
    ],
    [
      "E-posta",
      emailValue
        ? `<a href="mailto:${escapeHtml(emailValue)}" style="color:#2f483d;text-decoration:none;">${escapeHtml(emailValue)}</a>`
        : "—",
    ],
    ["Görüşme tercihi", escapeHtml(preferenceLabel)],
    ["Başvuru nedeni", escapeHtml(reasonLabel)],
    ["Form dili", escapeHtml(payload.locale.toUpperCase())],
    ...(createdAtLabel ? [["Tarih", escapeHtml(createdAtLabel)] as [string, string]] : []),
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) =>
        `<tr>` +
        `<td style="padding:10px 12px;border-bottom:1px solid #ece8e1;color:#6c665d;font-size:13px;width:150px;vertical-align:top;">${label}</td>` +
        `<td style="padding:10px 12px;border-bottom:1px solid #ece8e1;color:#23201c;font-size:14px;font-weight:500;">${value}</td>` +
        `</tr>`,
    )
    .join("");

  const escapedMessageHtml = escapeHtml(messageText).replace(/\n/g, "<br />");

  const html = `<!doctype html>
<html lang="tr">
  <body style="margin:0;padding:24px;background-color:#f7f5f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#23201c;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6e0d6;border-radius:12px;overflow:hidden;">
      <div style="padding:22px 24px;background:#2f483d;color:#ffffff;">
        <p style="margin:0;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">Randevu Bildirimi</p>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:600;">Yeni randevu talebi alındı</h1>
      </div>
      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;">
          ${rowsHtml}
        </table>
        <div style="margin-top:18px;padding:14px 16px;background:#faf8f4;border:1px solid #ece8e1;border-radius:8px;">
          <p style="margin:0 0 6px;font-size:12px;color:#6c665d;text-transform:uppercase;letter-spacing:0.06em;">Mesaj</p>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#23201c;">${escapedMessageHtml}</p>
        </div>
        <div style="margin-top:22px;">
          <a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:11px 18px;background:#2f483d;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:500;">
            Talebi Panelde Görüntüle
          </a>
        </div>
      </div>
    </div>
  </body>
</html>`;

  const whatsappLines = [
    "*Yeni Randevu Talebi*",
    `Ad Soyad: ${payload.fullName}`,
    `Yaş: ${payload.age}`,
    `Tel: ${payload.phone}`,
    ...(emailValue ? [`E-posta: ${emailValue}`] : []),
    `Tercih: ${preferenceLabel}`,
    `Neden: ${reasonLabel}`,
    ...(payload.message?.trim() ? [`Not: ${truncateText(payload.message, 400)}`] : []),
    `Panel: ${adminUrl}`,
  ];

  return {
    subject,
    text: textLines.join("\n"),
    html,
    whatsappText: whatsappLines.join("\n"),
  };
}

export async function sendEmailNotification(params: {
  apiKey: string;
  from: string;
  to: string[];
  replyTo?: string | null;
  content: NotificationContent;
  fetchImpl?: typeof fetch;
}): Promise<NotificationChannelResult> {
  if (!params.apiKey || params.to.length === 0) {
    return { channel: "email", status: "skipped" };
  }

  const doFetch = params.fetchImpl ?? fetch;
  const replyTo = params.replyTo?.trim();
  try {
    const response = await doFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: params.from,
        to: params.to,
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: params.content.subject,
        html: params.content.html,
        text: params.content.text,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      const error = `Resend HTTP ${response.status}: ${body.slice(0, 300)}`;
      console.error("Appointment email notification failed:", error);
      return { channel: "email", status: "failed", error };
    }

    return { channel: "email", status: "sent" };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error("Appointment email notification error:", error);
    return { channel: "email", status: "failed", error };
  }
}

export async function sendCallMeBotNotification(params: {
  phone: string;
  apiKey: string;
  text: string;
  fetchImpl?: typeof fetch;
}): Promise<NotificationChannelResult> {
  const phone = normalizePhoneDigits(params.phone);
  if (!phone || !params.apiKey) {
    return { channel: "whatsapp-callmebot", status: "skipped" };
  }

  const doFetch = params.fetchImpl ?? fetch;
  try {
    const url = new URL("https://api.callmebot.com/whatsapp.php");
    url.searchParams.set("phone", `+${phone}`);
    url.searchParams.set("text", params.text);
    url.searchParams.set("apikey", params.apiKey);

    const response = await doFetch(url.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      const error = `CallMeBot HTTP ${response.status}: ${body.slice(0, 300)}`;
      console.error("Appointment CallMeBot notification failed:", error);
      return { channel: "whatsapp-callmebot", status: "failed", error };
    }

    return { channel: "whatsapp-callmebot", status: "sent" };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error("Appointment CallMeBot notification error:", error);
    return { channel: "whatsapp-callmebot", status: "failed", error };
  }
}

export async function sendWhatsAppCloudNotification(params: {
  accessToken: string;
  phoneNumberId: string;
  to: string;
  text: string;
  templateName?: string;
  templateLang?: string;
  payload: AppointmentNotificationPayload;
  fetchImpl?: typeof fetch;
}): Promise<NotificationChannelResult> {
  const to = normalizePhoneDigits(params.to);
  if (!params.accessToken || !params.phoneNumberId || !to) {
    return { channel: "whatsapp-cloud", status: "skipped" };
  }

  const doFetch = params.fetchImpl ?? fetch;
  const preferenceLabel =
    adminCopy.preferences[params.payload.meetingPreference] ?? params.payload.meetingPreference;
  const reasonLabel = adminCopy.reasons[params.payload.reason] ?? params.payload.reason;

  const body = params.templateName
    ? {
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: params.templateName,
          language: { code: params.templateLang || "tr" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: params.payload.fullName },
                { type: "text", text: params.payload.phone },
                { type: "text", text: preferenceLabel },
                { type: "text", text: reasonLabel },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: params.text, preview_url: false },
      };

  try {
    const response = await doFetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(params.phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      const responseText = await response.text().catch(() => "");
      const error = `WhatsApp Cloud HTTP ${response.status}: ${responseText.slice(0, 300)}`;
      console.error("Appointment WhatsApp Cloud notification failed:", error);
      return { channel: "whatsapp-cloud", status: "failed", error };
    }

    return { channel: "whatsapp-cloud", status: "sent" };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error("Appointment WhatsApp Cloud notification error:", error);
    return { channel: "whatsapp-cloud", status: "failed", error };
  }
}

/**
 * Yeni randevu talebi için yapılandırılmış e-posta ve WhatsApp bildirimlerini paralel gönderir.
 * Hata durumunda fırlatmaz; yalnızca loglar.
 */
export async function notifyNewAppointment(
  payload: AppointmentNotificationPayload,
): Promise<NotificationChannelResult[]> {
  try {
    const content = buildAppointmentNotificationContent(payload);

    let emailRecipients = parseEmailRecipients(env.notificationEmailTo);
    if (env.resendApiKey && emailRecipients.length === 0) {
      try {
        const settings = await getSettings("tr");
        if (settings.contact.email) {
          emailRecipients = parseEmailRecipients(settings.contact.email);
        }
      } catch (err) {
        console.error("Failed to read fallback contact email from settings:", err);
      }
    }

    const tasks: Array<Promise<NotificationChannelResult>> = [
      sendEmailNotification({
        apiKey: env.resendApiKey,
        from: env.notificationEmailFrom,
        to: emailRecipients,
        replyTo: payload.email,
        content,
      }),
      sendCallMeBotNotification({
        phone: env.callMeBotPhone,
        apiKey: env.callMeBotApiKey,
        text: content.whatsappText,
      }),
      sendWhatsAppCloudNotification({
        accessToken: env.whatsappCloudAccessToken,
        phoneNumberId: env.whatsappCloudPhoneNumberId,
        to: env.whatsappCloudTo,
        text: content.whatsappText,
        templateName: env.whatsappCloudTemplateName || undefined,
        templateLang: env.whatsappCloudTemplateLang || "tr",
        payload,
      }),
    ];

    const settled = await Promise.allSettled(tasks);
    return settled.map((result, index) => {
      if (result.status === "fulfilled") return result.value;
      const channel = (["email", "whatsapp-callmebot", "whatsapp-cloud"] as const)[index];
      return {
        channel,
        status: "failed",
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
      };
    });
  } catch (err) {
    console.error("Unexpected notification dispatch error:", err);
    return [];
  }
}
