"use client";

import { useState } from "react";
import { AdminModal } from "@/components/admin-modal";

export type AdminUserItem = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  emailVerified: string | null;
  createdAt: string;
  roles: string[];
  donationCount: number;
};

const ALL_ROLES = [
  { code: "DONOR", label: "Donatur" },
  { code: "CONTENT_ADMIN", label: "Admin Konten" },
  { code: "CAMPAIGN_ADMIN", label: "Admin Program" },
  { code: "FINANCE_ADMIN", label: "Admin Keuangan" },
  { code: "SUPER_ADMIN", label: "Super Admin" }
] as const;

export function AdminUsersClient({
  initialUsers,
  currentAdminId
}: {
  initialUsers: AdminUserItem[];
  currentAdminId: string;
}) {
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [filterRole, setFilterRole] = useState<"ALL" | "ADMIN" | "DONOR">("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Modal & Form buat admin baru
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState("FINANCE_ADMIN");
  const [creating, setCreating] = useState(false);

  // Modal / Inline reset password
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState("");

  async function refreshUsers() {
    const res = await fetch("/api/admin/users");
    if (res.ok) {
      const data = await res.json();
      setUsers(
        data.users.map((u: any) => ({
          ...u,
          emailVerified: u.emailVerified ? String(u.emailVerified) : null,
          createdAt: String(u.createdAt)
        }))
      );
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone: phone || null,
          password,
          roles: [selectedRole]
        })
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ text: data.message || "Akun admin baru berhasil dibuat.", type: "success" });
        setName("");
        setEmail("");
        setPhone("");
        setPassword("");
        setShowCreateModal(false);
        await refreshUsers();
      } else {
        setFeedback({ text: data.error || "Gagal membuat akun admin.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setCreating(false);
    }
  }

  async function updateUser(
    id: string,
    payload: { isActive?: boolean; verifyEmail?: boolean; roles?: string[]; newPassword?: string }
  ) {
    setBusyId(id);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ text: data.message || "Akun berhasil diperbarui.", type: "success" });
        setResetTargetId(null);
        setNewPasswordInput("");
        await refreshUsers();
      } else {
        setFeedback({ text: data.error || "Gagal memperbarui akun.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  const filtered = users.filter((u) => {
    const isAdminUser = u.roles.some((r) => r !== "DONOR");
    if (filterRole === "ADMIN" && !isAdminUser) return false;
    if (filterRole === "DONOR" && isAdminUser) return false;

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone && u.phone.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          className={`rounded-2xl p-4 text-sm font-semibold ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Bar Aksi Atas */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">Manajemen Akun Pengguna</h2>
          <p className="text-xs text-slate-500">
            Tambahkan pengurus admin baru lewat modal form, atau ubah role &amp; status langsung di tabel di bawah.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="btn-primary text-xs"
        >
          + Tambah Akun Admin
        </button>
      </div>

      {/* Modal Form Tambah Akun Admin Baru */}
      <AdminModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Tambah Akun Admin / Pengurus"
        description="Akun admin dibuat langsung aktif dan terverifikasi untuk login menggunakan email atau nomor ponsel."
      >
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama pengurus"
                className="input mt-1.5 w-full"
                required
                minLength={2}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Email Login
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@rumahmanusiadamai.id"
                className="input mt-1.5 w-full"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Nomor Ponsel (Opsional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="input mt-1.5 w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Password Awal
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="input mt-1.5 w-full"
                required
                minLength={8}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Role / Hak Akses
            </label>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="input mt-1.5 w-full"
            >
              {ALL_ROLES.filter((r) => r.code !== "DONOR").map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label} ({r.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="btn-secondary text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={creating} className="btn-primary text-xs">
              {creating ? "Menyimpan..." : "+ Buat Akun Admin"}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Daftar Pengguna & Filter */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Daftar Seluruh Akun ({filtered.length})
            </h2>
            <p className="text-xs text-slate-500">Kelola role admin, aktivasi, dan reset password.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              {(["ALL", "ADMIN", "DONOR"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterRole(tab)}
                  className={`rounded-full px-3 py-1 transition ${
                    filterRole === tab
                      ? "bg-brand-green text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab === "ALL" ? "Semua" : tab === "ADMIN" ? "Admin" : "Donatur"}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / email / HP..."
              className="input w-56 text-sm"
            />
          </div>
        </div>

        <div className="mt-6 space-y-4">
          {filtered.map((user) => {
            const isSelf = user.id === currentAdminId;
            return (
              <div
                key={user.id}
                className="rounded-2xl border border-slate-200 p-4 transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{user.name}</h3>
                      {isSelf && (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          Akun Anda
                        </span>
                      )}
                      {user.isActive ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Aktif
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Nonaktif
                        </span>
                      )}
                      {user.emailVerified ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Email Terverifikasi
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          Belum Verifikasi Email
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {user.email} {user.phone ? `• ${user.phone}` : ""} • {user.donationCount} transaksi donasi
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {user.roles.map((r) => (
                        <span
                          key={r}
                          className="rounded-lg bg-brand-mint/70 px-2 py-0.5 text-[11px] font-bold text-brand-green"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Aksi Pengelolaan */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      disabled={busyId === user.id || isSelf}
                      value={user.roles[0] || "DONOR"}
                      onChange={(e) => updateUser(user.id, { roles: [e.target.value] })}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 disabled:opacity-50"
                      title="Ubah role utama"
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.label}
                        </option>
                      ))}
                    </select>

                    {!user.emailVerified && (
                      <button
                        type="button"
                        disabled={busyId === user.id}
                        onClick={() => updateUser(user.id, { verifyEmail: true })}
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        Verifikasi Email
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyId === user.id}
                      onClick={() =>
                        setResetTargetId(resetTargetId === user.id ? null : user.id)
                      }
                      className="rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Reset Password
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        disabled={busyId === user.id}
                        onClick={() => updateUser(user.id, { isActive: !user.isActive })}
                        className={`rounded-xl px-3 py-1.5 font-bold ${
                          user.isActive
                            ? "border border-rose-200 text-rose-700 hover:bg-rose-50"
                            : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        {user.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Form Reset Password Inline */}
                {resetTargetId === user.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <input
                      type="password"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="Masukkan password baru (min 8 karakter)"
                      minLength={8}
                      className="input flex-1 min-w-[220px] text-sm"
                    />
                    <button
                      type="button"
                      disabled={busyId === user.id || newPasswordInput.length < 8}
                      onClick={() => updateUser(user.id, { newPassword: newPasswordInput })}
                      className="btn-primary text-xs"
                    >
                      Simpan Password Baru
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(null);
                        setNewPasswordInput("");
                      }}
                      className="text-xs text-slate-500 hover:text-slate-700 px-2"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {filtered.length === 0 && (
            <p className="text-center text-sm text-slate-500 py-8">
              Tidak ada akun yang sesuai filter.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
