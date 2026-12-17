"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

type LegalDoc = {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  width: number;
  height: number;
  badge: string;
};

const LEGAL_DOCS: LegalDoc[] = [
  {
    id: "sk",
    title: "Keputusan Menteri Hukum RI",
    subtitle: "Pengesahan Pendirian Badan Hukum Yayasan Rumah Manusia Damai",
    src: "/legalitas/sk-pengesahan.jpg",
    width: 735,
    height: 1024,
    badge: "Dokumen SK Resmi"
  },
  {
    id: "lampiran",
    title: "Lampiran SK — Susunan Organ Yayasan",
    subtitle: "Daftar Pendiri, Pembina, Pengurus & Pengawas (NIK dilindungi)",
    src: "/legalitas/lampiran-sk.jpg",
    width: 717,
    height: 1024,
    badge: "Lampiran Resmi"
  }
];

export function LegalitasGallery() {
  const [activeDoc, setActiveDoc] = useState<LegalDoc | null>(null);

  useEffect(() => {
    if (!activeDoc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveDoc(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeDoc]);

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2">
        {LEGAL_DOCS.map((doc) => (
          <button
            key={doc.id}
            type="button"
            onClick={() => setActiveDoc(doc)}
            className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/70 text-left shadow-xs transition hover:border-brand-green/50 hover:shadow-md"
          >
            <div className="relative aspect-[7/10] w-full overflow-hidden bg-slate-100">
              <Image
                src={doc.src}
                alt={doc.title}
                width={doc.width}
                height={doc.height}
                className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.02]"
              />
              <span className="absolute left-3.5 top-3.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-brand-green shadow-xs border border-emerald-100">
                {doc.badge}
              </span>
              <span className="absolute bottom-3.5 right-3.5 rounded-full bg-slate-900/75 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs opacity-90 group-hover:bg-brand-green transition">
                Perbesar Dokumen ↗
              </span>
            </div>
            <div className="p-5 bg-white border-t border-slate-100 w-full">
              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-brand-green transition">
                {doc.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {doc.subtitle}
              </p>
            </div>
          </button>
        ))}
      </div>

      {activeDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeDoc.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveDoc(null);
          }}
        >
          <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-green">
                  {activeDoc.badge}
                </p>
                <h3 className="text-base font-extrabold text-slate-900">{activeDoc.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                aria-label="Tutup pratinjau dokumen"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto bg-slate-100 p-4">
              <Image
                src={activeDoc.src}
                alt={activeDoc.title}
                width={activeDoc.width}
                height={activeDoc.height}
                className="mx-auto h-auto w-full rounded-xl shadow-sm"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
