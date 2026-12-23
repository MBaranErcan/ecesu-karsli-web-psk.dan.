"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface CampaignLinkBuilderProps {
  siteUrl: string;
}

const DESTINATION_OPTIONS = [
  { label: "Ana Sayfa", path: "/tr" },
  { label: "Online Danışmanlık", path: "/tr/online-danismanlik" },
  { label: "Sınav Dönemi Kaygısı", path: "/tr/calisma-alanlari/sinav-kaygisi" },
  { label: "Ankara Yüz Yüze", path: "/tr/ankara-psikolojik-danismanlik" },
  { label: "Randevu / Ön Görüşme", path: "/tr/randevu" },
  { label: "Çalışma Alanları", path: "/tr/calisma-alanlari" },
  { label: "Hakkımda", path: "/tr/hakkimda" },
  { label: "Özel adres yaz…", path: "__custom__" },
] as const;

const SOURCE_PRESETS = [
  { label: "Instagram Reklam", source: "instagram", medium: "reklam" },
  { label: "Google Reklam", source: "google", medium: "reklam" },
  { label: "Instagram Profil Bio", source: "instagram", medium: "bio" },
  { label: "Facebook Reklam", source: "facebook", medium: "reklam" },
  { label: "YouTube", source: "youtube", medium: "video" },
  { label: "WhatsApp Paylaşım", source: "whatsapp", medium: "share" },
] as const;

function slugifyTurkish(input: string): string {
  const map: Record<string, string> = {
    ç: "c",
    Ç: "c",
    ğ: "g",
    Ğ: "g",
    ı: "i",
    İ: "i",
    ö: "o",
    Ö: "o",
    ş: "s",
    Ş: "s",
    ü: "u",
    Ü: "u",
  };
  return input
    .trim()
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => map[ch] ?? ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function CampaignLinkBuilder({ siteUrl }: CampaignLinkBuilderProps) {
  const [selectedPath, setSelectedPath] = useState<string>("/tr/online-danismanlik");
  const [customPath, setCustomPath] = useState<string>("/tr/calisma-alanlari/sinav-kaygisi");
  const [presetIndex, setPresetIndex] = useState<number>(0);
  const [campaignRaw, setCampaignRaw] = useState<string>("sinav-kaygisi");
  const [contentRaw, setContentRaw] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const preset = SOURCE_PRESETS[presetIndex] ?? SOURCE_PRESETS[0];
  const base = siteUrl.replace(/\/+$/, "");
  const effectivePath =
    selectedPath === "__custom__"
      ? customPath.trim().startsWith("/")
        ? customPath.trim()
        : `/${customPath.trim()}`
      : selectedPath;

  const campaignSlug = slugifyTurkish(campaignRaw);
  const contentSlug = slugifyTurkish(contentRaw);

  const params = new URLSearchParams();
  params.set("utm_source", preset.source);
  params.set("utm_medium", preset.medium);
  if (campaignSlug) params.set("utm_campaign", campaignSlug);
  if (contentSlug) params.set("utm_content", contentSlug);

  const finalUrl = `${base}${effectivePath}?${params.toString()}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(finalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard erişilemiyorsa kullanıcı manuel kopyalayabilir.
    }
  };

  return (
    <div id="reklam-linki" className="rounded-2xl border border-ice-200 bg-ice-50/60 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex rounded-full bg-ice-100 px-2.5 py-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ice-800">
            Reklam Yardımcısı
          </span>
          <h2 className="mt-2 font-serif text-xl text-ink-900">Reklam Linki Hazırla</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-600">
            Instagram veya Google&apos;da reklam verirken web sitesi alanına buradan oluşturduğunuz
            linki yapıştırın. Hangi reklamın kaç ziyaretçi ve kaç randevu talebi getirdiğini
            yukarıdaki tabloda otomatik olarak görün.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* 1. Platform */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">
            1. Reklam veya paylaşım nereden?
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SOURCE_PRESETS.map((item, idx) => {
              const active = idx === presetIndex;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setPresetIndex(idx)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm transition-colors",
                    active
                      ? "bg-ink-900 text-white"
                      : "bg-white text-ink-700 ring-1 ring-ink-200 hover:ring-ink-300",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Hedef sayfa */}
        <div>
          <label
            htmlFor="utm-destination"
            className="block text-xs font-semibold uppercase tracking-[0.1em] text-ink-500"
          >
            2. Tıklayan kişi hangi sayfaya gitsin?
          </label>
          <select
            id="utm-destination"
            value={selectedPath}
            onChange={(e) => setSelectedPath(e.target.value)}
            className="mt-2.5 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-ice-500 focus:outline-none"
          >
            {DESTINATION_OPTIONS.map((opt) => (
              <option key={opt.path} value={opt.path}>
                {opt.label}
              </option>
            ))}
          </select>
          {selectedPath === "__custom__" ? (
            <input
              type="text"
              value={customPath}
              onChange={(e) => setCustomPath(e.target.value)}
              placeholder="/tr/calisma-alanlari/sinav-kaygisi"
              className="mt-2 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-sm text-ink-900 focus:border-ice-500 focus:outline-none"
            />
          ) : null}
        </div>

        {/* 3. Kampanya adı */}
        <div>
          <label
            htmlFor="utm-campaign"
            className="block text-xs font-semibold uppercase tracking-[0.1em] text-ink-500"
          >
            3. Kampanya adı (kendinize hatırlatıcı bir isim)
          </label>
          <input
            id="utm-campaign"
            type="text"
            value={campaignRaw}
            onChange={(e) => setCampaignRaw(e.target.value)}
            placeholder="Örn: sinav-kaygisi-ocak"
            className="mt-2 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-ice-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-ink-500">
            Türkçe karakterler ve boşluklar otomatik düzenlenir:{" "}
            <code className="rounded bg-white px-1.5 py-0.5 text-ink-700">
              {campaignSlug || "—"}
            </code>
          </p>
        </div>

        {/* 4. Opsiyonel görsel/video varyasyonu */}
        <div>
          <label
            htmlFor="utm-content"
            className="block text-xs font-semibold uppercase tracking-[0.1em] text-ink-500"
          >
            4. Görsel / Video farkı{" "}
            <span className="font-normal normal-case tracking-normal text-ink-400">(isteğe bağlı)</span>
          </label>
          <input
            id="utm-content"
            type="text"
            value={contentRaw}
            onChange={(e) => setContentRaw(e.target.value)}
            placeholder="Örn: reels-1 veya gorsel-a"
            className="mt-2 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-ice-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-ink-500">
            Aynı reklamda iki farklı görsel veya video denerseniz hangisinin daha iyi çalıştığını
            ayırabilirsiniz.
          </p>
        </div>
      </div>

      {/* Hazır link kutusu */}
      <div className="mt-6 rounded-xl border border-ink-200 bg-white p-4">
        <p className="text-xs font-medium text-ink-500">Kullanıma hazır reklam linkiniz:</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
          <code className="flex-1 overflow-x-auto rounded-lg bg-ink-50 px-3 py-2.5 text-xs text-ink-800">
            {finalUrl}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              "shrink-0 rounded-full px-5 py-2.5 text-sm font-medium transition-colors",
              copied
                ? "bg-emerald-600 text-white"
                : "bg-ice-700 text-white hover:bg-ice-800",
            )}
          >
            {copied ? "Kopyalandı ✓" : "Linki Kopyala"}
          </button>
        </div>
      </div>
    </div>
  );
}
