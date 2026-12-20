"use client";

import Script from "next/script";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ANALYTICS_EVENTS, trackEvent, trackPageView } from "@/lib/analytics";

interface AnalyticsProps {
  enabled: boolean;
  domain?: string;
  scriptSrc?: string;
}

/**
 * Gizlilik dostu, çerezsiz 1st-party ölçümleme + isteğe bağlı harici script.
 *
 * - Her sayfa geçişinde anonim görüntüleme kaydı gönderir (admin hariç).
 * - `data-analytics` özniteliği olan butonları, telefon, WhatsApp, Instagram
 *   ve randevu bağlantılarını otomatik takip eder.
 */
export function Analytics({ enabled, domain, scriptSrc }: AnalyticsProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>("a, button");
      if (!target) return;

      const named = target.dataset.analytics;
      if (named) {
        trackEvent(named);
        return;
      }

      const href = target.getAttribute("href") ?? "";
      if (href.startsWith("tel:")) {
        trackEvent(ANALYTICS_EVENTS.phoneClick);
      } else if (href.includes("wa.me") || href.includes("whatsapp.com")) {
        trackEvent(ANALYTICS_EVENTS.whatsappClick);
      } else if (href.includes("instagram.com")) {
        trackEvent(ANALYTICS_EVENTS.instagramClick);
      }
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (!enabled || !domain || !scriptSrc) return null;

  return <Script src={scriptSrc} data-domain={domain} strategy="afterInteractive" defer />;
}
