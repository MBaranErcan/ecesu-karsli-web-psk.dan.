"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";

export const SLOT_SELECT_EVENT = "appointment:select-slot";

export interface SelectedSlotDetail {
  note: string;
}

interface TimezoneOption {
  value: string;
  label: string;
  region: "auto" | "europe" | "america" | "turkiye";
}

const PRESET_TIMEZONES: TimezoneOption[] = [
  { value: "Europe/Berlin", label: "Avrupa (CET/CEST) — Berlin, Amsterdam, Paris, Varşova, Roma", region: "europe" },
  { value: "Europe/London", label: "Birleşik Krallık (GMT/BST) — Londra", region: "europe" },
  { value: "America/New_York", label: "ABD Doğu / Kanada (EST/EDT) — New York, Toronto", region: "america" },
  { value: "America/Chicago", label: "ABD Orta (CST/CDT) — Chicago", region: "america" },
  { value: "America/Los_Angeles", label: "ABD Batı (PST/PDT) — Los Angeles, Vancouver", region: "america" },
  { value: "Europe/Istanbul", label: "Türkiye (TRT / UTC+3) — Ankara, İstanbul", region: "turkiye" },
];

const PRESET_TIMEZONES_EN: TimezoneOption[] = [
  { value: "Europe/Berlin", label: "Central Europe (CET/CEST) — Berlin, Amsterdam, Paris, Warsaw, Rome", region: "europe" },
  { value: "Europe/London", label: "United Kingdom (GMT/BST) — London", region: "europe" },
  { value: "America/New_York", label: "US East / Canada (EST/EDT) — New York, Toronto", region: "america" },
  { value: "America/Chicago", label: "US Central (CST/CDT) — Chicago", region: "america" },
  { value: "America/Los_Angeles", label: "US West (PST/PDT) — Los Angeles, Vancouver", region: "america" },
  { value: "Europe/Istanbul", label: "Türkiye (TRT / UTC+3) — Ankara, Istanbul", region: "turkiye" },
];

const PRESET_TIMEZONES_DE: TimezoneOption[] = [
  { value: "Europe/Berlin", label: "Mitteleuropa (MEZ/MESZ) — Berlin, Amsterdam, Paris, Warschau, Rom", region: "europe" },
  { value: "Europe/London", label: "Vereinigtes Königreich (GMT/BST) — London", region: "europe" },
  { value: "America/New_York", label: "USA Ost / Kanada (EST/EDT) — New York, Toronto", region: "america" },
  { value: "America/Chicago", label: "USA Zentral (CST/CDT) — Chicago", region: "america" },
  { value: "America/Los_Angeles", label: "USA West (PST/PDT) — Los Angeles, Vancouver", region: "america" },
  { value: "Europe/Istanbul", label: "Türkei (TRT / UTC+3) — Ankara, Istanbul", region: "turkiye" },
];

/** Türkiye saatine (UTC+3, yaz saati yok) göre esnek online görüşme saatleri. */
const TRT_SLOTS: { hour: number; minute: number }[] = [
  { hour: 10, minute: 0 },
  { hour: 12, minute: 0 },
  { hour: 14, minute: 0 },
  { hour: 16, minute: 0 },
  { hour: 18, minute: 0 },
  { hour: 20, minute: 0 },
  { hour: 22, minute: 0 },
];

const LOCALE_TAGS: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-GB",
  de: "de-DE",
};

function getTurkeyTodayParts(now: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const lookup = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "1");
  return { year: lookup("year"), month: lookup("month"), day: lookup("day") };
}

function addDays(base: { year: number; month: number; day: number }, offset: number) {
  const dt = new Date(Date.UTC(base.year, base.month - 1, base.day + offset, 12, 0));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
    weekday: dt.getUTCDay(),
  };
}

function formatTime(date: Date, timeZone: string, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function getLocalHour(date: Date, timeZone: string): number {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hour12: false,
  }).format(date);
  return Number(hourStr) % 24;
}

const emptySubscribe = () => () => {};
const getClientDetectedTz = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";
const getServerDetectedTz = () => null;
const getClientMounted = () => true;
const getServerMounted = () => false;

interface TimezoneCalendarProps {
  id?: string;
  locale: Locale;
  dict: Dictionary;
  calendarUrl?: string;
  contactHref: string;
}

export function TimezoneCalendar({
  id = "saat-dilimi-takvimi",
  locale,
  dict,
  calendarUrl,
  contactHref,
}: TimezoneCalendarProps) {
  const copy = dict.appointment.timezoneCalendar;
  const localeTag = LOCALE_TAGS[locale];
  const presets =
    locale === "en" ? PRESET_TIMEZONES_EN : locale === "de" ? PRESET_TIMEZONES_DE : PRESET_TIMEZONES;

  const mounted = useSyncExternalStore(emptySubscribe, getClientMounted, getServerMounted);
  const detectedTz = useSyncExternalStore(
    emptySubscribe,
    getClientDetectedTz,
    getServerDetectedTz,
  );
  const [manualTz, setManualTz] = useState<string | null>(null);
  const selectedTz = manualTz ?? detectedTz ?? "Europe/Berlin";
  const now = useMemo(() => (mounted ? new Date() : null), [mounted]);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  const timezoneOptions = useMemo(() => {
    if (!detectedTz || presets.some((option) => option.value === detectedTz)) {
      return presets;
    }
    return [
      { value: detectedTz, label: `${copy.detectedPrefix}: ${detectedTz}`, region: "auto" as const },
      ...presets,
    ];
  }, [detectedTz, presets, copy.detectedPrefix]);

  const upcomingDays = useMemo(() => {
    if (!now) return [];
    const todayTr = getTurkeyTodayParts(now);
    const days: {
      key: string;
      year: number;
      month: number;
      day: number;
      shortLabel: string;
      fullLabel: string;
    }[] = [];

    for (let offset = 1; days.length < 7 && offset <= 14; offset += 1) {
      const candidate = addDays(todayTr, offset);
      // Pazar günü hariç haftanın 6 günü esnek online saat aralığı
      if (candidate.weekday === 0) continue;
      const sampleInstant = new Date(
        Date.UTC(candidate.year, candidate.month - 1, candidate.day, 12, 0),
      );
      days.push({
        key: `${candidate.year}-${String(candidate.month).padStart(2, "0")}-${String(candidate.day).padStart(2, "0")}`,
        year: candidate.year,
        month: candidate.month,
        day: candidate.day,
        shortLabel: new Intl.DateTimeFormat(localeTag, {
          timeZone: "Europe/Istanbul",
          weekday: "short",
          day: "numeric",
          month: "short",
        }).format(sampleInstant),
        fullLabel: new Intl.DateTimeFormat(localeTag, {
          timeZone: "Europe/Istanbul",
          weekday: "long",
          day: "numeric",
          month: "long",
        }).format(sampleInstant),
      });
    }
    return days;
  }, [now, localeTag]);

  const activeDay = upcomingDays[selectedDayIndex] ?? upcomingDays[0];

  const slots = useMemo(() => {
    if (!activeDay) return [];
    return TRT_SLOTS.map(({ hour, minute }) => {
      // Türkiye sabit UTC+3
      const instant = new Date(
        Date.UTC(activeDay.year, activeDay.month - 1, activeDay.day, hour - 3, minute),
      );
      const localHour = getLocalHour(instant, selectedTz);
      const localTime = formatTime(instant, selectedTz, localeTag);
      const trtTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      const localDateLabel = new Intl.DateTimeFormat(localeTag, {
        timeZone: selectedTz,
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(instant);

      return {
        id: `${activeDay.key}-${trtTime}`,
        localHour,
        localTime,
        trtTime,
        localDateLabel,
      };
    }).filter((slot) => slot.localHour >= 7 && slot.localHour <= 22);
  }, [activeDay, selectedTz, localeTag]);

  const currentLocalClock = now ? formatTime(now, selectedTz, localeTag) : null;
  const currentTrtClock = now ? formatTime(now, "Europe/Istanbul", localeTag) : null;
  const selectedSlot = slots.find((slot) => slot.id === selectedSlotId) ?? null;

  const handleSelectSlot = (slot: (typeof slots)[number]) => {
    setSelectedSlotId(slot.id);
    const note = copy.slotPrefillTemplate
      .replace("{date}", slot.localDateLabel)
      .replace("{localTime}", slot.localTime)
      .replace("{timeZone}", selectedTz)
      .replace("{trtTime}", slot.trtTime);

    window.dispatchEvent(
      new CustomEvent<SelectedSlotDetail>(SLOT_SELECT_EVENT, {
        detail: { note },
      }),
    );

    const formEl = document.getElementById("on-gorusme-formu");
    if (formEl) {
      formEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-3xl border border-ice-200/80 bg-ice-50/60 p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ice-700">
            {copy.eyebrow}
          </p>
          <h2 className="mt-2 font-serif text-2xl text-ink-900">{copy.title}</h2>
          <p className="mt-2.5 text-[0.95rem] leading-relaxed text-ink-600">{copy.lead}</p>
        </div>

        {calendarUrl ? (
          <a
            href={calendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("primary", "md")}
          >
            {copy.externalCalendarCta}
          </a>
        ) : null}
      </div>

      {/* Saat dilimi seçici ve canlı saat karşılaştırması */}
      <div className="mt-6 grid gap-4 rounded-2xl border border-ink-200/70 bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-end sm:p-5">
        <div>
          <label htmlFor="timezone-select" className="block text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
            {copy.timezoneLabel}
          </label>
          <select
            id="timezone-select"
            value={selectedTz}
            onChange={(event) => {
              setManualTz(event.target.value);
              setSelectedSlotId(null);
            }}
            className="mt-2 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-ice-500 focus:outline-none"
          >
            {timezoneOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {currentLocalClock && currentTrtClock ? (
          <div className="flex flex-wrap gap-3 text-xs text-ink-600 sm:flex-col sm:items-end sm:gap-1">
            <span>
              {copy.yourCurrentTime}:{" "}
              <strong className="font-semibold text-ink-900">{currentLocalClock}</strong>
            </span>
            <span>
              {copy.turkiyeCurrentTime}:{" "}
              <strong className="font-semibold text-ink-900">{currentTrtClock} (TRT)</strong>
            </span>
          </div>
        ) : null}
      </div>

      {/* Gün seçici */}
      {upcomingDays.length ? (
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
            {copy.dayStepLabel}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {upcomingDays.map((day, index) => {
              const isSelected = index === selectedDayIndex;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => {
                    setSelectedDayIndex(index);
                    setSelectedSlotId(null);
                  }}
                  aria-pressed={isSelected}
                  className={
                    isSelected
                      ? "rounded-xl bg-ice-700 px-3.5 py-2 text-sm font-medium text-white transition-colors"
                      : "rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-sm text-ink-700 transition-colors hover:border-ice-400 hover:text-ice-800"
                  }
                >
                  {day.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Otomatik çevrilmiş saat aralıkları */}
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">
            {copy.slotStepLabel}
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {slots.map((slot) => {
              const isSelected = selectedSlotId === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => handleSelectSlot(slot)}
                  aria-pressed={isSelected}
                  className={
                    isSelected
                      ? "flex flex-col items-start rounded-xl border border-ice-700 bg-ice-700 px-3.5 py-2.5 text-left text-white transition-colors"
                      : "flex flex-col items-start rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-left text-ink-800 transition-colors hover:border-ice-400 hover:bg-ice-50/50"
                  }
                >
                  <span className="text-base font-semibold">{slot.localTime}</span>
                  <span
                    className={
                      isSelected ? "text-[0.72rem] text-ice-100" : "text-[0.72rem] text-ink-500"
                    }
                  >
                    TR {slot.trtTime}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {selectedSlot ? (
        <div
          role="status"
          className="mt-5 rounded-xl border border-ice-300 bg-white px-4 py-3 text-sm text-ink-700"
        >
          <span className="font-medium text-ice-800">{copy.selectedBannerPrefix}</span>{" "}
          {selectedSlot.localDateLabel} · <strong>{selectedSlot.localTime}</strong> ({selectedTz}) /{" "}
          TR {selectedSlot.trtTime}. {copy.selectedBannerSuffix}
        </div>
      ) : (
        <p className="mt-5 text-xs leading-relaxed text-ink-500">{copy.helperNote}</p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ice-200/80 pt-4 text-sm text-ink-600">
        <span>{copy.freeIntroHint}</span>
        <Link
          href={contactHref}
          className="font-medium text-ice-700 underline underline-offset-4 hover:text-ice-900"
        >
          {copy.contactForFreeIntro}
        </Link>
      </div>
    </section>
  );
}
