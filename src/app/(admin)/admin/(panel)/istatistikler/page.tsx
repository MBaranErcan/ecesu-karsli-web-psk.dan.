import Link from "next/link";
import { requireAdmin } from "@/features/admin/auth";
import { adminCopy } from "@/features/admin/copy";
import { AdminPageHeader, Badge, Card, EmptyState } from "@/features/admin/ui";
import { env } from "@/lib/env";
import { cn, formatDateTime } from "@/lib/utils";
import { AnalyticsChart } from "@/features/admin/analytics/AnalyticsChart";
import { CampaignLinkBuilder } from "@/features/admin/analytics/CampaignLinkBuilder";
import { DeviceOptOutToggle } from "@/features/admin/analytics/DeviceOptOutToggle";
import {
  CHANNEL_META,
  channelLabel,
  DEVICE_LABELS,
  EVENT_LABELS,
  formatCountryName,
  formatDelta,
  formatPercent,
  formatReadablePath,
  RANGE_OPTIONS,
  type AnalyticsRange,
  type TrafficFilter,
} from "@/features/admin/analytics/labels";
import { getAnalyticsDashboard } from "@/features/admin/analytics/queries";

export const dynamic = "force-dynamic";

function parseRange(raw: string | undefined): AnalyticsRange {
  if (raw === "today" || raw === "7d" || raw === "30d" || raw === "90d") return raw;
  return "7d";
}

function parseTraffic(raw: string | undefined): TrafficFilter {
  return raw === "ads" ? "ads" : "all";
}

function buildFilterHref(range: AnalyticsRange, traffic: TrafficFilter): string {
  const params = new URLSearchParams({ range });
  if (traffic === "ads") params.set("traffic", "ads");
  return `/admin/istatistikler?${params.toString()}`;
}

function DeltaPill({ current, previous }: { current: number; previous: number }) {
  const delta = formatDelta(current, previous);
  if (!delta) return null;
  const toneClasses = {
    up: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70",
    down: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70",
    flat: "bg-ink-100 text-ink-600",
  };
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", toneClasses[delta.tone])}>
      {delta.label}
    </span>
  );
}

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; traffic?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const range = parseRange(params.range);
  const traffic = parseTraffic(params.traffic);

  const data = await getAnalyticsDashboard(supabase, { range, traffic });
  const { summary } = data;

  const avgPagesPerVisitor =
    summary.visitors > 0 ? (summary.pageviews / summary.visitors).toFixed(1).replace(".", ",") : "0";
  const maxChannelVisitors = data.channels[0]?.visitors ?? 1;
  const maxPageVisitors = data.pages[0]?.visitors ?? 1;
  const maxLocationVisitors = data.locations[0]?.visitors ?? 1;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={adminCopy.nav.analytics}
        description="Site ziyaretlerini, reklam kampanyalarının getirisini ve ziyaretçilerin nereden iletişime geçtiğini sade ve çerezsiz olarak takip edin."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {!data.tableMissing ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-800">
                <span className="relative flex h-2 w-2">
                  <span
                    className={cn(
                      "absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75",
                      summary.activeNow > 0 && "animate-ping",
                    )}
                  />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Son 15 dk: {summary.activeNow} aktif
              </span>
            ) : null}
            <DeviceOptOutToggle />
            <a
              href="#reklam-linki"
              className="rounded-full bg-ice-700 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-ice-800"
            >
              Reklam Linki Hazırla ↓
            </a>
          </div>
        }
      />

      {data.tableMissing ? (
        <Card className="border-amber-200 bg-amber-50/70">
          <h2 className="font-serif text-lg text-amber-950">Kurulum için tek bir adım kaldı</h2>
          <p className="mt-2 text-sm leading-relaxed text-amber-900">
            İstatistiklerin kaydedileceği <code className="rounded bg-amber-100 px-1.5 py-0.5">analytics_events</code>{" "}
            tablosu Supabase veritabanında henüz oluşturulmamış. Supabase SQL Editor&apos;de{" "}
            <code className="rounded bg-amber-100 px-1.5 py-0.5">
              database/migrations/0005_analytics.sql
            </code>{" "}
            dosyasını bir kez çalıştırdıktan sonra bu sayfa otomatik olarak dolmaya başlayacaktır.
          </p>
        </Card>
      ) : (
        <>
          {/* Dönem & Reklam Filtresi */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Zaman aralığı">
              {RANGE_OPTIONS.map((opt) => {
                const active = opt.value === range;
                return (
                  <Link
                    key={opt.value}
                    href={buildFilterHref(opt.value, traffic)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-sm transition-colors",
                      active
                        ? "bg-ink-900 font-medium text-white"
                        : "text-ink-600 hover:bg-ink-100 hover:text-ink-900",
                    )}
                  >
                    {opt.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 rounded-full bg-ink-100 p-1" aria-label="Trafik filtresi">
              <Link
                href={buildFilterHref(range, "all")}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  traffic === "all"
                    ? "bg-white text-ink-900 shadow-xs"
                    : "text-ink-600 hover:text-ink-900",
                )}
              >
                Tüm Ziyaretler
              </Link>
              <Link
                href={buildFilterHref(range, "ads")}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  traffic === "ads"
                    ? "bg-ice-700 text-white shadow-xs"
                    : "text-ink-600 hover:text-ink-900",
                )}
              >
                Sadece Reklamlar
              </Link>
            </div>
          </div>

          {data.truncated ? (
            <p className="text-xs text-ink-500">
              Not: Çok yoğun trafik nedeniyle bu görünümde en güncel 15.000 olay özetlenmiştir.
            </p>
          ) : null}

          {/* 4 Büyük KPI Kartı */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink-500">Tekil Ziyaretçi</p>
                <DeltaPill current={summary.visitors} previous={summary.previousVisitors} />
              </div>
              <p className="mt-2.5 font-serif text-3xl text-ink-900">
                {summary.visitors.toLocaleString("tr-TR")}
              </p>
              <p className="mt-2 text-xs text-ink-500">
                {traffic === "ads"
                  ? "Reklam linklerinden gelen ziyaretçiler"
                  : summary.adVisitors > 0
                    ? `${summary.adVisitors.toLocaleString("tr-TR")} kişi (${formatPercent(summary.adSharePercent)}) reklamlardan`
                    : "Önceki dönemle karşılaştırmalı"}
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink-500">Sayfa Görüntüleme</p>
                <DeltaPill current={summary.pageviews} previous={summary.previousPageviews} />
              </div>
              <p className="mt-2.5 font-serif text-3xl text-ink-900">
                {summary.pageviews.toLocaleString("tr-TR")}
              </p>
              <p className="mt-2 text-xs text-ink-500">
                Ziyaretçi başına ortalama <strong className="text-ink-700">{avgPagesPerVisitor}</strong>{" "}
                sayfa
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink-500">İletişim / Dönüşüm</p>
                <DeltaPill current={summary.conversions} previous={summary.previousConversions} />
              </div>
              <p className="mt-2.5 font-serif text-3xl text-emerald-700">
                {summary.conversions.toLocaleString("tr-TR")}
              </p>
              <p className="mt-2 text-xs text-ink-500">
                Form gönderen (<strong className="text-ink-700">{summary.formSubmits}</strong>) veya
                WhatsApp/Tel tıklayan kişiler
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink-500">Dönüşüm Oranı</p>
                <DeltaPill
                  current={Math.round(summary.conversionRate * 10)}
                  previous={Math.round(summary.previousConversionRate * 10)}
                />
              </div>
              <p className="mt-2.5 font-serif text-3xl text-ice-800">
                {formatPercent(summary.conversionRate)}
              </p>
              <p className="mt-2 text-xs text-ink-500">
                Her 100 ziyaretçiden iletişime geçme oranı
              </p>
            </Card>
          </div>

          {/* Zaman serisi grafiği */}
          <AnalyticsChart series={data.series} />

          {/* Dönüşüm Hunisi + Tıklama Aksiyonları */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="font-serif text-lg text-ink-900">Randevu ve İletişim Hunisi</h2>
              <p className="mt-1 text-xs text-ink-500">
                Siteye gelenlerin hangi adımda randevu formuna ya da iletişime geçtiğini gösterir.
              </p>
              <div className="mt-5 space-y-4">
                {data.funnel.map((step, idx) => {
                  const isAlternative = step.key === "direct_contact";
                  return (
                    <div
                      key={step.key}
                      className={cn(isAlternative && "border-t border-dashed border-ink-200 pt-4")}
                    >
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium text-ink-800">{step.label}</span>
                        <span className="shrink-0 text-xs text-ink-500">
                          <strong className="text-sm font-semibold text-ink-900">
                            {step.count.toLocaleString("tr-TR")}
                          </strong>{" "}
                          ({formatPercent(step.percentOfStart)})
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-ink-100">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            isAlternative
                              ? "bg-emerald-500"
                              : idx === 3
                                ? "bg-emerald-600"
                                : "bg-ice-500",
                          )}
                          style={{
                            width: `${step.count > 0 ? Math.max(4, Math.min(100, step.percentOfStart)) : 0}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1 text-[0.72rem] text-ink-400">{step.description}</p>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card>
              <h2 className="font-serif text-lg text-ink-900">Tıklanan Butonlar</h2>
              <p className="mt-1 text-xs text-ink-500">
                Ziyaretçilerin site içindeki önemli iletişim adımlarına kaç kez tıkladığı.
              </p>
              <ul className="mt-5 divide-y divide-ink-100">
                {data.actions.map((item) => {
                  const meta = EVENT_LABELS[item.eventType] ?? {
                    label: item.eventType,
                    description: "",
                  };
                  return (
                    <li
                      key={item.eventType}
                      className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink-800">{meta.label}</p>
                        {meta.description ? (
                          <p className="text-xs text-ink-400">{meta.description}</p>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-base font-semibold text-ink-900">
                          {item.count.toLocaleString("tr-TR")}
                        </p>
                        <p className="text-[0.7rem] text-ink-400">
                          {item.uniqueVisitors.toLocaleString("tr-TR")} kişi
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>

          {/* Reklam Kampanyaları Performans Tablosu */}
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg text-ink-900">Reklam Kampanyaları Performansı</h2>
                <p className="mt-1 text-xs text-ink-500">
                  Hangi reklam kampanyasının kaç ziyaretçi ve kaç gerçek iletişim/form getirdiğini
                  karşılaştırın.
                </p>
              </div>
              <a
                href="#reklam-linki"
                className="text-xs font-medium text-ice-700 underline-offset-4 hover:underline"
              >
                + Yeni reklam linki oluştur
              </a>
            </div>

            {data.campaigns.length > 0 ? (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink-200 text-xs font-semibold uppercase tracking-[0.06em] text-ink-400">
                      <th className="py-2.5 pr-4">Kampanya</th>
                      <th className="py-2.5 pr-4">Kanal</th>
                      <th className="py-2.5 pr-4 text-right">Ziyaretçi</th>
                      <th className="py-2.5 pr-4 text-right">Randevu / İletişim Tık.</th>
                      <th className="py-2.5 pr-4 text-right">Form Gönderimi</th>
                      <th className="py-2.5 text-right">Dönüşüm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {data.campaigns.map((row) => (
                      <tr key={`${row.campaign}-${row.content ?? ""}-${row.channel}`}>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-ink-900">{row.campaign}</p>
                          {row.content ? (
                            <p className="mt-0.5 text-xs text-ink-400">Varyasyon: {row.content}</p>
                          ) : null}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge tone={CHANNEL_META[row.channel]?.isAd ? "info" : "neutral"}>
                            {channelLabel(row.channel)}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-right font-medium text-ink-800">
                          {row.visitors.toLocaleString("tr-TR")}
                        </td>
                        <td className="py-3 pr-4 text-right text-ink-600">
                          {(row.ctaClicks + row.contactClicks).toLocaleString("tr-TR")}
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold text-emerald-700">
                          {row.formSubmits.toLocaleString("tr-TR")}
                        </td>
                        <td className="py-3 text-right">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                              row.conversionRate >= 5
                                ? "bg-emerald-100 text-emerald-800"
                                : row.conversionRate > 0
                                  ? "bg-ice-100 text-ice-800"
                                  : "bg-ink-100 text-ink-500",
                            )}
                          >
                            {formatPercent(row.conversionRate)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-5">
                <EmptyState>
                  Bu dönemde etiketli bir reklam trafiği henüz kaydedilmedi. Aşağıdaki{" "}
                  <strong>Reklam Linki Hazırla</strong> aracından link oluşturup Instagram veya
                  Google reklamınıza eklediğinizde kampanyalar burada otomatik listelenir.
                </EmptyState>
              </div>
            )}
          </Card>

          {/* Umami Tarzı Kırılım Kartları: Kaynaklar & En Çok Bakılan Sayfalar */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="font-serif text-lg text-ink-900">Nereden Geldiler?</h2>
              <p className="mt-1 text-xs text-ink-500">
                Ziyaretçilerin siteye hangi kanaldan ulaştığı. &ldquo;Doğrudan Giriş&rdquo;; adresi
                elle yazanları, yer iminden açanları veya WhatsApp/DM gibi uygulamalardan etiketsiz
                linke tıklayanları kapsar.
              </p>
              {data.channels.length > 0 ? (
                <ul className="mt-5 space-y-2.5">
                  {data.channels.map((item) => {
                    const meta = CHANNEL_META[item.channel] ?? {
                      label: item.channel,
                      isAd: item.isAd,
                      dotClass: "bg-ink-400",
                      barClass: "bg-ink-100",
                    };
                    const widthPct = Math.max(6, (item.visitors / maxChannelVisitors) * 100);
                    return (
                      <li key={item.channel} className="relative overflow-hidden rounded-xl">
                        <div
                          className={cn("absolute inset-y-0 left-0 rounded-xl", meta.barClass)}
                          style={{ width: `${widthPct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className={cn("h-2.5 w-2.5 shrink-0 rounded-full", meta.dotClass)}
                            />
                            <span className="truncate font-medium text-ink-800">{meta.label}</span>
                            {item.conversions > 0 ? (
                              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[0.7rem] font-medium text-emerald-800">
                                {item.conversions} iletişim
                              </span>
                            ) : null}
                          </div>
                          <span className="shrink-0 font-semibold text-ink-900">
                            {item.visitors.toLocaleString("tr-TR")}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-5">
                  <EmptyState>Henüz ziyaret kaynağı kaydı yok.</EmptyState>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="font-serif text-lg text-ink-900">En Çok Bakılan Sayfalar</h2>
              <p className="mt-1 text-xs text-ink-500">
                Hangi çalışma alanı veya sayfanın daha çok ilgi gördüğünü takip edin.
              </p>
              {data.pages.length > 0 ? (
                <ul className="mt-5 space-y-2.5">
                  {data.pages.map((page) => {
                    const widthPct = Math.max(6, (page.visitors / maxPageVisitors) * 100);
                    return (
                      <li key={page.path} className="relative overflow-hidden rounded-xl">
                        <div
                          className="absolute inset-y-0 left-0 rounded-xl bg-ice-50"
                          style={{ width: `${widthPct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium text-ink-800">{page.title}</span>
                              {page.localeTag && page.localeTag !== "TR" ? (
                                <span className="shrink-0 rounded bg-ink-100 px-1.5 py-0.5 text-[0.65rem] font-semibold text-ink-600">
                                  {page.localeTag}
                                </span>
                              ) : null}
                            </div>
                            <p className="truncate text-[0.72rem] text-ink-400">{page.path}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-semibold text-ink-900">
                              {page.visitors.toLocaleString("tr-TR")}
                            </p>
                            <p className="text-[0.68rem] text-ink-400">
                              {page.pageviews.toLocaleString("tr-TR")} açılış
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-5">
                  <EmptyState>Henüz sayfa görüntüleme kaydı yok.</EmptyState>
                </div>
              )}
            </Card>
          </div>

          {/* Şehir / Ülke + Cihazlar */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="font-serif text-lg text-ink-900">Hangi Şehirlerden?</h2>
              <p className="mt-1 text-xs text-ink-500">
                Ankara yüz yüze veya yurt dışı online reklam hedeflemesi için şehir/ülke dağılımı.
              </p>
              {data.locations.length > 0 ? (
                <ul className="mt-5 space-y-2.5">
                  {data.locations.map((loc) => {
                    const widthPct = Math.max(6, (loc.visitors / maxLocationVisitors) * 100);
                    return (
                      <li key={loc.label} className="relative overflow-hidden rounded-xl">
                        <div
                          className="absolute inset-y-0 left-0 rounded-xl bg-sand-100"
                          style={{ width: `${widthPct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                          <span className="truncate font-medium text-ink-800">{loc.label}</span>
                          <span className="shrink-0 font-semibold text-ink-900">
                            {loc.visitors.toLocaleString("tr-TR")}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-5">
                  <EmptyState>Henüz şehir/ülke verisi oluşmadı.</EmptyState>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="font-serif text-lg text-ink-900">Cihaz Dağılımı</h2>
              <p className="mt-1 text-xs text-ink-500">
                Instagram reklamlarının çoğu telefondan gelir; mobil deneyimi buradan izleyin.
              </p>
              <div className="mt-5 space-y-4">
                {data.devices.map((dev) => (
                  <div key={dev.device}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-ink-800">{DEVICE_LABELS[dev.device]}</span>
                      <span className="text-xs text-ink-500">
                        <strong className="text-sm font-semibold text-ink-900">
                          {dev.visitors.toLocaleString("tr-TR")}
                        </strong>{" "}
                        ({formatPercent(dev.percent)})
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-ink-100">
                      <div
                        className="h-full rounded-full bg-ice-600"
                        style={{
                          width: `${dev.visitors > 0 ? Math.max(4, Math.min(100, dev.percent)) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Son Hareketler Akışı */}
          <Card>
            <h2 className="font-serif text-lg text-ink-900">Son Hareketler</h2>
            <p className="mt-1 text-xs text-ink-500">
              Sitede gerçekleşen en son anonim ziyaretler ve buton tıklamaları.
            </p>
            {data.recentActivity.length > 0 ? (
              <ul className="mt-5 divide-y divide-ink-100">
                {data.recentActivity.map((item) => {
                  const readable = formatReadablePath(item.path);
                  const eventMeta = EVENT_LABELS[item.eventType];
                  const isConversion =
                    item.eventType === "form_tamamlandi" ||
                    item.eventType === "whatsapp_tikladi" ||
                    item.eventType === "telefon_tikladi";
                  const locationText = item.city
                    ? `${item.city}, ${formatCountryName(item.country)}`
                    : item.country
                      ? formatCountryName(item.country)
                      : null;

                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <Badge tone={isConversion ? "success" : item.eventType === "pageview" ? "neutral" : "info"}>
                          {item.eventType === "pageview"
                            ? readable.title
                            : (eventMeta?.label ?? item.eventType)}
                        </Badge>
                        <span className="text-xs text-ink-600">{channelLabel(item.channel)}</span>
                        {item.campaign ? (
                          <span className="rounded bg-ice-50 px-1.5 py-0.5 text-xs text-ice-800">
                            {item.campaign}
                          </span>
                        ) : null}
                        {locationText ? (
                          <span className="text-xs text-ink-400">· {locationText}</span>
                        ) : null}
                        <span className="text-xs text-ink-400">· {DEVICE_LABELS[item.device]}</span>
                      </div>
                      <span className="shrink-0 text-xs text-ink-400">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-5">
                <EmptyState>Bu dönemde henüz kayıtlı bir hareket yok.</EmptyState>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Reklam Linki Hazırla Aracı (tablo olmasa bile şimdiden kullanılabilir) */}
      <CampaignLinkBuilder siteUrl={env.siteUrl} />
    </div>
  );
}
