"use client";

import { useState } from "react";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";

export function MobileNav({
  isLoggedIn,
  isAdmin
}: {
  isLoggedIn: boolean;
  isAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/#tentang", label: "Tentang Kami" },
    { href: "/#legalitas", label: "Legalitas" },
    { href: "/#visi-misi", label: "Visi & Misi" },
    { href: "/#program", label: "Program" },
    { href: "/#pengurus", label: "Pengurus" },
    { href: "/#kontak", label: "Kontak" },
    { href: "/transparansi", label: "Transparansi" }
  ];

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Tutup menu" : "Buka menu"}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-brand-green hover:text-brand-green transition"
      >
        {open ? (
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-16 z-30 border-b border-slate-200 bg-white px-4 py-4 shadow-lg">
          <nav className="flex flex-col space-y-1">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-brand-mint hover:text-brand-green"
              >
                {item.label}
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-bold text-brand-green"
              >
                Panel Admin
              </Link>
            )}
            {isLoggedIn ? (
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="rounded-xl bg-slate-100 px-3 py-2.5 text-center text-xs font-bold text-slate-800 hover:bg-slate-200 transition"
                >
                  Ruang Donatur
                </Link>
                <LogoutButton
                  onBeforeLogout={() => setOpen(false)}
                  className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-center text-xs font-bold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50"
                />
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="btn-secondary text-center text-xs py-2"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="btn-primary text-center text-xs py-2"
                >
                  Daftar
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
