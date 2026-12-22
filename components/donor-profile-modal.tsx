"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminModal } from "@/components/admin-modal";
import { compressPortraitFile } from "@/lib/image-client";

export function DonorProfileButton({
  initialName,
  email,
  initialPhone,
  initialImage
}: {
  initialName: string;
  email: string;
  initialPhone: string | null;
  initialImage: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone || "");
  const [image, setImage] = useState<string | null>(initialImage);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; type: "success" | "error" } | null>(null);

  function openModal() {
    setName(initialName);
    setPhone(initialPhone || "");
    setImage(initialImage);
    setStatus(null);
    setOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(null);
    try {
      const compressed = await compressPortraitFile(file, 400);
      setImage(compressed);
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : "Gagal memproses foto profil.",
        type: "error"
      });
    } finally {
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/donor/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: phone.trim() || null,
          image: image || null
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ text: data.error || "Gagal memperbarui profil.", type: "error" });
        return;
      }

      setStatus({ text: data.message, type: "success" });
      router.refresh();
      setTimeout(() => setOpen(false), 450);
    } catch {
      setStatus({ text: "Koneksi terputus saat menyimpan perubahan.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  const avatarInitial = (name || email || "D").trim().charAt(0).toUpperCase() || "D";

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className="btn-secondary w-full sm:w-auto justify-center gap-2 border-emerald-200 bg-brand-mint/50 py-2.5 text-xs font-bold text-brand-green hover:bg-brand-mint transition"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16.862 4.487a2.25 2.25 0 113.182 3.182L7.5 20.213l-4.5 1.125 1.125-4.5 12.737-12.351z"
          />
        </svg>
        <span>Edit Profil Akun</span>
      </button>

      <AdminModal
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        title="Kelola Akun Donatur"
        description="Perbarui nama lengkap, foto profil, dan nomor telepon Anda."
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {status && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
                status.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {status.text}
            </div>
          )}

          {/* Foto Profil */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            {image ? (
              <img
                src={image}
                alt={name || "Foto Profil"}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full object-cover border-2 border-brand-green/30 shadow-xs shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-green text-xl font-extrabold text-white">
                {avatarInitial}
              </div>
            )}

            <div className="space-y-2 min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-700">Foto Profil</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-bold text-brand-green hover:bg-brand-mint/50 transition">
                  <span>Pilih Foto Baru</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {image && (
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Format JPG, PNG, atau WebP. Gambar dikompresi otomatis.
              </p>
            </div>
          </div>

          {/* Nama Lengkap */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Nama Lengkap *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input text-sm"
              placeholder="Masukkan nama lengkap Anda"
            />
          </div>

          {/* Nomor Telepon */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input text-sm"
              placeholder="Contoh: 081234567890"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Dapat digunakan juga untuk masuk ke akun Anda maupun konfirmasi donasi.
            </p>
          </div>

          {/* Email Akun (Read-only) */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-500">
            <span className="font-bold text-slate-600">Email Login:</span>{" "}
            <span>{email}</span>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn-primary text-xs"
            >
              {busy ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </AdminModal>
    </>
  );
}
