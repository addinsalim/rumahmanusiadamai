"use client";

import { useState, useEffect } from "react";

export function ChatbotSettingsTab() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [secretsStatus, setSecretsStatus] = useState({
    geminiConfigured: false,
    openaiConfigured: false
  });

  const [form, setForm] = useState({
    botName: "Asisten RMD",
    avatarUrl: "",
    welcomeMessageId: "",
    welcomeMessageEn: "",
    defaultLanguage: "auto",
    widgetColor: "#118B44",
    widgetPosition: "bottom-right",
    aiProvider: "GEMINI",
    aiModel: "gemini-2.5-flash",
    temperature: 0.2,
    maxTokens: 800,
    rateLimitPerMinute: 20,
    dailyMessageLimit: 150,
    handoverEnabled: true,
    autoHandoverOnLowConfidence: true,
    crawlAllowedPaths: "/,/program,/campaign,/transparansi"
  });

  useEffect(() => {
    fetch("/api/admin/chatbot/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings) {
          setForm({
            ...data.settings,
            avatarUrl: data.settings.avatarUrl || ""
          });
          setSecretsStatus(data.secretsStatus || { geminiConfigured: false, openaiConfigured: false });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/chatbot/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          temperature: Number(form.temperature),
          maxTokens: Number(form.maxTokens),
          rateLimitPerMinute: Number(form.rateLimitPerMinute),
          dailyMessageLimit: Number(form.dailyMessageLimit)
        })
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ text: data.message, type: "success" });
      } else {
        setFeedback({ text: data.error || "Gagal menyimpan pengaturan.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Memuat pengaturan chatbot...
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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

      {/* Status API Key Server (Disembunyikan demi Keamanan) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <h3 className="text-base font-extrabold text-slate-900">Status Koneksi AI Provider (.env Server)</h3>
        <p className="mt-1 text-xs text-slate-500">
          API Key disimpan eksklusif di environment variables server dan tidak pernah diekspos ke browser.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <span
            className={`rounded-xl px-3.5 py-2 font-bold border ${
              secretsStatus.geminiConfigured
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            GEMINI_API_KEY: {secretsStatus.geminiConfigured ? "Terkonfigurasi ✓" : "Belum Diset (Pakai RAG Lokal)"}
          </span>
          <span
            className={`rounded-xl px-3.5 py-2 font-bold border ${
              secretsStatus.openaiConfigured
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-slate-50 text-slate-600 border-slate-200"
            }`}
          >
            OPENAI_API_KEY: {secretsStatus.openaiConfigured ? "Terkonfigurasi ✓" : "Belum Diset"}
          </span>
        </div>
      </div>

      {/* Identitas & Tampilan Widget */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="text-lg font-extrabold text-slate-900">Tampilan & Pesan Sambutan</h3>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Nama Chatbot
            </label>
            <input
              type="text"
              value={form.botName}
              onChange={(e) => setForm({ ...form, botName: e.target.value })}
              className="input mt-1.5 w-full"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Bahasa Default
            </label>
            <select
              value={form.defaultLanguage}
              onChange={(e) => setForm({ ...form, defaultLanguage: e.target.value })}
              className="input mt-1.5 w-full"
            >
              <option value="auto">Deteksi Otomatis (ID/EN)</option>
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Warna Utama Widget
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="color"
                value={form.widgetColor}
                onChange={(e) => setForm({ ...form, widgetColor: e.target.value })}
                className="h-11 w-14 rounded-xl border border-slate-200 cursor-pointer"
              />
              <input
                type="text"
                value={form.widgetColor}
                onChange={(e) => setForm({ ...form, widgetColor: e.target.value })}
                className="input flex-1 font-mono text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Posisi Widget
            </label>
            <select
              value={form.widgetPosition}
              onChange={(e) => setForm({ ...form, widgetPosition: e.target.value })}
              className="input mt-1.5 w-full"
            >
              <option value="bottom-right">Kanan Bawah</option>
              <option value="bottom-left">Kiri Bawah</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Avatar URL (Opsional)
          </label>
          <input
            type="text"
            value={form.avatarUrl}
            onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })}
            placeholder="/logo.png atau kosongkan untuk ikon chatbot default"
            className="input mt-1.5 w-full"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Pesan Sambutan (Indonesia)
            </label>
            <textarea
              value={form.welcomeMessageId}
              onChange={(e) => setForm({ ...form, welcomeMessageId: e.target.value })}
              className="input mt-1.5 min-h-28 w-full text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Welcome Message (English)
            </label>
            <textarea
              value={form.welcomeMessageEn}
              onChange={(e) => setForm({ ...form, welcomeMessageEn: e.target.value })}
              className="input mt-1.5 min-h-28 w-full text-xs"
              required
            />
          </div>
        </div>
      </section>

      {/* Parameter AI, Rate Limit & Handover */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="text-lg font-extrabold text-slate-900">Model AI, Batas Keamanan & Handover</h3>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              AI Provider
            </label>
            <select
              value={form.aiProvider}
              onChange={(e) =>
                setForm({
                  ...form,
                  aiProvider: e.target.value,
                  aiModel: e.target.value === "OPENAI" ? "gpt-4o-mini" : "gemini-2.5-flash"
                })
              }
              className="input mt-1.5 w-full"
            >
              <option value="GEMINI">Google Gemini</option>
              <option value="OPENAI">OpenAI</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Model AI
            </label>
            <input
              type="text"
              value={form.aiModel}
              onChange={(e) => setForm({ ...form, aiModel: e.target.value })}
              className="input mt-1.5 w-full font-mono text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Temperature (0.0 – 1.5)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="1.5"
              value={form.temperature}
              onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })}
              className="input mt-1.5 w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Maks Token Jawaban
            </label>
            <input
              type="number"
              min="100"
              max="4000"
              value={form.maxTokens}
              onChange={(e) => setForm({ ...form, maxTokens: Number(e.target.value) })}
              className="input mt-1.5 w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Rate Limit / Menit (Anti-Spam)
            </label>
            <input
              type="number"
              min="3"
              max="120"
              value={form.rateLimitPerMinute}
              onChange={(e) => setForm({ ...form, rateLimitPerMinute: Number(e.target.value) })}
              className="input mt-1.5 w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Batas Pesan Harian / Sesi
            </label>
            <input
              type="number"
              min="10"
              max="2000"
              value={form.dailyMessageLimit}
              onChange={(e) => setForm({ ...form, dailyMessageLimit: Number(e.target.value) })}
              className="input mt-1.5 w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-sm text-slate-700">
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={form.handoverEnabled}
              onChange={(e) => setForm({ ...form, handoverEnabled: e.target.checked })}
              className="h-4 w-4 accent-brand-green"
            />
            Aktifkan fitur pengalihan ke Admin (Human Handover)
          </label>

          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={form.autoHandoverOnLowConfidence}
              onChange={(e) =>
                setForm({ ...form, autoHandoverOnLowConfidence: e.target.checked })
              }
              className="h-4 w-4 accent-brand-green"
            />
            Tawarkan tombol Hubungi Admin ketika informasi tidak ditemukan
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Daftar Path Crawling Diizinkan
          </label>
          <input
            type="text"
            value={form.crawlAllowedPaths}
            onChange={(e) => setForm({ ...form, crawlAllowedPaths: e.target.value })}
            className="input mt-1.5 w-full font-mono text-xs"
          />
        </div>
      </section>

      <button type="submit" disabled={busy} className="btn-primary py-3 px-8">
        {busy ? "Menyimpan..." : "Simpan Pengaturan Chatbot"}
      </button>
    </form>
  );
}
