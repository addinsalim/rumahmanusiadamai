"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BACKUP_WHATSAPP_DIGITS,
  BACKUP_WHATSAPP_NUMBER,
  OFFICIAL_EMAIL_PRIMARY,
  OFFICIAL_WHATSAPP_DIGITS,
  OFFICIAL_WHATSAPP_NUMBER
} from "@/lib/constants";

export default function ForgotPasswordClient({
  smtpConfigured
}: {
  smtpConfigured: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [smtpActive, setSmtpActive] = useState(smtpConfigured);
  const [feedback, setFeedback] = useState<{
    text: string;
    type: "success" | "error" | "info";
  } | null>(null);

  function startCooldown() {
    setCooldown(60);
    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim()) return;
    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim() })
      });
      const data = await res.json();

      if (res.ok) {
        if (typeof data.smtpConfigured === "boolean") {
          setSmtpActive(data.smtpConfigured);
        }
        setFeedback({
          text: data.message,
          type: "info"
        });
        setStep(2);
        startCooldown();
      } else {
        setFeedback({
          text: data.error || "Gagal memproses permintaan reset password.",
          type: "error"
        });
      }
    } catch {
      setFeedback({
        text: "Terjadi gangguan koneksi ke server.",
        type: "error"
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || busy || !identifier.trim()) return;
    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({
          text: data.message || "Permintaan ulang kode reset password berhasil dikirim.",
          type: "info"
        });
        startCooldown();
      } else {
        setFeedback({
          text: data.error || "Gagal mengirim ulang kode.",
          type: "error"
        });
      }
    } catch {
      setFeedback({ text: "Gagal terhubung ke server.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (newPassword.length < 8) {
      setFeedback({ text: "Password baru minimal 8 karakter.", type: "error" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ text: "Konfirmasi password baru tidak cocok.", type: "error" });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          code: code.trim(),
          newPassword,
          confirmPassword
        })
      });
      const data = await res.json();

      if (res.ok) {
        setFeedback({
          text: "Password berhasil diperbarui! Mengalihkan ke halaman masuk...",
          type: "success"
        });
        const targetEmail = data.email || (identifier.includes("@") ? identifier.trim() : "");
        setTimeout(() => {
          router.push(
            `/login?reset=true${targetEmail ? `&email=${encodeURIComponent(targetEmail)}` : ""}`
          );
        }, 1200);
      } else {
        setFeedback({
          text: data.error || "Gagal memperbarui password.",
          type: "error"
        });
      }
    } catch {
      setFeedback({
        text: "Terjadi gangguan koneksi ke server saat menyimpan password.",
        type: "error"
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container-page grid min-h-[75vh] place-items-center pt-6 pb-24 md:py-12">
      <div className="w-full max-w-md rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm md:p-10">
        <div className="flex items-center justify-between">
          <span className="inline-block rounded-full bg-brand-mint/60 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-green">
            Pemulihan Akun
          </span>
          <span className="text-xs text-slate-400">
            {step === 1 ? "Langkah 1 dari 2" : "Langkah 2 dari 2"}
          </span>
        </div>

        <h1 className="mt-3 text-2xl sm:text-3xl font-black text-slate-900">
          {step === 1 ? "Lupa Password" : "Buat Password Baru"}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {step === 1
            ? "Masukkan email atau nomor ponsel yang terdaftar untuk menerima kode pengaturan ulang password."
            : "Masukkan kode verifikasi 6 digit dan kata sandi baru akun Anda."}
        </p>

        {!smtpActive && (
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
            <p className="font-bold text-amber-950">Info Layanan Email Yayasan</p>
            <p className="leading-relaxed">
              Pengiriman kode OTP via email otomatis belum aktif di server saat ini. Jika Anda tidak menerima email kode reset, silakan hubungi Admin Yayasan via WhatsApp resmi untuk dibantu reset akun secara langsung.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://wa.me/${OFFICIAL_WHATSAPP_DIGITS}?text=${encodeURIComponent(
                  `Assalamu'alaikum Admin Yayasan Rumah Manusia Damai, saya lupa password akun (${identifier || "email/no.HP saya"}). Mohon bantuannya untuk reset password.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 transition"
              >
                <span>Admin Utama ({OFFICIAL_WHATSAPP_NUMBER})</span>
                <span>&rarr;</span>
              </a>
              <a
                href={`https://wa.me/${BACKUP_WHATSAPP_DIGITS}?text=${encodeURIComponent(
                  `Assalamu'alaikum Admin Yayasan Rumah Manusia Damai, saya lupa password akun (${identifier || "email/no.HP saya"}). Mohon bantuannya untuk reset password.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition"
              >
                <span>Cadangan ({BACKUP_WHATSAPP_NUMBER})</span>
                <span>&rarr;</span>
              </a>
            </div>
            <p className="text-[11px] text-amber-800">
              Email Resmi Yayasan:{" "}
              <a href={`mailto:${OFFICIAL_EMAIL_PRIMARY}`} className="font-semibold underline">
                {OFFICIAL_EMAIL_PRIMARY}
              </a>
            </p>
          </div>
        )}

        {feedback && (
          <div
            className={`mt-5 rounded-2xl border p-4 text-xs font-semibold leading-relaxed ${
              feedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-sky-200 bg-sky-50 text-sky-900"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleRequestReset} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                Email atau Nomor Telepon
              </label>
              <input
                type="text"
                className="input mt-1.5 w-full font-medium"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="nama@email.com atau 0812xxxxxxxx"
                required
                autoComplete="username"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full py-3.5 text-base font-bold shadow-md shadow-brand-green/20 disabled:opacity-50"
            >
              {busy ? "Memproses Permintaan..." : "Kirim Kode Reset Password"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Kode Verifikasi (6 Digit)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setFeedback(null);
                  }}
                  className="text-xs text-slate-500 hover:text-brand-green hover:underline"
                >
                  Ganti Akun
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="input mt-1.5 w-full text-center text-xl font-black tracking-[0.4em]"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder="000000"
                required
              />
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-400">Berlaku 15 menit</span>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || busy}
                  className="font-semibold text-brand-green hover:underline disabled:text-slate-400 disabled:no-underline"
                >
                  {cooldown > 0 ? `Kirim Ulang (${cooldown}d)` : "Kirim Ulang Kode"}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Password Baru
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-xs text-brand-green hover:underline"
                >
                  {showPassword ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
              <input
                type={showPassword ? "text" : "password"}
                className="input mt-1.5 w-full font-medium"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                minLength={8}
                required
                autoComplete="new-password"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                Konfirmasi Password Baru
              </label>
              <input
                type={showPassword ? "text" : "password"}
                className="input mt-1.5 w-full font-medium"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password baru"
                minLength={8}
                required
                autoComplete="new-password"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full py-3.5 text-base font-bold shadow-md shadow-brand-green/20 disabled:opacity-50"
            >
              {busy ? "Menyimpan Password..." : "Simpan Password Baru"}
            </button>
          </form>
        )}

        <div className="mt-8 rounded-2xl bg-slate-50 p-4 text-center">
          <p className="text-xs text-slate-500">
            Sudah ingat password Anda?{" "}
            <Link href="/login" className="font-bold text-brand-green hover:underline">
              Kembali ke Halaman Masuk
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
