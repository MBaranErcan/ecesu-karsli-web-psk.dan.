import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { rateLimit } from "@/lib/rate-limit";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AnalyticsChannel, AnalyticsDevice } from "@/types/database";

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|headless|lighthouse|pagespeed|pingdom|uptime|vercel-screenshot|curl|wget|python-requests|httpx|axios|postman|insomnia|facebookexternalhit|twitterbot|telegrambot|discordbot|bingpreview|ahrefs|semrush|mj12bot|yandexbot|bytespider|gptbot|claudebot/i;

const AD_MEDIUM_PATTERN =
  /\b(cpc|ppc|paid|reklam|ads?|sponsored|display|paid_social|social_paid|meta_ads|google_ads)\b/i;

const payloadSchema = z.object({
  eventType: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9_-]+$/i),
  sessionId: z
    .string()
    .trim()
    .min(8)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),
  path: z.string().trim().min(1).max(300),
  referrerHost: z.string().trim().max(120).nullable().optional(),
  utmSource: z.string().trim().max(100).nullable().optional(),
  utmMedium: z.string().trim().max(100).nullable().optional(),
  utmCampaign: z.string().trim().max(120).nullable().optional(),
  utmContent: z.string().trim().max(120).nullable().optional(),
  adClick: z.enum(["gclid", "fbclid", "ttclid"]).nullable().optional(),
});

function cleanOptional(value: string | null | undefined, maxLen: number): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase().slice(0, maxLen);
  return trimmed || null;
}

function normalizePath(raw: string): string {
  const withoutQuery = raw.split("?")[0].split("#")[0].trim();
  const withSlash = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  const normalized = withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : "/";
  return normalized.slice(0, 300);
}

function detectLocaleFromPath(path: string): string | null {
  const first = path.split("/").filter(Boolean)[0];
  return isLocale(first) ? first : null;
}

function detectDevice(userAgent: string): AnalyticsDevice {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    return "tablet";
  }
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini|fban|fbav|instagram/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

function decodeHeader(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return decodeURIComponent(trimmed).slice(0, 100);
  } catch {
    return trimmed.slice(0, 100);
  }
}

function classifyTraffic(input: {
  referrerHost: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  adClick: "gclid" | "fbclid" | "ttclid" | null;
}): { channel: AnalyticsChannel; isAd: boolean } {
  const src = input.utmSource ?? "";
  const med = input.utmMedium ?? "";
  const ref = input.referrerHost ?? "";

  const isAd = Boolean(
    input.adClick ||
      AD_MEDIUM_PATTERN.test(med) ||
      /\b(ads|reklam)\b/i.test(src) ||
      (input.utmCampaign && med !== "bio" && med !== "organic" && med !== "profile" && med !== "share"),
  );

  if (isAd) {
    if (src.includes("insta") || src === "ig" || ref.includes("instagram")) {
      return { channel: "ad_instagram", isAd: true };
    }
    if (input.adClick === "gclid" || src.includes("google") || ref.includes("google")) {
      return { channel: "ad_google", isAd: true };
    }
    if (input.adClick === "ttclid" || src.includes("tiktok") || ref.includes("tiktok")) {
      return { channel: "ad_tiktok", isAd: true };
    }
    if (input.adClick === "fbclid" || src.includes("facebook") || src === "fb" || src.includes("meta") || ref.includes("facebook")) {
      return { channel: "ad_facebook", isAd: true };
    }
    return { channel: "ad_other", isAd: true };
  }

  const combined = `${src} ${ref}`;
  if (combined.includes("instagram") || src === "ig") {
    return { channel: "instagram", isAd: false };
  }
  if (combined.includes("google")) {
    return { channel: "google", isAd: false };
  }
  if (combined.includes("whatsapp") || combined.includes("wa.me")) {
    return { channel: "whatsapp", isAd: false };
  }
  if (combined.includes("facebook") || src === "fb" || combined.includes("fb.com")) {
    return { channel: "facebook", isAd: false };
  }
  if (combined.includes("linkedin") || combined.includes("lnkd.in")) {
    return { channel: "linkedin", isAd: false };
  }
  if (combined.includes("youtube") || combined.includes("youtu.be")) {
    return { channel: "youtube", isAd: false };
  }
  if (ref || src) {
    return { channel: "referral", isAd: false };
  }
  return { channel: "direct", isAd: false };
}

function clientRateKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return `track:${ip}`;
}

export async function POST(request: NextRequest) {
  const userAgent = request.headers.get("user-agent") ?? "";
  if (!userAgent || BOT_UA_PATTERN.test(userAgent)) {
    return new NextResponse(null, { status: 204 });
  }

  const limited = rateLimit(clientRateKey(request), 120, 60 * 1000);
  if (!limited.success) {
    return new NextResponse(null, { status: 204 });
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (!rawText || rawText.length > 4096) {
    return new NextResponse(null, { status: 400 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) {
    return new NextResponse(null, { status: 400 });
  }

  const data = parsed.data;
  const path = normalizePath(data.path);

  // Admin veya API yollarını asla kaydetme.
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/")) {
    return new NextResponse(null, { status: 204 });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return new NextResponse(null, { status: 204 });
  }

  const referrerHost = cleanOptional(data.referrerHost, 120);
  const utmSource = cleanOptional(data.utmSource, 100);
  const utmMedium = cleanOptional(data.utmMedium, 100);
  const utmCampaign = cleanOptional(data.utmCampaign, 120);
  const utmContent = cleanOptional(data.utmContent, 120);
  const adClick = data.adClick ?? null;

  const { channel, isAd } = classifyTraffic({
    referrerHost,
    utmSource,
    utmMedium,
    utmCampaign,
    adClick,
  });

  const country = request.headers.get("x-vercel-ip-country")?.trim().toUpperCase().slice(0, 8) || null;
  const city = decodeHeader(request.headers.get("x-vercel-ip-city"));
  const device = detectDevice(userAgent);
  const locale = detectLocaleFromPath(path);

  const { error } = await supabase.from("analytics_events").insert({
    event_type: data.eventType.toLowerCase(),
    session_id: data.sessionId,
    path,
    locale,
    referrer_host: referrerHost,
    channel,
    is_ad: isAd,
    utm_source: utmSource,
    utm_medium: utmMedium,
    utm_campaign: utmCampaign,
    utm_content: utmContent,
    device,
    country,
    city,
  });

  if (error) {
    // Tablo henüz oluşturulmamışsa veya geçici hata varsa site deneyimini etkileme.
    console.error("Analytics event insert failed:", {
      code: error.code,
      message: error.message,
    });
  }

  return new NextResponse(null, { status: 204 });
}
