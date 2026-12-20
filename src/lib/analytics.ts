/**
 * Gizlilik dostu, çerezsiz 1st-party ölçümleme.
 *
 * - Çerez kullanmaz, IP adresi veya form içeriği (ad, telefon, e-posta, mesaj) göndermez.
 * - Oturum boyunca yalnızca sekme içi anonim bir oturum kimliği ve ilk giriş kaynağı
 *   (referrer / UTM reklam kampanyası) hatırlanır; sekme kapanınca silinir.
 */
declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Record<string, string> }) => void;
  }
}

export const ANALYTICS_EVENTS = {
  pageview: "pageview",
  appointmentCta: "randevu_cta",
  formStart: "form_basladi",
  formSubmitted: "form_tamamlandi",
  phoneClick: "telefon_tikladi",
  whatsappClick: "whatsapp_tikladi",
  instagramClick: "instagram_tikladi",
} as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

export const ANALYTICS_OPT_OUT_KEY = "ek_analytics_opt_out";
const SESSION_STORAGE_KEY = "ek_analytics_session_v1";

interface AnalyticsSession {
  id: string;
  referrerHost: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  adClick: "gclid" | "fbclid" | "ttclid" | null;
}

let lastPageViewKey = "";
let lastPageViewAt = 0;

export function isAnalyticsOptedOut(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setAnalyticsOptOut(optOut: boolean): void {
  if (typeof window === "undefined") return;
  try {
    // "0" değerini açıkça saklıyoruz ki admin paneline yeniden girildiğinde
    // kullanıcının test amaçlı açtığı takip otomatik tekrar kapatılmasın.
    window.localStorage.setItem(ANALYTICS_OPT_OUT_KEY, optOut ? "1" : "0");
  } catch {
    // Depolama kısıtlı ortamlarda sessizce devam et.
  }
}

/**
 * Yönetim paneline giren bir cihazda daha önce manuel tercih yapılmadıysa
 * o cihazı otomatik olarak istatistiklerden hariç tutar.
 */
export function ensureAdminDeviceOptOut(): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === null) {
      window.localStorage.setItem(ANALYTICS_OPT_OUT_KEY, "1");
    }
  } catch {
    // Depolama kısıtlı ortamlarda sessizce devam et.
  }
}

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function readExternalReferrerHost(): string | null {
  if (typeof document === "undefined" || !document.referrer) return null;
  try {
    const refUrl = new URL(document.referrer);
    const refHost = refUrl.hostname.toLowerCase().replace(/^www\./, "");
    const ownHost = window.location.hostname.toLowerCase().replace(/^www\./, "");
    if (!refHost || refHost === ownHost) return null;
    return refHost.slice(0, 120);
  } catch {
    return null;
  }
}

function readUrlAttribution(): {
  hasFreshCampaign: boolean;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  adClick: "gclid" | "fbclid" | "ttclid" | null;
} {
  const params = new URLSearchParams(window.location.search);
  const clean = (key: string, max: number) => {
    const val = params.get(key)?.trim();
    return val ? val.slice(0, max) : null;
  };
  const utmSource = clean("utm_source", 100);
  const utmMedium = clean("utm_medium", 100);
  const utmCampaign = clean("utm_campaign", 120);
  const utmContent = clean("utm_content", 120);
  const adClick: "gclid" | "fbclid" | "ttclid" | null = params.get("gclid")
    ? "gclid"
    : params.get("fbclid")
      ? "fbclid"
      : params.get("ttclid")
        ? "ttclid"
        : null;

  const hasFreshCampaign = Boolean(utmSource || utmMedium || utmCampaign || adClick);
  return { hasFreshCampaign, utmSource, utmMedium, utmCampaign, utmContent, adClick };
}

function getOrUpdateSession(): AnalyticsSession {
  const urlAttr = readUrlAttribution();
  const refHost = readExternalReferrerHost();

  let existing: AnalyticsSession | null = null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AnalyticsSession>;
      if (parsed && typeof parsed.id === "string" && parsed.id.length >= 8) {
        existing = {
          id: parsed.id,
          referrerHost: typeof parsed.referrerHost === "string" ? parsed.referrerHost : null,
          utmSource: typeof parsed.utmSource === "string" ? parsed.utmSource : null,
          utmMedium: typeof parsed.utmMedium === "string" ? parsed.utmMedium : null,
          utmCampaign: typeof parsed.utmCampaign === "string" ? parsed.utmCampaign : null,
          utmContent: typeof parsed.utmContent === "string" ? parsed.utmContent : null,
          adClick:
            parsed.adClick === "gclid" || parsed.adClick === "fbclid" || parsed.adClick === "ttclid"
              ? parsed.adClick
              : null,
        };
      }
    }
  } catch {
    existing = null;
  }

  let session: AnalyticsSession;
  if (!existing) {
    session = {
      id: createSessionId(),
      referrerHost: refHost,
      utmSource: urlAttr.utmSource,
      utmMedium: urlAttr.utmMedium,
      utmCampaign: urlAttr.utmCampaign,
      utmContent: urlAttr.utmContent,
      adClick: urlAttr.adClick,
    };
  } else if (urlAttr.hasFreshCampaign) {
    session = {
      ...existing,
      referrerHost: refHost ?? existing.referrerHost,
      utmSource: urlAttr.utmSource ?? existing.utmSource,
      utmMedium: urlAttr.utmMedium ?? existing.utmMedium,
      utmCampaign: urlAttr.utmCampaign ?? existing.utmCampaign,
      utmContent: urlAttr.utmContent ?? existing.utmContent,
      adClick: urlAttr.adClick ?? existing.adClick,
    };
  } else {
    session = existing;
  }

  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Sessizce devam et.
  }

  return session;
}

function sendTrack(eventType: string, pathOverride?: string): void {
  if (typeof window === "undefined") return;
  if (isAnalyticsOptedOut()) return;

  const path = pathOverride ?? window.location.pathname;
  if (!path || path === "/admin" || path.startsWith("/admin/")) return;

  const session = getOrUpdateSession();
  const payload = JSON.stringify({
    eventType,
    sessionId: session.id,
    path,
    referrerHost: session.referrerHost,
    utmSource: session.utmSource,
    utmMedium: session.utmMedium,
    utmCampaign: session.utmCampaign,
    utmContent: session.utmContent,
    adClick: session.adClick,
  });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      if (navigator.sendBeacon("/api/track", blob)) return;
    }
  } catch {
    // Fallback olarak fetch kullan.
  }

  fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => {
    // Ölçümleme hatası kullanıcı deneyimini etkilemez.
  });
}

export function trackPageView(pathname: string): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  const key = `${pathname}${window.location.search}`;
  if (key === lastPageViewKey && now - lastPageViewAt < 1000) return;
  lastPageViewKey = key;
  lastPageViewAt = now;
  sendTrack(ANALYTICS_EVENTS.pageview, pathname);
}

export function trackEvent(event: AnalyticsEvent | string): void {
  if (typeof window === "undefined") return;
  window.plausible?.(event);
  sendTrack(event);
}
