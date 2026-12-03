"use client";

import { useState, useEffect, useCallback } from "react";

interface ConvSummary {
  id: string;
  title: string;
  language: string;
  status: string;
  visitorName: string;
  visitorEmail: string | null;
  assignedAdminName: string | null;
  messageCount: number;
  lastMessage: string;
  lastMessageAt: string;
}

interface ConvDetail {
  id: string;
  title: string;
  language: string;
  status: string;
  visitorName: string;
  visitorEmail: string | null;
  visitorPhone: string | null;
  messages: {
    id: string;
    senderType: string;
    senderName: string | null;
    content: string;
    isUnanswered: boolean;
    feedback: string | null;
    createdAt: string;
  }[];
}

export function ChatbotConversationsTab({
  selectedConvId,
  onClearSelected
}: {
  selectedConvId?: string | null;
  onClearSelected?: () => void;
}) {
  const [conversations, setConversations] = useState<ConvSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [activeConv, setActiveConv] = useState<ConvDetail | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    const params = new URLSearchParams({
      status: statusFilter,
      page: String(page),
      limit: "15"
    });
    if (search.trim()) params.set("search", search.trim());
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    const res = await fetch(`/api/admin/chatbot/conversations?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setConversations(data.conversations || []);
      setTotal(data.total || 0);
    }
  }, [statusFilter, search, dateFrom, dateTo, page]);

  const loadDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/admin/chatbot/conversations/${id}`);
    if (res.ok) {
      const data = await res.json();
      setActiveConv(data.conversation);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedConvId) {
      loadDetail(selectedConvId);
      onClearSelected?.();
    }
  }, [selectedConvId, loadDetail, onClearSelected]);

  async function runAction(
    action: "reply" | "takeover" | "return_to_ai" | "resolve" | "close",
    content?: string
  ) {
    if (!activeConv) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/chatbot/conversations/${activeConv.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, content })
      });
      const data = await res.json();
      if (res.ok) {
        if (action === "reply") setReplyText("");
        setNotice(data.message || "Berhasil.");
        await Promise.all([loadDetail(activeConv.id), loadList()]);
      } else {
        setNotice(data.error || "Gagal memproses aksi.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="input w-48 text-xs font-bold"
        >
          <option value="ALL">Semua Status</option>
          <option value="WAITING_FOR_ADMIN">Menunggu Admin</option>
          <option value="ASSIGNED_TO_ADMIN">Ditangani Admin</option>
          <option value="AI_ACTIVE">AI Aktif</option>
          <option value="RESOLVED">Selesai (Resolved)</option>
          <option value="CLOSED">Ditutup (Closed)</option>
        </select>

        <input
          type="text"
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          placeholder="Cari kata kunci percakapan / nama..."
          className="input flex-1 min-w-[200px] text-xs"
        />

        <div className="flex items-center gap-2 text-xs">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setPage(1);
              setDateFrom(e.target.value);
            }}
            className="input w-auto py-2 text-xs"
          />
          <span className="text-slate-400">s/d</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setPage(1);
              setDateTo(e.target.value);
            }}
            className="input w-auto py-2 text-xs"
          />
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* List */}
        <div className="rounded-3xl border border-slate-200 bg-white p-4 space-y-2.5 max-h-[640px] overflow-y-auto">
          <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Daftar Chat ({total})
            </span>
            <button
              type="button"
              onClick={loadList}
              className="text-xs font-bold text-brand-green hover:underline"
            >
              Refresh
            </button>
          </div>

          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => loadDetail(c.id)}
              className={`w-full rounded-2xl border p-3.5 text-left transition ${
                activeConv?.id === c.id
                  ? "border-brand-green bg-emerald-50/50"
                  : "border-slate-100 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-slate-900">
                  {c.visitorName}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    c.status === "WAITING_FOR_ADMIN"
                      ? "bg-amber-100 text-amber-800"
                      : c.status === "ASSIGNED_TO_ADMIN"
                      ? "bg-blue-100 text-blue-800"
                      : c.status === "AI_ACTIVE"
                      ? "bg-emerald-50 text-brand-green"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {c.status}
                </span>
              </div>
              <p className="mt-1 truncate text-xs font-medium text-slate-700">{c.title}</p>
              <p className="mt-0.5 truncate text-[11px] text-slate-400">{c.lastMessage}</p>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                <span>{c.messageCount} pesan · {c.language.toUpperCase()}</span>
                <span>{new Date(c.lastMessageAt).toLocaleDateString("id-ID")}</span>
              </div>
            </button>
          ))}

          {conversations.length === 0 && (
            <p className="py-10 text-center text-xs text-slate-400">
              Tidak ada percakapan ditemukan.
            </p>
          )}

          {total > 15 && (
            <div className="flex justify-between pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="font-bold text-slate-600 disabled:opacity-40"
              >
                &larr; Prev
              </button>
              <span>Hal. {page}</span>
              <button
                type="button"
                disabled={page * 15 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="font-bold text-slate-600 disabled:opacity-40"
              >
                Next &rarr;
              </button>
            </div>
          )}
        </div>

        {/* Detail Thread & Admin Reply */}
        <div className="rounded-3xl border border-slate-200 bg-white flex flex-col min-h-[540px] max-h-[640px]">
          {!activeConv ? (
            <div className="flex-1 grid place-items-center p-10 text-center text-sm text-slate-400">
              Pilih percakapan di sebelah kiri untuk membaca isi pesan atau membalas pengguna.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                <div>
                  <h3 className="font-extrabold text-slate-900">{activeConv.visitorName}</h3>
                  <p className="text-xs text-slate-500">
                    {activeConv.visitorEmail || "Pengunjung Anonim"}{" "}
                    {activeConv.visitorPhone ? `• ${activeConv.visitorPhone}` : ""} • Status:{" "}
                    <strong>{activeConv.status}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {activeConv.status !== "ASSIGNED_TO_ADMIN" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction("takeover")}
                      className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 font-bold text-blue-700 hover:bg-blue-100"
                    >
                      Ambil Alih
                    </button>
                  )}
                  {activeConv.status !== "AI_ACTIVE" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction("return_to_ai")}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-bold text-brand-green hover:bg-emerald-100"
                    >
                      Kembalikan ke AI
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction("resolve")}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Tandai Selesai
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction("close")}
                    className="rounded-xl border border-rose-200 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Tutup
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40">
                {activeConv.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.senderType === "USER" ? "items-start" : "items-end"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                      {m.senderType === "USER"
                        ? activeConv.visitorName
                        : m.senderType === "ADMIN"
                        ? `Admin (${m.senderName || "Tim"})`
                        : m.senderType}
                      {m.isUnanswered ? " · [Belum terjawab]" : ""}
                    </span>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        m.senderType === "USER"
                          ? "bg-white border border-slate-200 text-slate-800"
                          : m.senderType === "ADMIN"
                          ? "bg-brand-green text-white"
                          : m.senderType === "SYSTEM"
                          ? "bg-amber-50 border border-amber-200 text-amber-900"
                          : "bg-emerald-50 border border-emerald-200 text-slate-800"
                      }`}
                    >
                      {m.content}
                    </div>
                    <span className="mt-1 text-[10px] text-slate-400">
                      {new Date(m.createdAt).toLocaleString("id-ID")}
                      {m.feedback ? ` · Feedback: ${m.feedback}` : ""}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 p-4 space-y-2">
                {notice && (
                  <p className="text-xs font-semibold text-brand-green">{notice}</p>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (replyText.trim()) runAction("reply", replyText.trim());
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Tulis balasan langsung sebagai Admin..."
                    className="input flex-1 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy || !replyText.trim()}
                    className="btn-primary shrink-0"
                  >
                    {busy ? "Mengirim..." : "Kirim Balasan Admin"}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
