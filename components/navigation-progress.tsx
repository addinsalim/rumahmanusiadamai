"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function ProgressTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const [showPill, setShowPill] = useState(false);
  const [targetArea, setTargetArea] = useState<"public" | "admin">("public");

  // Selesaikan status loading setiap kali rute selesai berpindah & pastikan anchor #hash ter-scroll mulus
  useEffect(() => {
    setNavigating(false);
    setShowPill(false);

    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (!hash || hash.length < 2) return;

    const targetId = decodeURIComponent(hash.slice(1));
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tryScroll = () => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      attempts += 1;
      if (attempts < 25) {
        timer = setTimeout(tryScroll, 80);
      }
    };

    // Beri jeda 1 frame agar Suspense/DOM selesai dirender
    timer = setTimeout(tryScroll, 60);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    let pillTimer: ReturnType<typeof setTimeout> | null = null;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const clearTimers = () => {
      if (pillTimer) clearTimeout(pillTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
    };

    const startLoading = (nextPathname: string) => {
      clearTimers();
      setTargetArea(nextPathname.startsWith("/admin") ? "admin" : "public");
      setNavigating(true);
      setShowPill(false);
      // Tampilkan pil lembut hanya jika transisi > 130ms agar tidak berkedip saat pindah instan
      pillTimer = setTimeout(() => setShowPill(true), 130);
      safetyTimer = setTimeout(() => {
        setNavigating(false);
        setShowPill(false);
      }, 10000);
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

        startLoading(nextUrl.pathname);
      } catch {
        // Abaikan URL tidak valid
      }
    };

    const handlePopState = () => {
      startLoading(window.location.pathname);
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      clearTimers();
    };
  }, []);

  if (!navigating) return null;

  const isAdminTarget = targetArea === "admin" || pathname?.startsWith("/admin");

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-50">
      {/* Bar progres halus di tepi paling atas */}
      <div className="h-[3px] w-full overflow-hidden bg-brand-mint/80">
        <div className="nav-progress-sweep h-full w-1/3 rounded-full bg-gradient-to-r from-brand-green via-brand-lime to-brand-green shadow-[0_0_10px_rgba(17,139,68,0.45)]" />
      </div>

      {/* Indikator status lembut untuk transisi halaman yang membutuhkan waktu */}
      {showPill && (
        <div className="mt-4 flex justify-center px-4">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-200/80 bg-white/95 px-4 py-2 text-xs font-semibold text-slate-700 shadow-lg shadow-emerald-950/5 backdrop-blur-md">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-green" />
            </span>
            <span>
              {isAdminTarget ? "Menyiapkan Portal Admin..." : "Menyiapkan halaman..."}
            </span>
          </div>
        </div>
      )}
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
