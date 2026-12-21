"use client";

import { useState } from "react";

export function LogoutButton({
  className = "text-xs sm:text-sm text-slate-600 hover:text-red-600 font-medium disabled:opacity-50",
  onBeforeLogout
}: {
  className?: string;
  onBeforeLogout?: () => void;
}) {
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    if (busy) return;
    setBusy(true);
    try {
      onBeforeLogout?.();
      await fetch("/api/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store"
      });
    } catch {
      // Tetap arahkan keluar agar sesi klien bersih
    } finally {
      window.location.replace("/");
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={busy}
      className={className}
    >
      {busy ? "Keluar..." : "Keluar"}
    </button>
  );
}
