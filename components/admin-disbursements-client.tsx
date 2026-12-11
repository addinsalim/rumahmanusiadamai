"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ApprovedAllocationOption = {
  id: string;
  allocationNumber: string;
  campaignId: string;
  campaignTitle: string;
  amount: string;
  purpose: string;
};

export type CampaignOption = {
  id: string;
  title: string;
  pillarName: string;
  collectedAmount: string;
  disbursedAmount: string;
};

export type DisbursementItem = {
  id: string;
  allocationId: string;
  allocationNumber: string;
  campaignTitle: string;
  pillarName: string;
  amount: string;
  status: string;
  disbursedAt: string;
  recipientDescription: string;
  proofUrl: string | null;
  recorderName: string;
};

function formatRp(val: string | number | bigint) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(val));
}

export function AdminDisbursementsClient({
  campaigns,
  approvedAllocations,
  disbursements,
  canApproveFinance
}: {
  campaigns: CampaignOption[];
  approvedAllocations: ApprovedAllocationOption[];
  disbursements: DisbursementItem[];
  canApproveFinance: boolean;
}) {
  const router = useRouter();

  const [mode, setMode] = useState<"direct" | "allocation">(
    approvedAllocations.length > 0 ? "allocation" : "direct"
  );
  const [allocationId, setAllocationId] = useState(approvedAllocations[0]?.id || "");
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id || "");
  const [amount, setAmount] = useState("1000000");
  const [recipientDescription, setRecipientDescription] = useState("");
  const [disbursedAt, setDisbursedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [proofUrl, setProofUrl] = useState("");
  const [status, setStatus] = useState<"COMPLETED" | "PENDING">("COMPLETED");

  // Edit penyaluran inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editProof, setEditProof] = useState("");
  const [editStatus, setEditStatus] = useState("COMPLETED");

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const totalCollected = campaigns.reduce((acc, c) => acc + BigInt(c.collectedAmount), 0n);
  const totalDisbursed = campaigns.reduce((acc, c) => acc + BigInt(c.disbursedAmount), 0n);
  const totalBalance = totalCollected > totalDisbursed ? totalCollected - totalDisbursed : 0n;

  async function handleCreateDisbursement(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/disbursements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allocationId: mode === "allocation" ? allocationId : "",
          campaignId: mode === "direct" ? campaignId : "",
          amount: Number(amount),
          recipientDescription,
          disbursedAt,
          proofUrl,
          status
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setRecipientDescription("");
        setProofUrl("");
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal mencatat realisasi penyaluran.", type: "error" });
      }
    } catch {
      setMessage({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  function startEdit(d: DisbursementItem) {
    setEditingId(d.id);
    setEditAmount(d.amount);
    setEditDesc(d.recipientDescription);
    setEditDate(d.disbursedAt.slice(0, 10));
    setEditProof(d.proofUrl || "");
    setEditStatus(d.status);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/disbursements/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(editAmount),
          recipientDescription: editDesc,
          disbursedAt: editDate,
          proofUrl: editProof,
          status: editStatus
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setEditingId(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal memperbarui penyaluran.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Hapus catatan realisasi penyaluran ini?")) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/disbursements/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menghapus catatan penyaluran.", type: "error" });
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

      {/* Rekap Donasi Masuk vs Tersalurkan */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Rekapitulasi Donasi &amp; Dana Tersalurkan
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Ringkasan langsung dari donasi berstatus PAID dan penyaluran berstatus COMPLETED.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <div className="rounded-2xl bg-slate-50 px-4 py-2 border border-slate-200">
              <span className="text-slate-500">Masuk: </span>
              <strong className="text-slate-900">{formatRp(totalCollected)}</strong>
            </div>
            <div className="rounded-2xl bg-emerald-50 px-4 py-2 border border-emerald-200">
              <span className="text-emerald-700">Tersalurkan: </span>
              <strong className="text-emerald-800">{formatRp(totalDisbursed)}</strong>
            </div>
            <div className="rounded-2xl bg-brand-mint/40 px-4 py-2 border border-brand-green/30">
              <span className="text-brand-green">Saldo: </span>
              <strong className="text-slate-900">{formatRp(totalBalance)}</strong>
            </div>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Campaign</th>
                <th className="py-3 pr-4">Pilar</th>
                <th className="py-3 pr-4">Terkumpul (PAID)</th>
                <th className="py-3 pr-4">Tersalurkan (COMPLETED)</th>
                <th className="py-3">Saldo Program</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {campaigns.map((c) => {
                const col = BigInt(c.collectedAmount);
                const dis = BigInt(c.disbursedAmount);
                const rem = col > dis ? col - dis : 0n;
                return (
                  <tr key={c.id}>
                    <td className="py-3 pr-4 font-semibold text-slate-900">{c.title}</td>
                    <td className="py-3 pr-4 text-xs font-semibold text-brand-green">
                      {c.pillarName}
                    </td>
                    <td className="py-3 pr-4 text-slate-800">{formatRp(col)}</td>
                    <td className="py-3 pr-4 font-bold text-emerald-700">{formatRp(dis)}</td>
                    <td className="py-3 font-semibold text-slate-700">{formatRp(rem)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Form Catat Realisasi Penyaluran Nyata */}
      {canApproveFinance && campaigns.length > 0 && (
        <section className="rounded-3xl border border-emerald-200 bg-emerald-50/30 p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-extrabold text-slate-900">
            + Catat Realisasi Donasi Tersalurkan
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Setiap catatan berstatus COMPLETED otomatis memperbarui total dana tersalurkan di Panel Admin dan Pusat Transparansi publik.
          </p>

          <form onSubmit={handleCreateDisbursement} className="mt-5 space-y-4">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setMode("direct")}
                className={`rounded-xl px-4 py-2 text-xs font-bold border transition ${
                  mode === "direct"
                    ? "bg-brand-green text-white border-brand-green"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                Pilih Campaign Langsung
              </button>
              <button
                type="button"
                disabled={approvedAllocations.length === 0}
                onClick={() => setMode("allocation")}
                className={`rounded-xl px-4 py-2 text-xs font-bold border transition disabled:opacity-40 ${
                  mode === "allocation"
                    ? "bg-brand-green text-white border-brand-green"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                Dari Pengajuan APPROVED ({approvedAllocations.length})
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  {mode === "allocation" ? "Pengajuan Alokasi" : "Campaign Program"}
                </label>
                {mode === "allocation" ? (
                  <select
                    value={allocationId}
                    onChange={(e) => {
                      setAllocationId(e.target.value);
                      const picked = approvedAllocations.find((a) => a.id === e.target.value);
                      if (picked) {
                        setAmount(picked.amount);
                        if (!recipientDescription) setRecipientDescription(picked.purpose);
                      }
                    }}
                    className="input mt-1.5 w-full bg-white"
                    required
                  >
                    {approvedAllocations.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.allocationNumber} · {a.campaignTitle} ({formatRp(a.amount)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={campaignId}
                    onChange={(e) => setCampaignId(e.target.value)}
                    className="input mt-1.5 w-full bg-white"
                    required
                  >
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Nominal Tersalurkan (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="input mt-1.5 w-full bg-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Tanggal Penyaluran
                </label>
                <input
                  type="date"
                  value={disbursedAt}
                  onChange={(e) => setDisbursedAt(e.target.value)}
                  className="input mt-1.5 w-full bg-white"
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Keterangan Penerima Manfaat &amp; Lokasi
                </label>
                <input
                  type="text"
                  value={recipientDescription}
                  onChange={(e) => setRecipientDescription(e.target.value)}
                  placeholder="Contoh: Penyaluran 100 mushaf Al-Qur'an ke Pondok Pesantren X..."
                  className="input mt-1.5 w-full bg-white"
                  minLength={5}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "COMPLETED" | "PENDING")}
                  className="input mt-1.5 w-full bg-white"
                >
                  <option value="COMPLETED">COMPLETED (Sudah Tersalurkan)</option>
                  <option value="PENDING">PENDING (Dalam Proses)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Link Foto / Bukti Penyaluran (Opsional)
              </label>
              <input
                type="text"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                placeholder="https://... (opsional)"
                className="input mt-1.5 w-full bg-white"
              />
            </div>

            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? "Menyimpan..." : "+ Simpan Realisasi Penyaluran"}
            </button>
          </form>
        </section>
      )}

      {/* Daftar Catatan Penyaluran */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          Daftar Realisasi Dana Tersalurkan ({disbursements.length})
        </h2>

        <div className="mt-5 space-y-3">
          {disbursements.map((d) => {
            const isEditing = editingId === d.id;
            return (
              <div key={d.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {d.allocationNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          d.status === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <h3 className="mt-1 font-bold text-slate-900">
                      {formatRp(d.amount)} — {d.campaignTitle}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{d.recipientDescription}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Tanggal: {new Date(d.disbursedAt).toLocaleDateString("id-ID")} · Dicatat oleh{" "}
                      {d.recorderName}
                      {d.proofUrl ? ` · Bukti: ${d.proofUrl}` : ""}
                    </p>
                  </div>

                  {canApproveFinance && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => (isEditing ? setEditingId(null) : startEdit(d))}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green"
                      >
                        {isEditing ? "Tutup Edit" : "Edit"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(d.id)}
                        className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>

                {isEditing && canApproveFinance && (
                  <form
                    onSubmit={handleSaveEdit}
                    className="grid gap-3 border-t border-slate-100 pt-3 md:grid-cols-4 items-end"
                  >
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500">
                        Nominal (Rp)
                      </label>
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="input mt-1 w-full"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500">
                        Tanggal Salur
                      </label>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="input mt-1 w-full"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500">
                        Status
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="input mt-1 w-full"
                      >
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="PENDING">PENDING</option>
                        <option value="FAILED">FAILED</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500">
                        Link Bukti
                      </label>
                      <input
                        type="text"
                        value={editProof}
                        onChange={(e) => setEditProof(e.target.value)}
                        className="input mt-1 w-full"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-bold uppercase text-slate-500">
                        Keterangan Penerima Manfaat
                      </label>
                      <input
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="input mt-1 w-full"
                        minLength={5}
                        required
                      />
                    </div>
                    <div>
                      <button type="submit" disabled={busy} className="btn-primary w-full text-xs py-2.5">
                        Simpan Perubahan
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
          {disbursements.length === 0 && (
            <p className="text-sm text-slate-500">
              Belum ada realisasi penyaluran dana tercatat saat ini.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
