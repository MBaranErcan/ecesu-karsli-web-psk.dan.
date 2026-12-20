"use client";

import { useEffect } from "react";
import { ensureAdminDeviceOptOut } from "@/lib/analytics";

const OPT_OUT_EVENT = "ek-analytics-opt-out-change";

/**
 * Yönetim paneline giriş yapmış bir tarayıcıyı otomatik olarak site
 * istatistiklerinden hariç tutar; böylece yönetici ziyaretleri sayıları bozmaz.
 */
export function AdminAnalyticsAutoOptOut() {
  useEffect(() => {
    ensureAdminDeviceOptOut();
    window.dispatchEvent(new Event(OPT_OUT_EVENT));
  }, []);

  return null;
}
