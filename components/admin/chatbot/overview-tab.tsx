"use client";

import { useState, useEffect, useCallback } from "react";

interface AnalyticsData {
  periodDays: number;
  totalConversations: number;
  todayConversations: number;
  weeklyConversations: number;
  totalMessages: number;
  uniqueUsers: number;
  aiResolvedCount: number;
  handoverNeededCount: number;
  waitingForAdminCount: number;
  aiResolutionRate: number;
  handoverRate: number;
  positiveFeedback: number;
  negativeFeedback: number;
  satisfactionRate: number | null;
  avgResponseTimeMs: number;
  dailyTrend: { date: string; count: number }[];
  topQuestions: { text: string; count: number }[];
  unansweredQuestions: {
    id: string;
    content: string;
    conversationId: string;
    createdAt: string;
  }[];
}

export function ChatbotOverviewTab({
  onSelectConversation
}: {
  onSelectConversation: (convId: string) => void;
}) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async (period: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/chatbot/analytics?days=${period}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(days);
  }, [days, loadAnalytics]);

  if (loading && !data) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Memuat statistik dan analitik chatbot...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Gagal memuat analitik chatbot.
      </div>
    );
  }

  const maxDaily = Math.max(1, ...data.dailyTrend.map((d) => d.count));

  return (
    <div className="space-y-6">
      {/* Filter Rentang Waktu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Ringkasan & Analitik Chatbot</h2>
          <p className="text-xs text-slate-500">
            Data aktual dari interaksi pengunjung dengan Asisten AI dan tim Admin.
          </p>
        </div>
        <div className="flex rounded-full border border-slate-200 bg-white p-1 text-xs font-bold">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded-full px-3.5 py-1.5 transition ${
                days === d
                  ? "bg-brand-green text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {d} Hari
            </button>
          ))}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-brand-green p-5 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Total Percakapan ({days}h)
          </p>
          <p className="mt-2 text-3xl font-black">{data.totalConversations}</p>
          <p className="mt-1 text-xs text-white/80">
            Hari ini: {data.todayConversations} · 7 hari: {data.weeklyConversations}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pesan & Pengguna Unik
          </p>
          <p className="mt-2 text-3xl font-black text-slate-900">{data.totalMessages}</p>
          <p className="mt-1 text-xs text-slate-500">
            Dari {data.uniqueUsers} sesi pengguna unik
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Penyelesaian AI vs Admin
          </p>
          <p className="mt-2 text-3xl font-black text-brand-green">{data.aiResolutionRate}%</p>
          <p className="mt-1 text-xs text-slate-500">
            AI: {data.aiResolvedCount} · Handover: {data.handoverNeededCount} ({data.waitingForAdminCount} antre)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Kepuasan & Kecepatan AI
          </p>
          <p className="mt-2 text-3xl font-black text-slate-900">
            {data.satisfactionRate !== null ? `${data.satisfactionRate}%` : "N/A"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            👍 {data.positiveFeedback} · 👎 {data.negativeFeedback} · Rata-rata {data.avgResponseTimeMs} ms
          </p>
        </div>
      </div>

      {/* Grafik Interaktif Tren Harian & Rasio */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-slate-900">Tren Percakapan Harian</h3>
          <p className="text-xs text-slate-500">Jumlah sesi percakapan baru per hari (14 hari terakhir).</p>

          <div className="mt-6 flex h-48 items-end gap-2 border-b border-slate-100 pb-2">
            {data.dailyTrend.map((bar) => {
              const heightPct = Math.max(6, Math.round((bar.count / maxDaily) * 100));
              return (
                <div
                  key={bar.date}
                  className="group relative flex flex-1 flex-col items-center justify-end h-full"
                >
                  <div className="pointer-events-none mb-1 hidden rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white group-hover:block whitespace-nowrap">
                    {bar.date}: {bar.count}
                  </div>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[32px] rounded-t-lg transition-all ${
                      bar.count > 0
                        ? "bg-brand-green group-hover:bg-brand-lime"
                        : "bg-slate-100"
                    }`}
                  />
                  <span className="mt-2 text-[9px] text-slate-400 rotate-0 truncate w-full text-center">
                    {bar.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-5">
          <h3 className="text-base font-bold text-slate-900">Rasio Penyelesaian & Feedback</h3>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Diselesaikan AI</span>
                <span className="text-brand-green">{data.aiResolutionRate}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-green"
                  style={{ width: `${data.aiResolutionRate}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Dialihkan ke Admin (Handover)</span>
                <span className="text-amber-600">{data.handoverRate}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-amber-500"
                  style={{ width: `${data.handoverRate}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Feedback Positif</span>
                <span className="text-emerald-700">
                  {data.satisfactionRate !== null ? `${data.satisfactionRate}%` : "Belum ada"}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-lime"
                  style={{ width: `${data.satisfactionRate ?? 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-600">
            Percakapan menunggu balasan admin saat ini:{" "}
            <strong className="text-amber-700">{data.waitingForAdminCount}</strong>
          </div>
        </div>
      </div>

      {/* Pertanyaan Sering Diajukan & Belum Terjawab */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-slate-900">Pertanyaan Paling Sering Diajukan</h3>
          <div className="mt-4 space-y-2.5">
            {data.topQuestions.map((q, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
              >
                <span className="text-slate-700 line-clamp-2">{q.text}</span>
                <span className="shrink-0 rounded-full bg-brand-mint px-2.5 py-0.5 font-bold text-brand-green">
                  {q.count}x
                </span>
              </div>
            ))}
            {data.topQuestions.length === 0 && (
              <p className="text-xs text-slate-400">Belum ada data pertanyaan pengguna.</p>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-slate-900">
            Pertanyaan yang Tidak Dapat Dijawab AI
          </h3>
          <p className="text-xs text-slate-500">
            Gunakan daftar ini untuk menambahkan FAQ atau artikel baru di Knowledge Base.
          </p>
          <div className="mt-4 space-y-2.5">
            {data.unansweredQuestions.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/50 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="text-slate-800 line-clamp-2">{u.content}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(u.createdAt).toLocaleString("id-ID")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectConversation(u.conversationId)}
                  className="shrink-0 font-bold text-brand-green hover:underline"
                >
                  Lihat Chat &rarr;
                </button>
              </div>
            ))}
            {data.unansweredQuestions.length === 0 && (
              <p className="text-xs text-slate-400">
                Bagus! Belum ada pertanyaan yang gagal dijawab dalam periode ini.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
