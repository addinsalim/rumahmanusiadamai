"use client";

import { useState } from "react";

export const QRIS_IMAGE_PATH = "/qris-rmd.jpg";
export const QRIS_MERCHANT_NAME = "YYS RUMAH MANUSIA DAMAI";
export const QRIS_NMID = "ID1026657450502";

interface QrisPaymentCardProps {
  /** "full" displays the complete scannable QRIS card; "compact" fits inside sidebars/summary cards with modal zoom. */
  variant?: "full" | "compact";
  /** Optional formatted amount label shown when donor already entered a nominal. */
  amountLabel?: string;
  /** Optional dark-surface styling (e.g. inside the emerald gradient CTA on program pages). */
  darkSurface?: boolean;
}

/**
 * Reusable QRIS donasi card with full-resolution preview modal and direct download
 * so donors on mobile can save and scan via e-wallet / mobile banking gallery.
 */
export function QrisPaymentCard({
  variant = "full",
  amountLabel,
  darkSurface = false
}: QrisPaymentCardProps) {
  const [zoomed, setZoomed] = useState(false);

  const modal = zoomed ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Perbesar QRIS Donasi Yayasan Rumah Manusia Damai"
      onClick={() => setZoomed(false)}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-brand-green">
              QRIS Resmi Yayasan
            </p>
            <h3 className="text-sm font-bold text-slate-900">{QRIS_MERCHANT_NAME}</h3>
            <p className="text-[11px] font-mono text-slate-500">NMID: {QRIS_NMID}</p>
          </div>
          <button
            type="button"
            onClick={() => setZoomed(false)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            Tutup ✕
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <img
            src={QRIS_IMAGE_PATH}
            alt={`QRIS Donasi Resmi ${QRIS_MERCHANT_NAME} (NMID ${QRIS_NMID})`}
            className="mx-auto max-h-[68vh] w-full object-contain"
          />
        </div>

        {amountLabel && (
          <p className="mt-3 rounded-xl bg-brand-mint/70 px-3 py-2 text-center text-xs font-semibold text-slate-700">
            Nominal Donasi Anda: <strong className="text-brand-green">{amountLabel}</strong>
          </p>
        )}

        <div className="mt-4 flex gap-2.5">
          <a
            href={QRIS_IMAGE_PATH}
            download="QRIS-Yayasan-Rumah-Manusia-Damai.jpg"
            className="btn-primary flex-1 text-center text-xs"
          >
            Unduh Gambar QRIS
          </a>
          <button
            type="button"
            onClick={() => setZoomed(false)}
            className="btn-secondary text-xs"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (variant === "compact") {
    return (
      <>
        <div
          className={
            darkSurface
              ? "mt-4 flex items-center gap-3.5 rounded-2xl border border-white/20 bg-white/10 p-3.5 backdrop-blur-sm"
              : "mt-4 flex items-center gap-3.5 rounded-2xl border border-brand-green/25 bg-white p-3.5 shadow-xs"
          }
        >
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="group relative shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 transition hover:border-brand-green"
            title="Klik untuk memperbesar QRIS"
          >
            <img
              src={QRIS_IMAGE_PATH}
              alt={`QRIS ${QRIS_MERCHANT_NAME}`}
              className="h-20 w-16 object-cover object-center rounded-lg"
            />
            <span className="absolute inset-x-0 bottom-0 bg-slate-900/75 py-0.5 text-center text-[9px] font-bold text-white opacity-95 group-hover:bg-brand-green">
              Perbesar
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={
                  darkSurface
                    ? "rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-lime"
                    : "rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-green"
                }
              >
                QRIS Resmi
              </span>
              <span
                className={
                  darkSurface
                    ? "text-[11px] font-mono text-white/80"
                    : "text-[11px] font-mono text-slate-500"
                }
              >
                {QRIS_NMID}
              </span>
            </div>
            <p
              className={
                darkSurface
                  ? "mt-1 text-xs font-bold text-white"
                  : "mt-1 text-xs font-bold text-slate-900"
              }
            >
              {QRIS_MERCHANT_NAME}
            </p>
            <p
              className={
                darkSurface
                  ? "mt-0.5 text-[11px] text-white/80"
                  : "mt-0.5 text-[11px] text-slate-500"
              }
            >
              Scan via BSI Mobile, BCA, Mandiri, GoPay, OVO, DANA, ShopeePay, dll.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setZoomed(true)}
                className={
                  darkSurface
                    ? "rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-brand-green hover:bg-brand-mint transition"
                    : "rounded-lg border border-brand-green/40 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-brand-green hover:bg-emerald-100 transition"
                }
              >
                Lihat QRIS Besar
              </button>
              <a
                href={QRIS_IMAGE_PATH}
                download="QRIS-Yayasan-Rumah-Manusia-Damai.jpg"
                className={
                  darkSurface
                    ? "rounded-lg border border-white/30 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/15 transition"
                    : "rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition"
                }
              >
                Unduh
              </a>
            </div>
          </div>
        </div>
        {modal}
      </>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-brand-green/25 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-brand-green">
              Scan QRIS Resmi Yayasan
            </p>
            <p className="text-sm font-bold text-slate-900">{QRIS_MERCHANT_NAME}</p>
            <p className="font-mono text-[11px] text-slate-500">NMID: {QRIS_NMID}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomed(true)}
              className="rounded-xl border border-brand-green px-3 py-1.5 text-xs font-bold text-brand-green hover:bg-emerald-50 transition"
            >
              Perbesar
            </button>
            <a
              href={QRIS_IMAGE_PATH}
              download="QRIS-Yayasan-Rumah-Manusia-Damai.jpg"
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Unduh QRIS
            </a>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="w-full max-w-[230px] shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs transition hover:border-brand-green"
            title="Klik untuk memperbesar QRIS"
          >
            <img
              src={QRIS_IMAGE_PATH}
              alt={`QRIS Donasi Resmi ${QRIS_MERCHANT_NAME} (NMID ${QRIS_NMID})`}
              className="w-full rounded-xl object-contain"
            />
          </button>

          <div className="space-y-2.5 text-xs leading-relaxed text-slate-600">
            <p className="font-bold text-slate-800">Cara Bayar Mudah via QRIS:</p>
            <ol className="list-decimal space-y-1.5 pl-4">
              <li>
                Buka aplikasi Mobile Banking atau E-Wallet berlogo{" "}
                <strong>QRIS</strong> (BSI, BCA, Mandiri, BRI, BNI, GoPay, OVO, DANA,
                ShopeePay, LinkAja).
              </li>
              <li>
                Scan kode QR di samping atau klik <strong>Unduh QRIS</strong> lalu
                unggah dari galeri HP Anda.
              </li>
              <li>
                Pastikan nama penerima tertera{" "}
                <strong>{QRIS_MERCHANT_NAME}</strong>.
              </li>
              <li>
                Masukkan nominal{amountLabel ? ` (${amountLabel})` : ""}, konfirmasi
                pembayaran, lalu kirim bukti bayar ke WhatsApp Admin.
              </li>
            </ol>
          </div>
        </div>
      </div>
      {modal}
    </>
  );
}
