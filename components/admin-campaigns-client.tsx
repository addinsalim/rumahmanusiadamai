"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type PillarOption = { id: string; name: string; slug: string };

export type CampaignItem = {
  id: string;
  title: string;
  slug: string;
  pillarName: string;
  status: string;
  targetAmount: string;
  collectedAmount: string;
};

export type DonationItem = {
  id: string;
  donationNumber: string;
  donorName: string;
  donorEmail: string;
  campaignTitle: string;
  amount: string;
  status: string;
  createdAt: string;
};

function formatRp(val: string | number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(val));
}

export function AdminCampaignsClient({
  pillars,
  campaigns,
  donations,
  canVerifyDonations
}: {
  pillars: PillarOption[];
  campaigns: CampaignItem[];
  donations: DonationItem[];
  canVerifyDonations: boolean;
}) {
  const router = useRouter();

  // Form buat campaign
  const [pillarId, setPillarId] = useState(pillars[0]?.id || "");
  const [title, setTitle] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [targetAmount, setTargetAmount] = useState("50000000");
  const [status, setStatus] = useState<"PUBLISHED" | "DRAFT">("PUBLISHED");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pillarId,
          title,
          shortDescription,
          description,
          targetAmount: Number(targetAmount),
          status
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message || "Campaign berhasil dibuat!", type: "success" });
        setTitle("");
        setShortDescription("");
        setDescription("");
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal membuat campaign.", type: "error" });
      }
    } catch {
      setMessage({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function handleCampaignStatus(id: string, nextStatus: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/campaigns/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal ubah status campaign.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyDonation(id: string, nextStatus: "PAID" | "CANCELLED") {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/donations/${id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal konfirmasi donasi.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {message && (
        <div
          className={`rounded-2xl p-4 text-sm font-semibold ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Buat Program Donasi Baru */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">Buat Campaign Donasi Baru</h2>
        <p className="mt-1 text-sm text-slate-500">
          Campaign yang berstatus PUBLISHED akan tampil di halaman beranda dan siap menerima donasi.
        </p>

        <form onSubmit={handleCreateCampaign} className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Pilar Program
              </label>
              <select
                value={pillarId}
                onChange={(e) => setPillarId(e.target.value)}
                className="input mt-1.5 w-full"
                required
              >
                {pillars.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Target Donasi (Rp)
              </label>
              <input
                type="number"
                min={100000}
                step={50000}
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Status Publikasi
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "PUBLISHED" | "DRAFT")}
                className="input mt-1.5 w-full"
              >
                <option value="PUBLISHED">Langsung Publikasikan (PUBLISHED)</option>
                <option value="DRAFT">Simpan Konsep (DRAFT)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Judul Program / Campaign
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Wakaf 1.000 Mushaf Al-Qur'an untuk Pesantren Pelosok"
              className="input mt-1.5 w-full"
              required
              minLength={5}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Ringkasan Singkat
            </label>
            <input
              type="text"
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Kalimat ringkas pengajak kebaikan (maks 500 karakter)"
              className="input mt-1.5 w-full"
              required
              minLength={10}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Deskripsi & Rincian Penyaluran
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan latar belakang, penerima manfaat, dan rencana pelaksanaan program..."
              className="input mt-1.5 min-h-28 w-full"
              required
              minLength={20}
            />
          </div>

          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? "Menyimpan..." : "+ Publikasikan Campaign"}
          </button>
        </form>
      </section>

      {/* Daftar Campaign */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          Daftar Campaign ({campaigns.length})
        </h2>
        <div className="mt-5 space-y-3">
          {campaigns.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"
            >
              <div>
                <p className="text-xs font-bold text-brand-green">{c.pillarName}</p>
                <h3 className="font-bold text-slate-900">{c.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Terkumpul: <strong className="text-slate-700">{formatRp(c.collectedAmount)}</strong> dari target{" "}
                  {formatRp(c.targetAmount)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  disabled={busy}
                  value={c.status}
                  onChange={(e) => handleCampaignStatus(c.id, e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="PAUSED">PAUSED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
            </div>
          ))}
          {campaigns.length === 0 && (
            <p className="text-sm text-slate-500">Belum ada campaign donasi.</p>
          )}
        </div>
      </section>

      {/* Daftar Donasi Masuk */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          Konfirmasi Donasi Masuk ({donations.length} terbaru)
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Verifikasi bukti transfer manual donatur ke rekening BSI 7383733288 agar tercatat pada halaman Transparansi.
        </p>

        <div className="mt-5 space-y-3">
          {donations.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">
                    {d.donationNumber}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      d.status === "PAID"
                        ? "bg-emerald-50 text-emerald-700"
                        : d.status === "PENDING_PAYMENT"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                <h3 className="mt-1 font-bold text-slate-900">
                  {formatRp(d.amount)} — {d.campaignTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  Donatur: {d.donorName} ({d.donorEmail}) · {new Date(d.createdAt).toLocaleString("id-ID")}
                </p>
              </div>

              {canVerifyDonations && d.status === "PENDING_PAYMENT" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleVerifyDonation(d.id, "PAID")}
                    className="btn-primary text-xs py-1.5 px-4"
                  >
                    Konfirmasi Lunas
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleVerifyDonation(d.id, "CANCELLED")}
                    className="rounded-full border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    Batalkan
                  </button>
                </div>
              )}
            </div>
          ))}
          {donations.length === 0 && (
            <p className="text-sm text-slate-500">Belum ada transaksi donasi tercatat.</p>
          )}
        </div>
      </section>
    </div>
  );
}
