"use client";

import { useState } from "react";

export function AdminProfileForm({
  initialName,
  email,
  initialPhone
}: {
  initialName: string;
  email: string;
  initialPhone: string;
}) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: phone || null,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({
          text: data.message || "Profil akun admin berhasil diperbarui.",
          type: "success"
        });
        setCurrentPassword("");
        setNewPassword("");
      } else {
        setMessage({ text: data.error || "Gagal memperbarui profil.", type: "error" });
      }
    } catch {
      setMessage({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Nama Admin
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input mt-1.5 w-full"
            required
            minLength={2}
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Email Login Admin
          </label>
          <input
            type="email"
            value={email}
            disabled
            className="input mt-1.5 w-full bg-slate-100 text-slate-500 cursor-not-allowed"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
          Nomor Ponsel Admin (Opsional — untuk login via HP)
        </label>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Contoh: 0812xxxxxxxx"
          className="input mt-1.5 w-full"
        />
      </div>

      <div className="border-t border-slate-100 pt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Ganti Password Admin (Kosongkan jika tidak ingin mengganti)
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600">Password Saat Ini</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="input mt-1 w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Password Baru (Min. 8 karakter)</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              minLength={8}
              className="input mt-1 w-full"
            />
          </div>
        </div>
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
        {busy ? "Menyimpan..." : "Simpan Perubahan Akun Admin"}
      </button>
    </form>
  );
}
