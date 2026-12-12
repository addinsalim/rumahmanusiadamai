"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function ProgressTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);

  // Selesaikan status loading setiap kali rute atau query parameter selesai berpindah
  useEffect(() => {
    setNavigating(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const startLoading = () => {
      setNavigating(true);
      if (safetyTimer) clearTimeout(safetyTimer);
      safetyTimer = setTimeout(() => setNavigating(false), 10000);
    };

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href") || "";
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const isSameRoute =
          nextUrl.pathname === window.location.pathname &&
          nextUrl.search === window.location.search;
        if (isSameRoute) return;

        startLoading();
      } catch {
        // Abaikan URL tidak valid
      }
    };

    const handlePopState = () => startLoading();

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, []);

  if (!navigating) return null;

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <div className="h-1 w-full overflow-hidden bg-brand-mint/70">
        <div className="h-full w-1/2 animate-[pulse_0.9s_ease-in-out_infinite] bg-gradient-to-r from-brand-green via-brand-lime to-brand-green" />
      </div>
      <div className="mt-3 flex justify-center px-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/95 px-4 py-1.5 text-xs font-bold text-brand-green shadow-md backdrop-blur">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-green border-t-transparent" />
          <span>Memuat halaman...</span>
        </div>
      </div>
    </div>
  );
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <ProgressTracker />
    </Suspense>
  );
}
