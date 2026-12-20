"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { TimeSeriesPoint } from "./queries";

type MetricKey = "visitors" | "pageviews" | "conversions";

const METRIC_TABS: { key: MetricKey; label: string; colorClass: string; activeBarClass: string }[] = [
  {
    key: "visitors",
    label: "Ziyaretçiler",
    colorClass: "bg-ice-500",
    activeBarClass: "bg-ice-600",
  },
  {
    key: "pageviews",
    label: "Sayfa Görüntüleme",
    colorClass: "bg-ink-400",
    activeBarClass: "bg-ink-700",
  },
  {
    key: "conversions",
    label: "İletişim / Dönüşüm",
    colorClass: "bg-emerald-500",
    activeBarClass: "bg-emerald-600",
  },
];

function computeNiceCeiling(maxVal: number): number {
  if (maxVal <= 4) return 4;
  if (maxVal <= 10) return Math.ceil(maxVal / 2) * 2;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const normalized = maxVal / magnitude;
  if (normalized <= 1.5) return 1.5 * magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 3) return 3 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  if (normalized <= 8) return 8 * magnitude;
  return 10 * magnitude;
}

export function AnalyticsChart({ series }: { series: TimeSeriesPoint[] }) {
  const [metric, setMetric] = useState<MetricKey>("visitors");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const activeTab = METRIC_TABS.find((t) => t.key === metric) ?? METRIC_TABS[0];
  const values = series.map((point) => point[metric]);
  const maxValue = values.reduce((acc, v) => (v > acc ? v : acc), 0);
  const ceiling = computeNiceCeiling(maxValue);
  const totalForMetric = values.reduce((acc, v) => acc + v, 0);

  const yTicks = [ceiling, Math.round(ceiling * 0.5), 0];
  const activePoint = hoveredIndex !== null ? series[hoveredIndex] : null;
  const labelStride = Math.max(1, Math.ceil(series.length / 8));

  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-lg text-ink-900">Zaman içinde hareketler</h2>
          <p className="mt-0.5 text-xs text-ink-500">
            Çubukların üzerine gelerek o gün veya saatteki tüm detayları görebilirsiniz.
          </p>
        </div>

        <div className="inline-flex rounded-full bg-ink-100 p-1" role="tablist" aria-label="Grafik metriği">
          {METRIC_TABS.map((tab) => {
            const active = tab.key === metric;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMetric(tab.key)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-white text-ink-900 shadow-xs"
                    : "text-ink-600 hover:text-ink-900",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Seçili nokta özet çubuğu (hover/tap ile güncellenir) */}
      <div className="mt-5 flex min-h-10 flex-wrap items-center justify-between gap-3 rounded-xl bg-ink-50 px-4 py-2.5 text-xs">
        {activePoint ? (
          <>
            <span className="font-semibold text-ink-900">{activePoint.label}</span>
            <div className="flex flex-wrap items-center gap-4 text-ink-700">
              <span>
                <strong className="font-semibold text-ice-700">{activePoint.visitors}</strong>{" "}
                ziyaretçi
              </span>
              <span>
                <strong className="font-semibold text-ink-900">{activePoint.pageviews}</strong>{" "}
                sayfa görüntüleme
              </span>
              <span>
                <strong className="font-semibold text-emerald-700">
                  {activePoint.conversions}
                </strong>{" "}
                iletişim / dönüşüm
              </span>
            </div>
          </>
        ) : (
          <>
            <span className="text-ink-500">
              Seçili metrik toplamı:{" "}
              <strong className="font-semibold text-ink-900">
                {totalForMetric.toLocaleString("tr-TR")}
              </strong>{" "}
              {activeTab.label.toLowerCase()}
            </span>
            <span className="text-ink-400">Detay için çubukların üzerine gelin</span>
          </>
        )}
      </div>

      {series.length === 0 ? (
        <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-dashed border-ink-200 text-sm text-ink-400">
          Bu aralık için henüz veri oluşmadı.
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex gap-3">
            {/* Y ekseni etiketleri */}
            <div className="flex h-52 w-8 shrink-0 flex-col justify-between pb-1 text-right text-[0.7rem] text-ink-400">
              {yTicks.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>

            {/* Grafik alanı */}
            <div
              className="relative flex h-52 flex-1 items-end gap-1 border-b border-ink-200 pb-0"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {/* Yatay kılavuz çizgileri */}
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                <div className="border-t border-dashed border-ink-100" />
                <div className="border-t border-dashed border-ink-100" />
                <div />
              </div>

              {series.map((point, index) => {
                const val = point[metric];
                const heightPct = val > 0 ? Math.max(4, (val / ceiling) * 100) : 0;
                const isHovered = hoveredIndex === index;

                return (
                  <button
                    key={point.key}
                    type="button"
                    onMouseEnter={() => setHoveredIndex(index)}
                    onFocus={() => setHoveredIndex(index)}
                    onClick={() => setHoveredIndex(index)}
                    aria-label={`${point.label}: ${point.visitors} ziyaretçi, ${point.pageviews} görüntüleme, ${point.conversions} iletişim`}
                    className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                  >
                    <span
                      className={cn(
                        "w-full max-w-8 rounded-t-md transition-all duration-150",
                        val === 0
                          ? "h-[2px] bg-ink-100 group-hover:bg-ink-200"
                          : isHovered
                            ? activeTab.activeBarClass
                            : activeTab.colorClass,
                        hoveredIndex !== null && !isHovered && val > 0 && "opacity-50",
                      )}
                      style={val > 0 ? { height: `${heightPct}%` } : undefined}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* X ekseni etiketleri */}
          <div className="mt-2 flex gap-3">
            <div className="w-8 shrink-0" />
            <div className="flex flex-1 justify-between text-[0.7rem] text-ink-400">
              {series.map((point, index) => {
                const show = index === 0 || index === series.length - 1 || index % labelStride === 0;
                return (
                  <span
                    key={point.key}
                    className={cn("truncate text-center", show ? "opacity-100" : "hidden sm:invisible")}
                  >
                    {point.shortLabel}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
