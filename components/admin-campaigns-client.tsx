"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminModal } from "@/components/admin-modal";

export type PillarOption = { id: string; name: string; slug: string };

export type CampaignItem = {
  id: string;
  pillarId: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  pillarName: string;
  status: string;
  targetAmount: string;
  collectedAmount: string;
  disbursedAmount: string;
};

export type DonationItem = {
  id: string;
  donationNumber: string;
  donorName: string;
  donorDisplayName: string;
  isAnonymous: boolean;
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

  // Modal buat campaign baru
  const [showCreateCampModal, setShowCreateCampModal] = useState(false);
  const [pillarId, setPillarId] = useState(pillars[0]?.id || "");
  const [title, setTitle] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [targetAmount, setTargetAmount] = useState("50000000");
  const [status, setStatus] = useState<"PUBLISHED" | "DRAFT">("PUBLISHED");

  // Modal edit campaign
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [editCampPillarId, setEditCampPillarId] = useState("");
  const [editCampTitle, setEditCampTitle] = useState("");
  const [editCampShort, setEditCampShort] = useState("");
  const [editCampDesc, setEditCampDesc] = useState("");
  const [editCampTarget, setEditCampTarget] = useState("");
  const [editCampStatus, setEditCampStatus] = useState("PUBLISHED");

  // Modal catat donasi manual / transfer WA
  const [showCreateDonModal, setShowCreateDonModal] = useState(false);
  const [donCampaignId, setDonCampaignId] = useState(campaigns[0]?.id || "");
  const [donAmount, setDonAmount] = useState("100000");
  const [donName, setDonName] = useState("");
  const [donEmail, setDonEmail] = useState("");
  const [donAnon, setDonAnon] = useState(false);
  const [donStatus, setDonStatus] = useState<"PAID" | "PENDING_PAYMENT">("PAID");
  const [donNote, setDonNote] = useState("");

  // Modal edit nominal / data donasi
  const [editingDonationId, setEditingDonationId] = useState<string | null>(null);
  const [editDonAmount, setEditDonAmount] = useState("");
  const [editDonName, setEditDonName] = useState("");
  const [editDonAnon, setEditDonAnon] = useState(false);
  const [editDonStatus, setEditDonStatus] = useState("PAID");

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
        setShowCreateCampModal(false);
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

  function startEditCampaign(c: CampaignItem) {
    setEditingCampaignId(c.id);
    setEditCampPillarId(c.pillarId);
    setEditCampTitle(c.title);
    setEditCampShort(c.shortDescription);
    setEditCampDesc(c.description);
    setEditCampTarget(c.targetAmount);
    setEditCampStatus(c.status);
  }

  async function handleSaveCampaignEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCampaignId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/campaigns/${editingCampaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pillarId: editCampPillarId,
          title: editCampTitle,
          shortDescription: editCampShort,
          description: editCampDesc,
          targetAmount: Number(editCampTarget),
          status: editCampStatus
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message || "Campaign diperbarui.", type: "success" });
        setEditingCampaignId(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal memperbarui campaign.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCampaign(id: string) {
    if (!confirm("Yakin ingin menghapus campaign ini?")) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/campaigns/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menghapus campaign.", type: "error" });
      }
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

  async function handleCreateManualDonation(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: donCampaignId,
          amount: Number(donAmount),
          donorDisplayName: donName,
          donorEmail: donEmail,
          isAnonymous: donAnon,
          status: donStatus,
          note: donNote
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({
          text: `${data.message} (${data.donation?.donationNumber})`,
          type: "success"
        });
        setDonName("");
        setDonEmail("");
        setDonNote("");
        setShowCreateDonModal(false);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal mencatat donasi.", type: "error" });
      }
    } catch {
      setMessage({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  function startEditDonation(d: DonationItem) {
    setEditingDonationId(d.id);
    setEditDonAmount(d.amount);
    setEditDonName(d.donorDisplayName);
    setEditDonAnon(d.isAnonymous);
    setEditDonStatus(d.status);
  }

  async function handleSaveDonationEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDonationId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/donations/${editingDonationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(editDonAmount),
          donorDisplayName: editDonName,
          isAnonymous: editDonAnon,
          status: editDonStatus
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setEditingDonationId(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menyimpan perubahan donasi.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDonation(id: string) {
    if (!confirm("Hapus catatan donasi ini dari database?")) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/donations/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menghapus donasi.", type: "error" });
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

      {/* Bar Aksi Modal Form */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">Aksi Cepat Campaign &amp; Donasi</h2>
          <p className="text-xs text-slate-500">
            Gunakan modal form untuk menambah campaign atau mencatat nominal donasi masuk manual.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canVerifyDonations && campaigns.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCreateDonModal(true)}
              className="btn-primary text-xs"
            >
              + Catat Donasi Masuk
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCreateCampModal(true)}
            className="btn-secondary text-xs"
          >
            + Buat Campaign Baru
          </button>
        </div>
      </div>

      {/* Daftar Campaign */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          Daftar Campaign &amp; Target Nominal ({campaigns.length})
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
                  Terkumpul: <strong className="text-slate-800">{formatRp(c.collectedAmount)}</strong> ·
                  Tersalurkan: <strong className="text-emerald-700">{formatRp(c.disbursedAmount)}</strong> ·
                  Target: <strong className="text-slate-700">{formatRp(c.targetAmount)}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => startEditCampaign(c)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green"
                >
                  Edit Target &amp; Detail
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeleteCampaign(c.id)}
                  className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  Hapus
                </button>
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
          Daftar &amp; Koreksi Nominal Donasi Masuk ({donations.length} terbaru)
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Verifikasi bukti transfer ke rekening BSI 7383733288, ubah nominal donasi lewat modal edit, atau hapus catatan yang salah.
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
                  Donatur: {d.donorName} ({d.donorEmail}) ·{" "}
                  {new Date(d.createdAt).toLocaleString("id-ID")}
                </p>
              </div>

              {canVerifyDonations && (
                <div className="flex flex-wrap items-center gap-2">
                  {d.status === "PENDING_PAYMENT" && (
                    <>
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
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startEditDonation(d)}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green"
                  >
                    Edit Nominal / Data
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteDonation(d.id)}
                    className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    Hapus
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

      {/* MODAL: Catat Donasi Masuk Manual */}
      <AdminModal
        open={showCreateDonModal}
        onClose={() => setShowCreateDonModal(false)}
        title="Catat Donasi Masuk (Manual / Konfirmasi WA)"
        description="Catat donasi transfer langsung ke BSI 7383733288 atau donasi tunai agar tercatat di Pusat Transparansi."
      >
        <form onSubmit={handleCreateManualDonation} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Campaign Tujuan
              </label>
              <select
                value={donCampaignId}
                onChange={(e) => setDonCampaignId(e.target.value)}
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
                Nominal Donasi (Rp)
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={donAmount}
                onChange={(e) => setDonAmount(e.target.value)}
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Status Pembayaran
              </label>
              <select
                value={donStatus}
                onChange={(e) => setDonStatus(e.target.value as "PAID" | "PENDING_PAYMENT")}
                className="input mt-1.5 w-full"
              >
                <option value="PAID">PAID (Sudah Masuk / Lunas)</option>
                <option value="PENDING_PAYMENT">PENDING_PAYMENT (Menunggu Cek)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Nama Donatur / Instansi
              </label>
              <input
                type="text"
                value={donName}
                onChange={(e) => setDonName(e.target.value)}
                placeholder="Contoh: Bpk. Ahmad / Hamba Allah"
                className="input mt-1.5 w-full"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Email Akun Donatur (Opsional)
              </label>
              <input
                type="email"
                value={donEmail}
                onChange={(e) => setDonEmail(e.target.value)}
                placeholder="Jika cocok, masuk ke riwayat akunnya"
                className="input mt-1.5 w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Catatan / Bukti Transfer (Opsional)
              </label>
              <input
                type="text"
                value={donNote}
                onChange={(e) => setDonNote(e.target.value)}
                placeholder="Misal: Transfer BSI konfirmasi WA"
                className="input mt-1.5 w-full"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={donAnon}
              onChange={(e) => setDonAnon(e.target.checked)}
            />
            Sembunyikan nama di publik (tampilkan sebagai Hamba Allah)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreateDonModal(false)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="btn-primary text-xs">
              {busy ? "Menyimpan..." : "+ Simpan Nominal Donasi"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* MODAL: Buat Campaign Baru */}
      <AdminModal
        open={showCreateCampModal}
        onClose={() => setShowCreateCampModal(false)}
        title="Buat Campaign Donasi Baru"
        description="Campaign berstatus PUBLISHED akan langsung tampil di beranda dan halaman program."
      >
        <form onSubmit={handleCreateCampaign} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Pilar Program
              </label>
              <select
                value={pillarId}
                onChange={(e) => setPillarId(e.target.value)}
                className="input mt-1.5 w-full"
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
                Target Dana (Rp)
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
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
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
              placeholder="Contoh: Wakaf 1 Juta Al-Qur'an untuk Pesantren Pelosok"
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
              Deskripsi &amp; Rincian Penyaluran
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan latar belakang, penerima manfaat, dan rencana pelaksanaan..."
              className="input mt-1.5 min-h-28 w-full"
              required
              minLength={20}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreateCampModal(false)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="btn-primary text-xs">
              {busy ? "Menyimpan..." : "+ Publikasikan Campaign"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* MODAL: Edit Campaign */}
      <AdminModal
        open={Boolean(editingCampaignId)}
        onClose={() => setEditingCampaignId(null)}
        title="Edit Target & Detail Campaign"
      >
        <form onSubmit={handleSaveCampaignEdit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500">
                Pilar Program
              </label>
              <select
                value={editCampPillarId}
                onChange={(e) => setEditCampPillarId(e.target.value)}
                className="input mt-1 w-full"
              >
                {pillars.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500">
                Target Nominal (Rp)
              </label>
              <input
                type="number"
                min={100000}
                step={50000}
                value={editCampTarget}
                onChange={(e) => setEditCampTarget(e.target.value)}
                className="input mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500">
                Status
              </label>
              <select
                value={editCampStatus}
                onChange={(e) => setEditCampStatus(e.target.value)}
                className="input mt-1 w-full"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="PAUSED">PAUSED</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Judul Campaign
            </label>
            <input
              type="text"
              value={editCampTitle}
              onChange={(e) => setEditCampTitle(e.target.value)}
              className="input mt-1 w-full"
              minLength={5}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Ringkasan Singkat
            </label>
            <input
              type="text"
              value={editCampShort}
              onChange={(e) => setEditCampShort(e.target.value)}
              className="input mt-1 w-full"
              minLength={10}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Deskripsi Lengkap
            </label>
            <textarea
              value={editCampDesc}
              onChange={(e) => setEditCampDesc(e.target.value)}
              className="input mt-1 min-h-24 w-full"
              minLength={20}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingCampaignId(null)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="btn-primary text-xs">
              Simpan Perubahan Campaign
            </button>
          </div>
        </form>
      </AdminModal>

      {/* MODAL: Edit Nominal & Data Donasi */}
      <AdminModal
        open={Boolean(editingDonationId)}
        onClose={() => setEditingDonationId(null)}
        title="Edit Nominal & Data Donasi"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveDonationEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500">
              Nominal Donasi (Rp)
            </label>
            <input
              type="number"
              min={1000}
              step={1000}
              value={editDonAmount}
              onChange={(e) => setEditDonAmount(e.target.value)}
              className="input mt-1.5 w-full"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500">
              Nama Tampil Donatur
            </label>
            <input
              type="text"
              value={editDonName}
              onChange={(e) => setEditDonName(e.target.value)}
              className="input mt-1.5 w-full"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500">
              Status Pembayaran
            </label>
            <select
              value={editDonStatus}
              onChange={(e) => setEditDonStatus(e.target.value)}
              className="input mt-1.5 w-full"
            >
              <option value="PAID">PAID</option>
              <option value="PENDING_PAYMENT">PENDING_PAYMENT</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={editDonAnon}
              onChange={(e) => setEditDonAnon(e.target.checked)}
            />
            Sembunyikan nama di publik (Anonim)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingDonationId(null)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="btn-primary text-xs">
              Simpan Perubahan Donasi
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
