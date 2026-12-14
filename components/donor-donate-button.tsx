"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type QuickCampaign = {
  id: string;
  slug: string;
  title: string;
};

const PILLARS = [
  { slug: "wakaf-al-quran", icon: "📖", title: "Wakaf Al-Qur'an" },
  { slug: "pendidikan", icon: "🎓", title: "Pendidikan" },
  { slug: "kesehatan", icon: "🩺", title: "Kesehatan" },
  { slug: "sosial-kemanusiaan", icon: "🤝", title: "Sosial Kemanusiaan" }
];

export function DonorDonateButton({
  campaigns
}: {
  campaigns: QuickCampaign[];
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-primary self-start sm:self-center gap-2"
      >
        <span>Salurkan Donasi</span>
        <span aria-hidden="true">→</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="donor-donate-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-brand-mint/40 px-6 py-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-brand-green">
                  Salurkan Kebaikan Anda
                </p>
                <h2
                  id="donor-donate-modal-title"
                  className="mt-1 text-xl font-extrabold text-slate-900"
                >
                  Pilih Tujuan Penyaluran Donasi
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
              {/* 2 Tujuan Utama di Halaman Beranda */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Link
                  href="/#program"
                  onClick={() => setOpen(false)}
                  className="group flex flex-col justify-between rounded-2xl border border-emerald-200 bg-brand-mint/40 p-5 transition hover:border-brand-green hover:bg-brand-mint/70"
                >
                  <div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xl shadow-xs">
                      🏛️
                    </span>
                    <h3 className="mt-3 text-base font-extrabold text-slate-900 group-hover:text-brand-green">
                      Ke 4 Pilar Program
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Jelajahi empat pilar kebaikan utama dan dokumentasi program yayasan.
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-green">
                    Lihat 4 Pilar Program →
                  </span>
                </Link>

                <Link
                  href="/#campaign"
                  onClick={() => setOpen(false)}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-green hover:bg-emerald-50/40"
                >
                  <div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-mint text-xl">
                      ♡
                    </span>
                    <h3 className="mt-3 text-base font-extrabold text-slate-900 group-hover:text-brand-green">
                      Ke Campaign Pilihan
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Langsung menuju daftar campaign aktif untuk memilih nominal donasi.
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-green">
                    Lihat Campaign Pilihan →
                  </span>
                </Link>
              </div>

              {/* Pintasan Langsung per Pilar */}
              <div className="border-t border-slate-100 pt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Atau langsung buka halaman Pilar Program:
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {PILLARS.map((p) => (
                    <Link
                      key={p.slug}
                      href={`/program/${p.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-brand-green hover:bg-brand-mint/50 hover:text-brand-green transition"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span>{p.icon}</span>
                        <span className="truncate">{p.title}</span>
                      </span>
                      <span className="text-slate-400">→</span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Pintasan Langsung Campaign Aktif */}
              {campaigns.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Campaign Pilihan Aktif:
                  </p>
                  <div className="mt-2.5 space-y-2">
                    {campaigns.map((c) => (
                      <Link
                        key={c.id}
                        href={`/campaign/${c.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:border-brand-green hover:bg-brand-mint/40 hover:text-brand-green transition"
                      >
                        <span className="truncate">{c.title}</span>
                        <span className="shrink-0 text-brand-green">Donasi →</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
