"use client";

import { useSyncExternalStore } from "react";
import { isAnalyticsOptedOut, setAnalyticsOptOut } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const OPT_OUT_EVENT = "ek-analytics-opt-out-change";

function subscribe(callback: () => void) {
  window.addEventListener(OPT_OUT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(OPT_OUT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function DeviceOptOutToggle() {
  const optedOut = useSyncExternalStore(subscribe, isAnalyticsOptedOut, () => false);

  const toggle = () => {
    setAnalyticsOptOut(!optedOut);
    window.dispatchEvent(new Event(OPT_OUT_EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={optedOut}
      title="Siteyi kendiniz kontrol ederken ziyaretlerinizin istatistiklere karışmamasını sağlar."
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
        optedOut
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-ink-200 bg-white text-ink-600 hover:border-ink-300 hover:text-ink-900",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 w-2 rounded-full",
          optedOut ? "bg-emerald-500" : "bg-ink-300",
        )}
      />
      {optedOut ? "Bu cihaz sayılmıyor (Hariç)" : "Bu cihaz şu an sayılıyor"}
    </button>
  );
}
