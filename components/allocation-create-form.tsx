"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AllocationCreateForm({
  campaigns
}: {
  campaigns: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id || "");
  const [amount, setAmount] = useState("1000000");
  const [purpose, setPurpose] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/allocations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          amount: Number(amount),
          purpose
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: "Pengajuan penyaluran dana berhasil diajukan!", type: "success" });
        setPurpose("");
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal mengajukan penyaluran dana.", type: "error" });
      }
    } catch {
      setMessage({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (campaigns.length === 0) {
    return null;
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-extrabold text-slate-900">Buat Pengajuan Penyaluran Baru</h2>
      <p className="mt-1 text-sm text-slate-500">
        Pengajuan yang dibuat harus disetujui oleh Finance Admin / Super Admin lain yang bukan pemohon.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Pilih Campaign
            </label>
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className="input mt-1.5 w-full"
              required
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Nominal Penyaluran (Rp)
            </label>
            <input
              type="number"
              min={10000}
              step={10000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input mt-1.5 w-full"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Tujuan & Rincian Penyaluran
          </label>
          <textarea
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="Contoh: Pembelian dan pengiriman 100 mushaf Al-Qur'an untuk Pondok Pesantren Darul Quran..."
            className="input mt-1.5 min-h-24 w-full"
            required
            minLength={10}
          />
        </div>

        {message && (
          <div
            className={`rounded-xl p-3 text-xs font-semibold ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {message.text}
          </div>
        )}

        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? "Mengajukan..." : "+ Ajukan Penyaluran Dana"}
        </button>
      </form>
    </section>
  );
}
