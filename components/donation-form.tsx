"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BACKUP_WHATSAPP_DIGITS,
  BACKUP_WHATSAPP_NUMBER,
  OFFICIAL_WHATSAPP_DIGITS,
  OFFICIAL_WHATSAPP_NUMBER
} from "@/lib/constants";
import { QRIS_NMID, QrisPaymentCard } from "@/components/qris-payment-card";

const PRESETS = [50000, 100000, 250000, 500000, 1000000, 2500000];

type PaymentChannel = "QRIS" | "BSI";

export function DonationForm({
  campaignId,
  campaignTitle
}: {
  campaignId: string;
  campaignTitle?: string;
}) {
  const [amount, setAmount] = useState("100000");
  const [anonymous, setAnonymous] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>("QRIS");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [createdDonation, setCreatedDonation] = useState<{
    donationNumber: string;
    amount: number;
  } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setCreatedDonation(null);

    try {
      const response = await fetch("/api/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          amount: Number(amount),
          isAnonymous: anonymous,
          donorDisplayName: displayName
        })
      });
      const data = await response.json();
      if (response.ok) {
        setCreatedDonation({
          donationNumber: data.donation.donationNumber,
          amount: Number(amount)
        });
      } else {
        setError(data.error || "Donasi gagal dibuat.");
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  function formatRp(val: number) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(val);
  }

  async function copyAccount() {
    try {
      await navigator.clipboard.writeText("7383733288");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback jika clipboard diblokir browser
    }
  }

  if (createdDonation) {
    const channelLabel =
      paymentChannel === "QRIS"
        ? `QRIS YYS RUMAH MANUSIA DAMAI (NMID: ${QRIS_NMID})`
        : "Transfer BSI 7383733288 a.n. Yayasan Rumah Manusia Damai";

    const waText = encodeURIComponent(
      `Assalamu'alaikum Admin Yayasan Rumah Manusia Damai, saya ingin mengonfirmasi pembayaran donasi:${campaignTitle ? `\nProgram: ${campaignTitle}` : ""}\nKode Donasi: ${createdDonation.donationNumber}\nNominal: ${formatRp(createdDonation.amount)}\nMetode Pembayaran: ${channelLabel}`
    );

    return (
      <div className="mt-8 space-y-6 rounded-3xl border-2 border-brand-green bg-white p-6 sm:p-7 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-lg font-bold text-brand-green">
            ✓
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-green">
              Catatan Donasi Dibuat
            </p>
            <h2 className="text-xl font-extrabold text-slate-900">
              {createdDonation.donationNumber}
            </h2>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-brand-mint/50 px-5 py-3.5 text-sm">
          <span className="text-slate-700">Nominal yang harus dibayarkan:</span>
          <strong className="text-xl font-black text-brand-green">
            {formatRp(createdDonation.amount)}
          </strong>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
            Pilih Metode Pembayaran Resmi
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaymentChannel("QRIS")}
              className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                paymentChannel === "QRIS"
                  ? "border-brand-green bg-emerald-50 text-brand-green"
                  : "border-slate-200 bg-white text-slate-600 hover:border-brand-green/50"
              }`}
            >
              QRIS (E-Wallet &amp; M-Banking)
            </button>
            <button
              type="button"
              onClick={() => setPaymentChannel("BSI")}
              className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                paymentChannel === "BSI"
                  ? "border-brand-green bg-emerald-50 text-brand-green"
                  : "border-slate-200 bg-white text-slate-600 hover:border-brand-green/50"
              }`}
            >
              Transfer Bank BSI
            </button>
          </div>
        </div>

        {paymentChannel === "QRIS" ? (
          <QrisPaymentCard
            variant="full"
            amountLabel={formatRp(createdDonation.amount)}
          />
        ) : (
          <div className="rounded-2xl border border-emerald-200 bg-brand-mint/40 p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Transfer ke Rekening Resmi Yayasan
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-4 border border-brand-green/20">
              <div>
                <p className="text-xs font-bold text-brand-green">
                  Bank Syariah Indonesia (BSI)
                </p>
                <p className="font-mono text-2xl font-black tracking-wider text-slate-900">
                  7383733288
                </p>
                <p className="text-xs text-slate-600">a.n. Yayasan Rumah Manusia Damai</p>
              </div>
              <button
                type="button"
                onClick={copyAccount}
                className="rounded-xl border border-brand-green px-3 py-1.5 text-xs font-bold text-brand-green hover:bg-emerald-50 transition"
              >
                {copied ? "Tersalin ✓" : "Salin No. Rek"}
              </button>
            </div>
          </div>
        )}

        <p className="text-xs leading-relaxed text-slate-500">
          Setelah melakukan pembayaran melalui QRIS atau transfer BSI, kirimkan bukti pembayaran melalui WhatsApp Admin agar Admin Keuangan segera memverifikasi status donasi Anda menjadi lunas di Ruang Donatur.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a
            href={`https://wa.me/${OFFICIAL_WHATSAPP_DIGITS}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary flex-1 text-center text-xs sm:text-sm"
          >
            Konfirmasi Admin Utama ({OFFICIAL_WHATSAPP_NUMBER})
          </a>
          <a
            href={`https://wa.me/${BACKUP_WHATSAPP_DIGITS}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary text-center text-xs"
          >
            WA Cadangan ({BACKUP_WHATSAPP_NUMBER})
          </a>
          <Link href="/dashboard" className="btn-secondary text-center text-xs sm:text-sm">
            Pantau di Ruang Donatur
          </Link>
        </div>
      </div>
    );
  }

  const parsedNominal = Number(amount);
  const amountLabel =
    Number.isFinite(parsedNominal) && parsedNominal >= 1000
      ? formatRp(parsedNominal)
      : undefined;

  return (
    <div className="mt-8 space-y-6">
      <form
        onSubmit={submit}
        className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Pilih Nominal Cepat
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  Number(amount) === preset
                    ? "border-brand-green bg-emerald-50 text-brand-green"
                    : "border-slate-200 bg-white text-slate-700 hover:border-brand-green/50"
                }`}
              >
                {formatRp(preset)}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm font-semibold text-slate-700">
          Nominal donasi (Rupiah)
          <input
            className="input mt-2 font-bold text-lg text-brand-green"
            type="number"
            min="1000"
            step="1000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Metode Pembayaran yang Akan Digunakan
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentChannel("QRIS")}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                paymentChannel === "QRIS"
                  ? "border-brand-green bg-emerald-50 text-brand-green"
                  : "border-slate-200 bg-white text-slate-700 hover:border-brand-green/50"
              }`}
            >
              <span className="block text-xs font-extrabold">QRIS Instan</span>
              <span className="block text-[11px] font-normal text-slate-500">
                Scan semua e-wallet &amp; m-banking
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPaymentChannel("BSI")}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                paymentChannel === "BSI"
                  ? "border-brand-green bg-emerald-50 text-brand-green"
                  : "border-slate-200 bg-white text-slate-700 hover:border-brand-green/50"
              }`}
            >
              <span className="block text-xs font-extrabold">Transfer Bank BSI</span>
              <span className="block text-[11px] font-normal text-slate-500">
                No. Rek 7383733288 a.n. Yayasan
              </span>
            </button>
          </div>
        </div>

        <label className="flex items-center gap-3 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
            className="h-4 w-4 accent-brand-green"
          />
          Tampilkan sebagai donatur anonim (Hamba Allah)
        </label>

        {!anonymous && (
          <label className="block text-sm font-semibold text-slate-700">
            Nama yang ditampilkan
            <input
              className="input mt-2"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={150}
              placeholder="Nama donatur"
            />
          </label>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <button disabled={busy} className="btn-primary w-full py-3.5 text-base">
          {busy ? "Memproses Catatan Donasi..." : "Catat & Tampilkan Kode Pembayaran"}
        </button>
      </form>

      {/* Pratinjau QRIS langsung saat donatur berada di halaman donasi */}
      {paymentChannel === "QRIS" ? (
        <QrisPaymentCard variant="full" amountLabel={amountLabel} />
      ) : (
        <div className="rounded-2xl border border-emerald-200 bg-brand-mint/40 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-green">
            Rekening Resmi Bank Syariah Indonesia (BSI)
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 border border-brand-green/20">
            <div>
              <p className="font-mono text-2xl font-black tracking-wider text-slate-900">
                7383733288
              </p>
              <p className="text-xs text-slate-600">a.n. Yayasan Rumah Manusia Damai</p>
            </div>
            <button
              type="button"
              onClick={copyAccount}
              className="rounded-xl border border-brand-green px-3 py-1.5 text-xs font-bold text-brand-green hover:bg-emerald-50 transition"
            >
              {copied ? "Tersalin ✓" : "Salin No. Rek"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
