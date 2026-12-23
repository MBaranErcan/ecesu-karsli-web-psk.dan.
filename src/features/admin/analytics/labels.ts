import type { AnalyticsDevice } from "@/types/database";

export type AnalyticsRange = "today" | "7d" | "30d" | "90d";
export type TrafficFilter = "all" | "ads";

export const RANGE_OPTIONS: { value: AnalyticsRange; label: string; days: number }[] = [
  { value: "today", label: "Bugün", days: 1 },
  { value: "7d", label: "Son 7 gün", days: 7 },
  { value: "30d", label: "Son 30 gün", days: 30 },
  { value: "90d", label: "Son 90 gün", days: 90 },
];

export const CHANNEL_META: Record<
  string,
  { label: string; isAd: boolean; dotClass: string; barClass: string }
> = {
  ad_instagram: {
    label: "Instagram Reklam",
    isAd: true,
    dotClass: "bg-pink-500",
    barClass: "bg-pink-100",
  },
  ad_google: {
    label: "Google Reklam",
    isAd: true,
    dotClass: "bg-amber-500",
    barClass: "bg-amber-100",
  },
  ad_facebook: {
    label: "Meta / Facebook Reklam",
    isAd: true,
    dotClass: "bg-blue-500",
    barClass: "bg-blue-100",
  },
  ad_tiktok: {
    label: "TikTok Reklam",
    isAd: true,
    dotClass: "bg-slate-800",
    barClass: "bg-slate-200",
  },
  ad_other: {
    label: "Diğer Reklam",
    isAd: true,
    dotClass: "bg-violet-500",
    barClass: "bg-violet-100",
  },
  instagram: {
    label: "Instagram (Organik)",
    isAd: false,
    dotClass: "bg-rose-400",
    barClass: "bg-rose-50",
  },
  google: {
    label: "Google Arama",
    isAd: false,
    dotClass: "bg-emerald-500",
    barClass: "bg-emerald-50",
  },
  whatsapp: {
    label: "WhatsApp",
    isAd: false,
    dotClass: "bg-green-500",
    barClass: "bg-green-50",
  },
  facebook: {
    label: "Facebook",
    isAd: false,
    dotClass: "bg-sky-500",
    barClass: "bg-sky-50",
  },
  linkedin: {
    label: "LinkedIn",
    isAd: false,
    dotClass: "bg-blue-600",
    barClass: "bg-blue-50",
  },
  youtube: {
    label: "YouTube",
    isAd: false,
    dotClass: "bg-red-500",
    barClass: "bg-red-50",
  },
  referral: {
    label: "Diğer Siteler",
    isAd: false,
    dotClass: "bg-ice-500",
    barClass: "bg-ice-50",
  },
  direct: {
    label: "Doğrudan Giriş",
    isAd: false,
    dotClass: "bg-ink-400",
    barClass: "bg-ink-100",
  },
};

export function channelLabel(channel: string): string {
  return CHANNEL_META[channel]?.label ?? channel;
}

export const EVENT_LABELS: Record<string, { label: string; description: string }> = {
  randevu_cta: {
    label: "Randevu Al Butonu",
    description: "Üst menü veya sayfa içi randevu butonuna tıklama",
  },
  form_basladi: {
    label: "Formu Doldurmaya Başladı",
    description: "Randevu formunda ilk alana yazmaya başlayanlar",
  },
  form_tamamlandi: {
    label: "Randevu Formu Gönderildi",
    description: "Başarıyla tamamlanan ön görüşme / randevu talepleri",
  },
  whatsapp_tikladi: {
    label: "WhatsApp'a Tıkladı",
    description: "WhatsApp iletişim bağlantısına tıklama",
  },
  telefon_tikladi: {
    label: "Telefon Numarasına Tıkladı",
    description: "Arama bağlantısına tıklama",
  },
  instagram_tikladi: {
    label: "Instagram Profiline Gitti",
    description: "Siteden Instagram profiline çıkış",
  },
};

export const DEVICE_LABELS: Record<AnalyticsDevice, string> = {
  mobile: "Telefon (Mobil)",
  desktop: "Bilgisayar",
  tablet: "Tablet",
};

const STATIC_PATH_TITLES: Record<string, string> = {
  "": "Ana Sayfa",
  hakkimda: "Hakkımda",
  about: "Hakkımda",
  "ueber-mich": "Hakkımda",
  "calisma-alanlari": "Çalışma Alanları",
  services: "Çalışma Alanları",
  leistungen: "Çalışma Alanları",
  arbeitsbereiche: "Çalışma Alanları",
  "online-danismanlik": "Online Danışmanlık",
  "online-counselling": "Online Danışmanlık",
  "online-psikolojik-danismanlik": "Online Danışmanlık",
  "online-counseling": "Online Danışmanlık",
  "online-beratung": "Online Danışmanlık",
  online: "Online Danışmanlık",
  "ankara-psikolojik-danismanlik": "Ankara Yüz Yüze",
  "counselling-in-ankara": "Ankara Yüz Yüze",
  "beratung-in-ankara": "Ankara Yüz Yüze",
  "ankara-psikolojik-danisman": "Ankara Yüz Yüze",
  "ankara-counseling": "Ankara Yüz Yüze",
  "ankara-beratung": "Ankara Yüz Yüze",
  ankara: "Ankara Yüz Yüze",
  blog: "Blog",
  sss: "Sık Sorulan Sorular",
  faq: "Sık Sorulan Sorular",
  "haeufige-fragen": "Sık Sorulan Sorular",
  iletisim: "İletişim",
  contact: "İletişim",
  kontakt: "İletişim",
  randevu: "Randevu / Ön Görüşme",
  appointment: "Randevu / Ön Görüşme",
  termin: "Randevu / Ön Görüşme",
  kvkk: "KVKK Aydınlatma Metni",
  "data-protection-notice": "KVKK Aydınlatma Metni",
  "kvkk-hinweis": "KVKK Aydınlatma Metni",
  gizlilik: "Gizlilik Politikası",
  privacy: "Gizlilik Politikası",
  "privacy-policy": "Gizlilik Politikası",
  datenschutz: "Gizlilik Politikası",
  "cerez-politikasi": "Çerez Politikası",
  cerezler: "Çerez Politikası",
  "cookie-policy": "Çerez Politikası",
  "cookie-richtlinie": "Çerez Politikası",
  cookies: "Çerez Politikası",
};

function humanizeSlug(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toLocaleUpperCase("tr-TR"));
}

/** URL yolunu teknik olmayan bir kullanıcının hemen anlayacağı Türkçe başlığa çevirir. */
export function formatReadablePath(path: string): { title: string; localeTag: string | null } {
  const segments = path.split("/").filter(Boolean);
  const hasLocale = segments[0] === "tr" || segments[0] === "en" || segments[0] === "de";
  const localeTag = hasLocale ? segments[0].toUpperCase() : null;
  const rest = hasLocale ? segments.slice(1) : segments;

  if (rest.length === 0) {
    return { title: "Ana Sayfa", localeTag };
  }

  const first = rest[0];
  if (rest.length === 1 && STATIC_PATH_TITLES[first]) {
    return { title: STATIC_PATH_TITLES[first], localeTag };
  }

  if (
    (first === "calisma-alanlari" ||
      first === "services" ||
      first === "leistungen" ||
      first === "arbeitsbereiche") &&
    rest[1]
  ) {
    return { title: `Çalışma Alanı · ${humanizeSlug(rest[1])}`, localeTag };
  }

  if (first === "blog" && rest[1]) {
    if ((rest[1] === "kategori" || rest[1] === "category" || rest[1] === "kategorie") && rest[2]) {
      return { title: `Blog Kategorisi · ${humanizeSlug(rest[2])}`, localeTag };
    }
    return { title: `Blog · ${humanizeSlug(rest[1])}`, localeTag };
  }

  return { title: path, localeTag };
}

export function isAppointmentPath(path: string): boolean {
  const segments = path.split("/").filter(Boolean);
  const rest = segments[0] === "tr" || segments[0] === "en" || segments[0] === "de" ? segments[1] : segments[0];
  return rest === "randevu" || rest === "appointment" || rest === "termin";
}

let regionDisplayNames: Intl.DisplayNames | null = null;
function getRegionDisplayNames(): Intl.DisplayNames | null {
  if (regionDisplayNames) return regionDisplayNames;
  try {
    regionDisplayNames = new Intl.DisplayNames(["tr"], { type: "region" });
    return regionDisplayNames;
  } catch {
    return null;
  }
}

export function formatCountryName(code: string | null): string {
  if (!code) return "Bilinmiyor";
  const upper = code.toUpperCase();
  try {
    return getRegionDisplayNames()?.of(upper) ?? upper;
  } catch {
    return upper;
  }
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "%0";
  if (value >= 10) return `%${Math.round(value)}`;
  return `%${value.toFixed(1).replace(".", ",")}`;
}

export function formatDelta(current: number, previous: number): {
  label: string;
  tone: "up" | "down" | "flat";
} | null {
  if (previous === 0 && current === 0) return null;
  if (previous === 0) return { label: "Yeni", tone: "up" };
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { label: "%0", tone: "flat" };
  return {
    label: `${pct > 0 ? "+" : ""}%${pct}`,
    tone: pct > 0 ? "up" : "down",
  };
}
