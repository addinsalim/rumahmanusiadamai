"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ORG_GROUP_META } from "@/lib/organization";

export type OrgGroupKey = "PENDIRI" | "PEMBINA" | "PENGAWAS" | "PENGURUS_HARIAN";

export type OrganizationMemberItem = {
  id: string;
  groupType: OrgGroupKey;
  roleTitle: string;
  fullName: string;
  subtitle: string | null;
  photoUrl: string | null;
  isHighlighted: boolean;
  isActive: boolean;
  sortOrder: number;
};

/**
 * Mengompres foto profil di sisi klien (maks lebar 640px, JPEG 0.85) agar tersimpan rapi & cepat
 * baik di database Vercel Serverless maupun lokal tanpa butuh storage eksternal tambahan.
 */
async function compressPortraitFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (JPG, PNG, atau WebP).");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Ukuran file asli maksimal 10 MB.");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Gambar tidak dapat dimuat."));
    el.src = dataUrl;
  });

  const maxWidth = 640;
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung kompresi gambar.");
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL("image/jpeg", 0.85);
}

export function AdminOrganizationClient({
  members
}: {
  members: OrganizationMemberItem[];
}) {
  const router = useRouter();

  // Form tambah anggota baru
  const [groupType, setGroupType] = useState<OrgGroupKey>("PENDIRI");
  const [roleTitle, setRoleTitle] = useState("");
  const [fullName, setFullName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [sortOrder, setSortOrder] = useState(String((members.length || 0) + 1));
  const [isHighlighted, setIsHighlighted] = useState(false);

  // Edit anggota inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editGroup, setEditGroup] = useState<OrgGroupKey>("PEMBINA");
  const [editRole, setEditRole] = useState("");
  const [editName, setEditName] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editPhoto, setEditPhoto] = useState("");
  const [editSort, setEditSort] = useState("1");
  const [editHighlight, setEditHighlight] = useState(false);
  const [editActive, setEditActive] = useState(true);

  const [busy, setBusy] = useState(false);
  const [syncingAi, setSyncingAi] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  async function handleFileSelect(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);
    try {
      const compressed = await compressPortraitFile(file);
      setter(compressed);
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Gagal memproses foto.",
        type: "error"
      });
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/organization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupType,
          roleTitle,
          fullName,
          subtitle,
          photoUrl,
          isHighlighted,
          sortOrder: Number(sortOrder) || 0,
          isActive: true
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setRoleTitle("");
        setFullName("");
        setSubtitle("");
        setPhotoUrl("");
        setSortOrder(String(members.length + 2));
        setIsHighlighted(false);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menambahkan anggota.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  function startEdit(m: OrganizationMemberItem) {
    setEditingId(m.id);
    setEditGroup(m.groupType);
    setEditRole(m.roleTitle);
    setEditName(m.fullName);
    setEditSubtitle(m.subtitle || "");
    setEditPhoto(m.photoUrl || "");
    setEditSort(String(m.sortOrder));
    setEditHighlight(m.isHighlighted);
    setEditActive(m.isActive);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/organization/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupType: editGroup,
          roleTitle: editRole,
          fullName: editName,
          subtitle: editSubtitle,
          photoUrl: editPhoto,
          sortOrder: Number(editSort) || 0,
          isHighlighted: editHighlight,
          isActive: editActive
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setEditingId(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal memperbarui anggota.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(m: OrganizationMemberItem) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/organization/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !m.isActive })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({
          text: `${m.fullName} sekarang ${!m.isActive ? "ditampilkan" : "disembunyikan"} di halaman depan.`,
          type: "success"
        });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal mengubah status tampil.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(m: OrganizationMemberItem) {
    if (!confirm(`Hapus ${m.fullName} (${m.roleTitle}) dari struktur organisasi?`)) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/organization/${m.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menghapus anggota.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncChatbot() {
    setSyncingAi(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/chatbot/knowledge/reindex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: false })
      });
      if (res.ok) {
        setMessage({
          text: "Susunan pengurus terbaru sudah disinkronkan ke AI Chatbot!",
          type: "success"
        });
      } else {
        const d = await res.json();
        setMessage({ text: d.error || "Gagal menyinkronkan ke AI Chatbot.", type: "error" });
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

      {/* Sinkron ke AI Chatbot */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-5">
        <div>
          <p className="text-sm font-bold text-slate-900">
            Sinkronisasi Struktur Organisasi ke AI Chatbot
          </p>
          <p className="text-xs text-slate-600">
            Setiap perubahan langsung tampil di halaman Beranda. Klik tombol ini agar AI Chatbot juga ikut mengetahui nama &amp; jabatan pengurus terbaru.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSyncChatbot}
          disabled={syncingAi}
          className="btn-primary text-xs"
        >
          {syncingAi ? "Menyinkronkan..." : "Sinkronkan ke AI Chatbot"}
        </button>
      </div>

      {/* Tambah Pendiri / Pengurus Baru */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          + Tambah Pendiri / Anggota Yayasan Baru
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Anda dapat menambahkan data Pendiri Yayasan, Dewan Pembina, Dewan Pengawas, maupun Pengurus Harian beserta foto profilnya.
        </p>

        <form onSubmit={handleCreate} className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Kategori Struktur
              </label>
              <select
                value={groupType}
                onChange={(e) => setGroupType(e.target.value as OrgGroupKey)}
                className="input mt-1.5 w-full"
              >
                {ORG_GROUP_META.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Jabatan
              </label>
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Contoh: Pendiri / Ketua Pembina"
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Urutan Tampil
              </label>
              <input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="input mt-1.5 w-full"
                required
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Nama Lengkap &amp; Gelar
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: H. Ahmad Fauzi, M.Si."
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Keterangan Jabatan (Opsional)
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Contoh: Pendiri Yayasan Rumah Manusia Damai"
                className="input mt-1.5 w-full"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-[1fr_auto] items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Foto Profil (Upload dari HP/Laptop atau URL)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleFileSelect(e, setPhotoUrl)}
                  className="text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-brand-green file:px-4 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-emerald-700"
                />
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl("")}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
              <input
                type="text"
                value={photoUrl.startsWith("data:") ? "" : photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="Atau tempel URL foto: /pengurus/... atau https://..."
                className="input bg-white text-xs"
              />
            </div>
            <div className="h-24 w-20 overflow-hidden rounded-2xl border border-slate-200 bg-white grid place-items-center shrink-0">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Preview"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <span className="text-[11px] text-slate-400">Preview</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={isHighlighted}
                onChange={(e) => setIsHighlighted(e.target.checked)}
              />
              Sorot kartu dengan lencana hijau (misal: Ketua / Pendiri Utama)
            </label>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? "Menyimpan..." : "+ Tambah ke Struktur Organisasi"}
            </button>
          </div>
        </form>
      </section>

      {/* Daftar Struktur Organisasi per Kelompok */}
      <section className="space-y-6">
        {ORG_GROUP_META.map((group) => {
          const groupMembers = members.filter((m) => m.groupType === group.key);
          return (
            <div
              key={group.key}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    {group.label} ({groupMembers.length})
                  </h2>
                  <p className="text-xs text-slate-500">{group.description}</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {groupMembers.map((m) => {
                  const isEditing = editingId === m.id;
                  const initial = m.fullName.trim().charAt(0).toUpperCase() || "R";

                  return (
                    <div key={m.id} className="rounded-2xl border border-slate-200 p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 grid place-items-center">
                            {m.photoUrl ? (
                              <img
                                src={m.photoUrl}
                                alt={m.fullName}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <span className="text-lg font-black text-brand-green">{initial}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  m.isHighlighted
                                    ? "bg-brand-green text-white"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {m.roleTitle}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                Urutan #{m.sortOrder}
                              </span>
                              {!m.isActive && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                                  Disembunyikan
                                </span>
                              )}
                            </div>
                            <h3 className="mt-1 font-bold text-slate-900">{m.fullName}</h3>
                            {m.subtitle && (
                              <p className="text-xs text-slate-500">{m.subtitle}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => (isEditing ? setEditingId(null) : startEdit(m))}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green"
                          >
                            {isEditing ? "Tutup Edit" : "Edit Nama & Foto"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleActive(m)}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                          >
                            {m.isActive ? "Sembunyikan" : "Tampilkan"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(m)}
                            className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={handleSaveEdit}
                          className="space-y-4 border-t border-slate-100 pt-4"
                        >
                          <div className="grid gap-3 md:grid-cols-3">
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-slate-500">
                                Kategori
                              </label>
                              <select
                                value={editGroup}
                                onChange={(e) => setEditGroup(e.target.value as OrgGroupKey)}
                                className="input mt-1 w-full"
                              >
                                {ORG_GROUP_META.map((g) => (
                                  <option key={g.key} value={g.key}>
                                    {g.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-slate-500">
                                Jabatan
                              </label>
                              <input
                                type="text"
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value)}
                                className="input mt-1 w-full"
                                required
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-slate-500">
                                Urutan
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={editSort}
                                onChange={(e) => setEditSort(e.target.value)}
                                className="input mt-1 w-full"
                                required
                              />
                            </div>
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-slate-500">
                                Nama Lengkap &amp; Gelar
                              </label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="input mt-1 w-full"
                                required
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-slate-500">
                                Keterangan Singkat
                              </label>
                              <input
                                type="text"
                                value={editSubtitle}
                                onChange={(e) => setEditSubtitle(e.target.value)}
                                className="input mt-1 w-full"
                              />
                            </div>
                          </div>

                          <div className="grid gap-3 md:grid-cols-[1fr_auto] items-center rounded-2xl border border-slate-200 bg-slate-50 p-3">
                            <div className="space-y-2">
                              <label className="block text-[11px] font-bold uppercase text-slate-500">
                                Ganti Foto Profil
                              </label>
                              <div className="flex flex-wrap items-center gap-3">
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={(e) => handleFileSelect(e, setEditPhoto)}
                                  className="text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-brand-green file:px-3 file:py-1 file:text-xs file:font-bold file:text-white"
                                />
                                {editPhoto && (
                                  <button
                                    type="button"
                                    onClick={() => setEditPhoto("")}
                                    className="text-xs font-bold text-rose-600 hover:underline"
                                  >
                                    Kosongkan Foto
                                  </button>
                                )}
                              </div>
                              <input
                                type="text"
                                value={editPhoto.startsWith("data:") ? "" : editPhoto}
                                onChange={(e) => setEditPhoto(e.target.value)}
                                placeholder="Atau masukkan URL foto (/pengurus/... / https://...)"
                                className="input bg-white text-xs"
                              />
                            </div>
                            <div className="h-20 w-16 overflow-hidden rounded-xl border border-slate-200 bg-white grid place-items-center">
                              {editPhoto ? (
                                <img
                                  src={editPhoto}
                                  alt="Preview"
                                  className="h-full w-full object-cover object-top"
                                />
                              ) : (
                                <span className="text-[10px] text-slate-400">Tanpa Foto</span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
                              <label className="flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={editHighlight}
                                  onChange={(e) => setEditHighlight(e.target.checked)}
                                />
                                Sorot lencana hijau
                              </label>
                              <label className="flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={editActive}
                                  onChange={(e) => setEditActive(e.target.checked)}
                                />
                                Tampilkan di Beranda
                              </label>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                disabled={busy}
                                className="btn-primary text-xs py-2"
                              >
                                Simpan Perubahan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="btn-secondary text-xs py-2"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
                {groupMembers.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                    Belum ada anggota pada kategori {group.label}.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
