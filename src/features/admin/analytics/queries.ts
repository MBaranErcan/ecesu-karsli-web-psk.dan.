import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalyticsDevice, AnalyticsEventRow } from "@/types/database";
import {
  formatCountryName,
  formatReadablePath,
  isAppointmentPath,
  RANGE_OPTIONS,
  type AnalyticsRange,
  type TrafficFilter,
} from "./labels";

const ISTANBUL_TZ = "Europe/Istanbul";
const CONVERSION_EVENTS = new Set(["form_tamamlandi", "whatsapp_tikladi", "telefon_tikladi"]);
const CONTACT_CLICK_EVENTS = new Set(["whatsapp_tikladi", "telefon_tikladi"]);

export interface TimeSeriesPoint {
  key: string;
  label: string;
  shortLabel: string;
  visitors: number;
  pageviews: number;
  conversions: number;
}

export interface ChannelBreakdownItem {
  channel: string;
  visitors: number;
  pageviews: number;
  conversions: number;
  isAd: boolean;
}

export interface CampaignRow {
  campaign: string;
  content: string | null;
  channel: string;
  visitors: number;
  pageviews: number;
  ctaClicks: number;
  contactClicks: number;
  formSubmits: number;
  conversions: number;
  conversionRate: number;
}

export interface PageBreakdownItem {
  path: string;
  title: string;
  localeTag: string | null;
  pageviews: number;
  visitors: number;
}

export interface LocationBreakdownItem {
  label: string;
  countryCode: string | null;
  visitors: number;
}

export interface DeviceBreakdownItem {
  device: AnalyticsDevice;
  visitors: number;
  percent: number;
}

export interface ActionBreakdownItem {
  eventType: string;
  count: number;
  uniqueVisitors: number;
}

export interface RecentActivityItem {
  id: number;
  createdAt: string;
  eventType: string;
  path: string;
  channel: string;
  campaign: string | null;
  city: string | null;
  country: string | null;
  device: AnalyticsDevice;
}

export interface FunnelStep {
  key: string;
  label: string;
  description: string;
  count: number;
  percentOfStart: number;
}

export interface AnalyticsDashboardData {
  tableMissing: boolean;
  range: AnalyticsRange;
  traffic: TrafficFilter;
  truncated: boolean;
  summary: {
    visitors: number;
    previousVisitors: number;
    pageviews: number;
    previousPageviews: number;
    conversions: number;
    previousConversions: number;
    formSubmits: number;
    previousFormSubmits: number;
    conversionRate: number;
    previousConversionRate: number;
    adVisitors: number;
    adSharePercent: number;
    activeNow: number;
  };
  series: TimeSeriesPoint[];
  funnel: FunnelStep[];
  campaigns: CampaignRow[];
  channels: ChannelBreakdownItem[];
  pages: PageBreakdownItem[];
  locations: LocationBreakdownItem[];
  devices: DeviceBreakdownItem[];
  actions: ActionBreakdownItem[];
  recentActivity: RecentActivityItem[];
}

export interface DashboardMiniAnalytics {
  available: boolean;
  visitors7d: number;
  conversions7d: number;
  adVisitors7d: number;
}

function getIstanbulDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  dayKey: string;
  hourKey: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ISTANBUL_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const hour = Number(get("hour"));
  const dayKey = `${year}-${get("month")}-${get("day")}`;
  const hourKey = `${dayKey}T${get("hour")}`;
  return { year, month, day, hour, dayKey, hourKey };
}

function getStartOfIstanbulToday(now: Date): Date {
  // Türkiye kalıcı UTC+03:00 kullanır.
  const parts = getIstanbulDateParts(now);
  return new Date(
    `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}T00:00:00+03:00`,
  );
}

function formatDayLabel(dayKey: string): { label: string; shortLabel: string } {
  const date = new Date(`${dayKey}T12:00:00+03:00`);
  const label = new Intl.DateTimeFormat("tr-TR", {
    timeZone: ISTANBUL_TZ,
    day: "numeric",
    month: "long",
  }).format(date);
  const shortLabel = new Intl.DateTimeFormat("tr-TR", {
    timeZone: ISTANBUL_TZ,
    day: "numeric",
    month: "short",
  }).format(date);
  return { label, shortLabel };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("analytics_events"))
  );
}

async function fetchEventsSince(
  supabase: SupabaseClient,
  sinceIso: string,
  traffic: TrafficFilter,
  maxRows = 15000,
): Promise<{ rows: AnalyticsEventRow[]; tableMissing: boolean; truncated: boolean }> {
  const pageSize = 1000;
  const rows: AnalyticsEventRow[] = [];

  for (let offset = 0; offset < maxRows; offset += pageSize) {
    let query = supabase
      .from("analytics_events")
      .select(
        "id, created_at, event_type, session_id, path, locale, referrer_host, channel, is_ad, utm_source, utm_medium, utm_campaign, utm_content, device, country, city",
      )
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (traffic === "ads") {
      query = query.eq("is_ad", true);
    }

    const { data, error } = await query;
    if (error) {
      if (isMissingTableError(error)) {
        return { rows: [], tableMissing: true, truncated: false };
      }
      console.error("Analytics query failed:", { code: error.code, message: error.message });
      return { rows, tableMissing: false, truncated: false };
    }

    const batch = (data ?? []) as AnalyticsEventRow[];
    rows.push(...batch);
    if (batch.length < pageSize) {
      return { rows, tableMissing: false, truncated: false };
    }
  }

  return { rows, tableMissing: false, truncated: true };
}

function computePeriodStats(rows: AnalyticsEventRow[]) {
  const sessions = new Set<string>();
  const adSessions = new Set<string>();
  const conversionSessions = new Set<string>();
  const formSubmitSessions = new Set<string>();
  let pageviews = 0;

  for (const row of rows) {
    sessions.add(row.session_id);
    if (row.is_ad) adSessions.add(row.session_id);
    if (row.event_type === "pageview") pageviews += 1;
    if (CONVERSION_EVENTS.has(row.event_type)) conversionSessions.add(row.session_id);
    if (row.event_type === "form_tamamlandi") formSubmitSessions.add(row.session_id);
  }

  const visitors = sessions.size;
  const conversions = conversionSessions.size;
  const conversionRate = visitors > 0 ? (conversions / visitors) * 100 : 0;

  return {
    visitors,
    adVisitors: adSessions.size,
    pageviews,
    conversions,
    formSubmits: formSubmitSessions.size,
    conversionRate,
  };
}

export async function getAnalyticsDashboard(
  supabase: SupabaseClient,
  options: { range: AnalyticsRange; traffic: TrafficFilter },
): Promise<AnalyticsDashboardData> {
  const { range, traffic } = options;
  const now = new Date();
  const todayStart = getStartOfIstanbulToday(now);
  const rangeDef = RANGE_OPTIONS.find((item) => item.value === range) ?? RANGE_OPTIONS[1];

  const currentStart =
    range === "today"
      ? todayStart
      : new Date(todayStart.getTime() - (rangeDef.days - 1) * 24 * 60 * 60 * 1000);
  const durationMs =
    range === "today" ? 24 * 60 * 60 * 1000 : rangeDef.days * 24 * 60 * 60 * 1000;
  const previousStart = new Date(currentStart.getTime() - durationMs);

  const { rows: allRows, tableMissing, truncated } = await fetchEventsSince(
    supabase,
    previousStart.toISOString(),
    traffic,
  );

  if (tableMissing) {
    return {
      tableMissing: true,
      range,
      traffic,
      truncated: false,
      summary: {
        visitors: 0,
        previousVisitors: 0,
        pageviews: 0,
        previousPageviews: 0,
        conversions: 0,
        previousConversions: 0,
        formSubmits: 0,
        previousFormSubmits: 0,
        conversionRate: 0,
        previousConversionRate: 0,
        adVisitors: 0,
        adSharePercent: 0,
        activeNow: 0,
      },
      series: [],
      funnel: [],
      campaigns: [],
      channels: [],
      pages: [],
      locations: [],
      devices: [],
      actions: [],
      recentActivity: [],
    };
  }

  const currentStartMs = currentStart.getTime();
  const activeCutoffMs = now.getTime() - 15 * 60 * 1000;

  const currentRows: AnalyticsEventRow[] = [];
  const previousRows: AnalyticsEventRow[] = [];
  const activeSessions = new Set<string>();

  for (const row of allRows) {
    const ts = Date.parse(row.created_at);
    if (ts >= activeCutoffMs) activeSessions.add(row.session_id);
    if (ts >= currentStartMs) currentRows.push(row);
    else previousRows.push(row);
  }

  const cur = computePeriodStats(currentRows);
  const prev = computePeriodStats(previousRows);

  // ----------------------------- Zaman serisi (Bugün: saatlik, diğerleri: günlük)
  const bucketOrder: { key: string; label: string; shortLabel: string }[] = [];
  const bucketMap = new Map<
    string,
    { sessions: Set<string>; conversionSessions: Set<string>; pageviews: number }
  >();

  if (range === "today") {
    const todayParts = getIstanbulDateParts(now);
    const maxHour = Math.max(todayParts.hour, 0);
    for (let h = 0; h <= maxHour; h++) {
      const hourStr = String(h).padStart(2, "0");
      const key = `${todayParts.dayKey}T${hourStr}`;
      bucketOrder.push({ key, label: `${hourStr}:00 – ${hourStr}:59`, shortLabel: `${hourStr}:00` });
      bucketMap.set(key, { sessions: new Set(), conversionSessions: new Set(), pageviews: 0 });
    }
  } else {
    for (let i = 0; i < rangeDef.days; i++) {
      const d = new Date(currentStart.getTime() + i * 24 * 60 * 60 * 1000);
      const { dayKey } = getIstanbulDateParts(d);
      const { label, shortLabel } = formatDayLabel(dayKey);
      bucketOrder.push({ key: dayKey, label, shortLabel });
      bucketMap.set(dayKey, { sessions: new Set(), conversionSessions: new Set(), pageviews: 0 });
    }
  }

  for (const row of currentRows) {
    const parts = getIstanbulDateParts(new Date(row.created_at));
    const key = range === "today" ? parts.hourKey : parts.dayKey;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    bucket.sessions.add(row.session_id);
    if (row.event_type === "pageview") bucket.pageviews += 1;
    if (CONVERSION_EVENTS.has(row.event_type)) bucket.conversionSessions.add(row.session_id);
  }

  const series: TimeSeriesPoint[] = bucketOrder.map((meta) => {
    const bucket = bucketMap.get(meta.key);
    return {
      key: meta.key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      visitors: bucket?.sessions.size ?? 0,
      pageviews: bucket?.pageviews ?? 0,
      conversions: bucket?.conversionSessions.size ?? 0,
    };
  });

  // ----------------------------- Dönüşüm Hunisi
  const allSessionIds = new Set<string>();
  const appointmentIntentSessions = new Set<string>();
  const formStartSessions = new Set<string>();
  const formCompleteSessions = new Set<string>();
  const directContactSessions = new Set<string>();

  for (const row of currentRows) {
    allSessionIds.add(row.session_id);
    if (
      row.event_type === "randevu_cta" ||
      (row.event_type === "pageview" && isAppointmentPath(row.path))
    ) {
      appointmentIntentSessions.add(row.session_id);
    }
    if (row.event_type === "form_basladi") {
      formStartSessions.add(row.session_id);
      appointmentIntentSessions.add(row.session_id);
    }
    if (row.event_type === "form_tamamlandi") {
      formCompleteSessions.add(row.session_id);
      formStartSessions.add(row.session_id);
      appointmentIntentSessions.add(row.session_id);
    }
    if (CONTACT_CLICK_EVENTS.has(row.event_type)) {
      directContactSessions.add(row.session_id);
    }
  }

  const totalVisitors = allSessionIds.size;
  const pct = (count: number) => (totalVisitors > 0 ? (count / totalVisitors) * 100 : 0);

  const funnel: FunnelStep[] = [
    {
      key: "visitors",
      label: "1. Siteye gelen ziyaretçiler",
      description: "Seçili dönemde siteyi açan tekil ziyaretçi sayısı",
      count: totalVisitors,
      percentOfStart: totalVisitors > 0 ? 100 : 0,
    },
    {
      key: "appointment_interest",
      label: "2. Randevuyla ilgilenenler",
      description: "Randevu sayfasını açan veya 'Randevu Al' butonuna tıklayanlar",
      count: appointmentIntentSessions.size,
      percentOfStart: pct(appointmentIntentSessions.size),
    },
    {
      key: "form_started",
      label: "3. Formu doldurmaya başlayanlar",
      description: "Ön görüşme formuna bilgi girmeye başlayan ziyaretçiler",
      count: formStartSessions.size,
      percentOfStart: pct(formStartSessions.size),
    },
    {
      key: "form_submitted",
      label: "4. Formu gönderenler",
      description: "Randevu talebini tamamlayıp ileten danışan adayları",
      count: formCompleteSessions.size,
      percentOfStart: pct(formCompleteSessions.size),
    },
    {
      key: "direct_contact",
      label: "Alternatif: WhatsApp veya Telefon tıklayanlar",
      description: "Form yerine doğrudan WhatsApp ya da telefonla iletişime geçenler",
      count: directContactSessions.size,
      percentOfStart: pct(directContactSessions.size),
    },
  ];

  // ----------------------------- Kanallar, Kampanyalar, Sayfalar, Konum, Cihaz, Aksiyonlar
  const channelAcc = new Map<
    string,
    { sessions: Set<string>; conversions: Set<string>; pageviews: number; isAd: boolean }
  >();
  const campaignAcc = new Map<
    string,
    {
      campaign: string;
      content: string | null;
      channel: string;
      sessions: Set<string>;
      conversions: Set<string>;
      formSubmits: Set<string>;
      ctaClicks: number;
      contactClicks: number;
      pageviews: number;
    }
  >();
  const pageAcc = new Map<string, { pageviews: number; sessions: Set<string> }>();
  const locationAcc = new Map<string, { label: string; countryCode: string | null; sessions: Set<string> }>();
  const deviceAcc = new Map<AnalyticsDevice, Set<string>>([
    ["mobile", new Set()],
    ["desktop", new Set()],
    ["tablet", new Set()],
  ]);
  const actionAcc = new Map<string, { count: number; sessions: Set<string> }>();

  for (const row of currentRows) {
    // Kanal
    const ch = channelAcc.get(row.channel) ?? {
      sessions: new Set<string>(),
      conversions: new Set<string>(),
      pageviews: 0,
      isAd: row.is_ad,
    };
    ch.sessions.add(row.session_id);
    if (row.event_type === "pageview") ch.pageviews += 1;
    if (CONVERSION_EVENTS.has(row.event_type)) ch.conversions.add(row.session_id);
    if (row.is_ad) ch.isAd = true;
    channelAcc.set(row.channel, ch);

    // Reklam kampanyası (utm_campaign varsa veya is_ad true ise)
    if (row.utm_campaign || row.is_ad) {
      const campaignName = row.utm_campaign || "(Kampanya adı belirtilmemiş reklam)";
      const contentName = row.utm_content || null;
      const key = `${campaignName}::${contentName ?? ""}::${row.channel}`;
      const camp = campaignAcc.get(key) ?? {
        campaign: campaignName,
        content: contentName,
        channel: row.channel,
        sessions: new Set<string>(),
        conversions: new Set<string>(),
        formSubmits: new Set<string>(),
        ctaClicks: 0,
        contactClicks: 0,
        pageviews: 0,
      };
      camp.sessions.add(row.session_id);
      if (row.event_type === "pageview") camp.pageviews += 1;
      if (row.event_type === "randevu_cta") camp.ctaClicks += 1;
      if (CONTACT_CLICK_EVENTS.has(row.event_type)) camp.contactClicks += 1;
      if (row.event_type === "form_tamamlandi") camp.formSubmits.add(row.session_id);
      if (CONVERSION_EVENTS.has(row.event_type)) camp.conversions.add(row.session_id);
      campaignAcc.set(key, camp);
    }

    // Sayfalar (sadece pageview)
    if (row.event_type === "pageview") {
      const p = pageAcc.get(row.path) ?? { pageviews: 0, sessions: new Set<string>() };
      p.pageviews += 1;
      p.sessions.add(row.session_id);
      pageAcc.set(row.path, p);
    } else {
      const act = actionAcc.get(row.event_type) ?? { count: 0, sessions: new Set<string>() };
      act.count += 1;
      act.sessions.add(row.session_id);
      actionAcc.set(row.event_type, act);
    }

    // Konum (Şehir, Ülke)
    const countryName = formatCountryName(row.country);
    const locLabel = row.city ? `${row.city}, ${countryName}` : countryName;
    const locKey = `${row.city ?? ""}::${row.country ?? ""}`;
    const loc = locationAcc.get(locKey) ?? {
      label: locLabel,
      countryCode: row.country,
      sessions: new Set<string>(),
    };
    loc.sessions.add(row.session_id);
    locationAcc.set(locKey, loc);

    // Cihaz
    const dev: AnalyticsDevice =
      row.device === "mobile" || row.device === "tablet" || row.device === "desktop"
        ? row.device
        : "desktop";
    deviceAcc.get(dev)?.add(row.session_id);
  }

  const channels: ChannelBreakdownItem[] = Array.from(channelAcc.entries())
    .map(([channel, val]) => ({
      channel,
      visitors: val.sessions.size,
      pageviews: val.pageviews,
      conversions: val.conversions.size,
      isAd: val.isAd,
    }))
    .sort((a, b) => b.visitors - a.visitors);

  const campaigns: CampaignRow[] = Array.from(campaignAcc.values())
    .map((val) => {
      const visitors = val.sessions.size;
      const conversions = val.conversions.size;
      return {
        campaign: val.campaign,
        content: val.content,
        channel: val.channel,
        visitors,
        pageviews: val.pageviews,
        ctaClicks: val.ctaClicks,
        contactClicks: val.contactClicks,
        formSubmits: val.formSubmits.size,
        conversions,
        conversionRate: visitors > 0 ? (conversions / visitors) * 100 : 0,
      };
    })
    .sort((a, b) => b.conversions - a.conversions || b.visitors - a.visitors);

  const pages: PageBreakdownItem[] = Array.from(pageAcc.entries())
    .map(([path, val]) => {
      const { title, localeTag } = formatReadablePath(path);
      return {
        path,
        title,
        localeTag,
        pageviews: val.pageviews,
        visitors: val.sessions.size,
      };
    })
    .sort((a, b) => b.visitors - a.visitors || b.pageviews - a.pageviews)
    .slice(0, 12);

  const locations: LocationBreakdownItem[] = Array.from(locationAcc.values())
    .map((val) => ({
      label: val.label,
      countryCode: val.countryCode,
      visitors: val.sessions.size,
    }))
    .sort((a, b) => b.visitors - a.visitors)
    .slice(0, 10);

  const devices: DeviceBreakdownItem[] = (["mobile", "desktop", "tablet"] as AnalyticsDevice[])
    .map((device) => {
      const visitors = deviceAcc.get(device)?.size ?? 0;
      return {
        device,
        visitors,
        percent: totalVisitors > 0 ? (visitors / totalVisitors) * 100 : 0,
      };
    })
    .sort((a, b) => b.visitors - a.visitors);

  const actionOrder = [
    "randevu_cta",
    "form_basladi",
    "form_tamamlandi",
    "whatsapp_tikladi",
    "telefon_tikladi",
    "instagram_tikladi",
  ];
  const actions: ActionBreakdownItem[] = actionOrder.map((eventType) => {
    const item = actionAcc.get(eventType);
    return {
      eventType,
      count: item?.count ?? 0,
      uniqueVisitors: item?.sessions.size ?? 0,
    };
  });

  // Son hareketler (en güncel 20 olay; önce dönüşüm/tıklamalar ve sayfa ziyaretleri kronolojik)
  const recentActivity: RecentActivityItem[] = currentRows.slice(0, 20).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    eventType: row.event_type,
    path: row.path,
    channel: row.channel,
    campaign: row.utm_campaign,
    city: row.city,
    country: row.country,
    device:
      row.device === "mobile" || row.device === "tablet" || row.device === "desktop"
        ? row.device
        : "desktop",
  }));

  return {
    tableMissing: false,
    range,
    traffic,
    truncated,
    summary: {
      visitors: cur.visitors,
      previousVisitors: prev.visitors,
      pageviews: cur.pageviews,
      previousPageviews: prev.pageviews,
      conversions: cur.conversions,
      previousConversions: prev.conversions,
      formSubmits: cur.formSubmits,
      previousFormSubmits: prev.formSubmits,
      conversionRate: cur.conversionRate,
      previousConversionRate: prev.conversionRate,
      adVisitors: cur.adVisitors,
      adSharePercent: cur.visitors > 0 ? (cur.adVisitors / cur.visitors) * 100 : 0,
      activeNow: activeSessions.size,
    },
    series,
    funnel,
    campaigns,
    channels,
    pages,
    locations,
    devices,
    actions,
    recentActivity,
  };
}

/** Admin Genel Bakış sayfası için son 7 günün hızlı özeti. */
export async function getDashboardAnalyticsSummary(
  supabase: SupabaseClient,
): Promise<DashboardMiniAnalytics> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { rows, tableMissing } = await fetchEventsSince(supabase, since, "all", 5000);
  if (tableMissing) {
    return { available: false, visitors7d: 0, conversions7d: 0, adVisitors7d: 0 };
  }
  const stats = computePeriodStats(rows);
  return {
    available: true,
    visitors7d: stats.visitors,
    conversions7d: stats.conversions,
    adVisitors7d: stats.adVisitors,
  };
}
