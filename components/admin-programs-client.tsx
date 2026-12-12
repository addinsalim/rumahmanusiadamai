"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminModal } from "@/components/admin-modal";

export type AdminPillarItem = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
};

export type AdminProgramDocItem = {
  id: string;
  pillarId: string;
  pillarName: string;
  pillarSlug: string;
  title: string;
  activityDate: string;
  location: string;
  summary: string;
  metric: string;
  tag: string;
  imageUrl: string | null;
  isPublished: boolean;
  createdAt: string;
};

export function AdminProgramsClient({
  pillars,
  documentations
}: {
  pillars: AdminPillarItem[];
  documentations: AdminProgramDocItem[];
}) {
  const router = useRouter();

  // Modal tambah dokumentasi/capaian baru
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [pillarId, setPillarId] = useState(pillars[0]?.id || "");
  const [title, setTitle] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const [location, setLocation] = useState("");
  const [metric, setMetric] = useState("");
  const [tag, setTag] = useState("");
  const [summary, setSummary] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isPublished, setIsPublished] = useState(true);

  // Modal edit dokumentasi
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editLoc, setEditLoc] = useState("");
  const [editMetric, setEditMetric] = useState("");
  const [editTag, setEditTag] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [editImg, setEditImg] = useState("");
  const [editPublished, setEditPublished] = useState(true);

  // Inline edit pilar (3 field -> tetap inline)
  const [editingPillarId, setEditingPillarId] = useState<string | null>(null);
  const [pName, setPName] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pActive, setPActive] = useState(true);

  const [busy, setBusy] = useState(false);
  const [syncingAi, setSyncingAi] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  async function handleCreateDoc(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/programs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pillarId,
          title,
          activityDate,
          location,
          summary,
          metric,
          tag,
          imageUrl,
          isPublished
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setTitle("");
        setActivityDate("");
        setLocation("");
        setMetric("");
        setTag("");
        setSummary("");
        setImageUrl("");
        setShowCreateModal(false);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menyimpan capaian.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  function startEditDoc(doc: AdminProgramDocItem) {
    setEditingDocId(doc.id);
    setEditTitle(doc.title);
    setEditDate(doc.activityDate);
    setEditLoc(doc.location);
    setEditMetric(doc.metric);
    setEditTag(doc.tag);
    setEditSummary(doc.summary);
    setEditImg(doc.imageUrl || "");
    setEditPublished(doc.isPublished);
  }

  async function handleSaveDocEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDocId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/programs/${editingDocId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          activityDate: editDate,
          location: editLoc,
          metric: editMetric,
          tag: editTag,
          summary: editSummary,
          imageUrl: editImg,
          isPublished: editPublished
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setEditingDocId(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal memperbarui dokumentasi.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDoc(id: string) {
    if (!confirm("Hapus catatan capaian & dokumentasi kegiatan ini?")) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/programs/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menghapus dokumentasi.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  function startEditPillar(p: AdminPillarItem) {
    setEditingPillarId(p.id);
    setPName(p.name);
    setPDesc(p.description || "");
    setPActive(p.isActive);
  }

  async function handleSavePillar(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPillarId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/programs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingPillarId,
          name: pName,
          description: pDesc,
          isActive: pActive
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setEditingPillarId(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal memperbarui pilar.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncChatbotKnowledge() {
    setSyncingAi(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/chatbot/knowledge/reindex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: false })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({
          text: "Knowledge Base AI Chatbot berhasil disinkronkan dengan capaian & data terbaru!",
          type: "success"
        });
      } else {
        setMessage({ text: data.error || "Gagal menyinkronkan AI Chatbot.", type: "error" });
      }
    } finally {
      setSyncingAi(false);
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

      {/* Bar Aksi Atas & Sinkron AI Chatbot */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-5">
        <div>
          <p className="text-sm font-bold text-slate-900">
            Kelola Capaian Nyata &amp; Sinkronisasi AI Chatbot
          </p>
          <p className="text-xs text-slate-600">
            Catat dokumentasi kegiatan nyata melalui modal form, lalu sinkronkan ke AI Chatbot.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn-primary text-xs"
          >
            + Tambah Capaian Kegiatan
          </button>
          <button
            type="button"
            onClick={handleSyncChatbotKnowledge}
            disabled={syncingAi}
            className="btn-secondary bg-white text-xs"
          >
            {syncingAi ? "Menyinkronkan..." : "Sinkronkan AI Chatbot"}
          </button>
        </div>
      </div>

      {/* Daftar Capaian & Dokumentasi Tercatat */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          Daftar Capaian &amp; Dokumentasi Program ({documentations.length})
        </h2>

        <div className="mt-5 space-y-3">
          {documentations.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-brand-green">{doc.pillarName}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                    {doc.tag}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      doc.isPublished
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {doc.isPublished ? "PUBLISHED" : "DRAFT"}
                  </span>
                </div>
                <h3 className="mt-1 font-bold text-slate-900">{doc.title}</h3>
                <p className="text-xs text-slate-500">
                  {doc.activityDate} · {doc.location} ·{" "}
                  <strong className="text-brand-green">{doc.metric}</strong>
                </p>
                <p className="mt-1 text-xs text-slate-600">{doc.summary}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => startEditDoc(doc)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeleteDoc(doc.id)}
                  className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
          {documentations.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              Belum ada capaian kegiatan tercatat. Semua halaman pilar program saat ini menampilkan status kosong (belum ada kegiatan).
            </div>
          )}
        </div>
      </section>

      {/* Pengaturan Pilar Program (Inline ringkas — hanya 3 field) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          Daftar Pilar Program Yayasan ({pillars.length})
        </h2>
        <div className="mt-4 space-y-3">
          {pillars.map((p) => {
            const isEditingP = editingPillarId === p.id;
            return (
              <div key={p.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900">{p.name}</h3>
                      <span className="font-mono text-xs text-slate-400">/{p.slug}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          p.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {p.isActive ? "AKTIF" : "NONAKTIF"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{p.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => (isEditingP ? setEditingPillarId(null) : startEditPillar(p))}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green"
                  >
                    {isEditingP ? "Tutup" : "Atur Pilar"}
                  </button>
                </div>

                {isEditingP && (
                  <form
                    onSubmit={handleSavePillar}
                    className="space-y-3 border-t border-slate-100 pt-3"
                  >
                    <input
                      type="text"
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      className="input w-full"
                      required
                    />
                    <textarea
                      value={pDesc}
                      onChange={(e) => setPDesc(e.target.value)}
                      className="input min-h-20 w-full"
                    />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <input
                          type="checkbox"
                          checked={pActive}
                          onChange={(e) => setPActive(e.target.checked)}
                        />
                        Pilar Aktif
                      </label>
                      <button type="submit" disabled={busy} className="btn-primary text-xs py-2">
                        Simpan Pilar
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* MODAL: Tambah Capaian */}
      <AdminModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Tambah Capaian & Dokumentasi Kegiatan Nyata"
        description="Catatan berstatus Published akan langsung tampil pada halaman program terkait."
      >
        <form onSubmit={handleCreateDoc} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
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
                Tanggal / Periode
              </label>
              <input
                type="text"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                placeholder="Contoh: Desember 2026"
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Kategori / Tag
              </label>
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Contoh: Distribusi Pelosok"
                className="input mt-1.5 w-full"
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Judul Kegiatan Nyata
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Penyaluran Mushaf Al-Qur'an Tahap 1"
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Capaian / Metrik Nyata
              </label>
              <input
                type="text"
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
                placeholder="Contoh: 100 Mushaf"
                className="input mt-1.5 w-full"
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Lokasi Kegiatan
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Duren Sawit, Jakarta Timur"
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                URL Foto / Dokumentasi (Opsional)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (opsional)"
                className="input mt-1.5 w-full"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Ringkasan Pelaksanaan
            </label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Jelaskan rincian pelaksanaan, penerima manfaat, dan hasil lapangan..."
              className="input mt-1.5 min-h-24 w-full"
              minLength={10}
              required
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            Publikasikan langsung di halaman program
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="btn-primary text-xs">
              {busy ? "Menyimpan..." : "+ Simpan Capaian Kegiatan"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* MODAL: Edit Capaian */}
      <AdminModal
        open={Boolean(editingDocId)}
        onClose={() => setEditingDocId(null)}
        title="Edit Capaian & Dokumentasi Kegiatan"
      >
        <form onSubmit={handleSaveDocEdit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-500">Judul</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="input mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500">Capaian</label>
              <input
                type="text"
                value={editMetric}
                onChange={(e) => setEditMetric(e.target.value)}
                className="input mt-1 w-full"
                required
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500">Tanggal</label>
              <input
                type="text"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="input mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500">Lokasi</label>
              <input
                type="text"
                value={editLoc}
                onChange={(e) => setEditLoc(e.target.value)}
                className="input mt-1 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500">Tag</label>
              <input
                type="text"
                value={editTag}
                onChange={(e) => setEditTag(e.target.value)}
                className="input mt-1 w-full"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500">
              URL Foto/Bukti (Opsional)
            </label>
            <input
              type="text"
              value={editImg}
              onChange={(e) => setEditImg(e.target.value)}
              className="input mt-1 w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500">
              Ringkasan Pelaksanaan
            </label>
            <textarea
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              className="input mt-1 min-h-20 w-full"
              required
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={editPublished}
              onChange={(e) => setEditPublished(e.target.checked)}
            />
            Publikasikan di halaman program
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingDocId(null)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={busy} className="btn-primary text-xs">
              Simpan Perubahan
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
