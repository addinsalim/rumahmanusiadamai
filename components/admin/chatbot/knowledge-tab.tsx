"use client";

import { useState, useEffect, useCallback } from "react";

interface KnowledgeSource {
  id: string;
  title: string;
  sourceType: string;
  sourceUrl: string | null;
  rawContent: string;
  isActive: boolean;
  indexStatus: string;
  lastError: string | null;
  chunkCount: number;
  lastIndexedAt: string | null;
  updatedAt: string;
  creatorName: string;
}

export function ChatbotKnowledgeTab() {
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [mode, setMode] = useState<"manual" | "crawl_url">("manual");
  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState("FAQ");
  const [sourceUrl, setSourceUrl] = useState("");
  const [rawContent, setRawContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const loadSources = useCallback(async () => {
    const res = await fetch("/api/admin/chatbot/knowledge");
    if (res.ok) {
      const data = await res.json();
      setSources(data.sources || []);
    }
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);

    try {
      if (editingId) {
        const res = await fetch(`/api/admin/chatbot/knowledge/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            sourceType,
            sourceUrl: sourceUrl || null,
            rawContent
          })
        });
        const data = await res.json();
        if (res.ok) {
          setFeedback({ text: data.message, type: "success" });
          resetForm();
          await loadSources();
        } else {
          setFeedback({ text: data.error || "Gagal memperbarui.", type: "error" });
        }
      } else {
        const res = await fetch("/api/admin/chatbot/knowledge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            title,
            sourceType,
            sourceUrl: sourceUrl || null,
            rawContent
          })
        });
        const data = await res.json();
        if (res.ok) {
          setFeedback({ text: data.message, type: "success" });
          resetForm();
          await loadSources();
        } else {
          setFeedback({ text: data.error || "Gagal menyimpan.", type: "error" });
        }
      }
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setSourceUrl("");
    setRawContent("");
    setSourceType("FAQ");
  }

  function startEdit(s: KnowledgeSource) {
    setEditingId(s.id);
    setMode("manual");
    setTitle(s.title);
    setSourceType(s.sourceType);
    setSourceUrl(s.sourceUrl || "");
    setRawContent(s.rawContent);
  }

  async function toggleActive(s: KnowledgeSource) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/chatbot/knowledge/${s.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !s.isActive })
      });
      if (res.ok) await loadSources();
    } finally {
      setBusy(false);
    }
  }

  async function deleteSource(id: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/chatbot/knowledge/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ text: data.message, type: "success" });
        if (editingId === id) resetForm();
        await loadSources();
      } else {
        setFeedback({ text: data.error || "Gagal menghapus.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function reindex(sourceId?: string) {
    setReindexing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/chatbot/knowledge/reindex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sourceId ? { sourceId } : {})
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ text: data.message, type: "success" });
        await loadSources();
      } else {
        setFeedback({ text: data.error || "Gagal re-index.", type: "error" });
      }
    } finally {
      setReindexing(false);
    }
  }

  return (
    <div className="space-y-6">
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

      {/* Sinkronisasi Otomatis Website */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-emerald-50/50 p-6">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Sinkronisasi Pengetahuan Website (RAG Indexer)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Menarik otomatis seluruh konten terbaru dari halaman beranda, 4 pilar program, campaign aktif, transparansi, pengurus, dan FAQ ke dalam Vector Knowledge Base.
          </p>
        </div>
        <button
          type="button"
          disabled={reindexing}
          onClick={() => reindex()}
          className="btn-primary shrink-0"
        >
          {reindexing ? "Meng-index..." : "↻ Sinkron & Index Ulang Website"}
        </button>
      </div>

      {/* Form Tambah / Edit Sumber Pengetahuan */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold text-slate-900">
            {editingId ? "Edit Sumber Pengetahuan" : "Tambah Sumber Pengetahuan Baru"}
          </h3>
          {!editingId && (
            <div className="flex rounded-full border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`rounded-full px-3 py-1 ${
                  mode === "manual" ? "bg-brand-green text-white" : "text-slate-600"
                }`}
              >
                Input Manual (FAQ/Artikel/Dokumen)
              </button>
              <button
                type="button"
                onClick={() => setMode("crawl_url")}
                className={`rounded-full px-3 py-1 ${
                  mode === "crawl_url" ? "bg-brand-green text-white" : "text-slate-600"
                }`}
              >
                Crawl URL Website
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Judul Sumber Pengetahuan
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  mode === "crawl_url"
                    ? "Opsional (otomatis diambil dari tag <title>)"
                    : "Contoh: FAQ Syarat & Ketentuan Wakaf Mushaf"
                }
                className="input mt-1.5 w-full"
                required={mode === "manual"}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Kategori Sumber
              </label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                className="input mt-1.5 w-full"
                disabled={mode === "crawl_url"}
              >
                <option value="FAQ">FAQ</option>
                <option value="ARTICLE">Artikel</option>
                <option value="PROGRAM_SERVICE">Layanan / Program</option>
                <option value="WEBSITE_PAGE">Halaman Website</option>
                <option value="DOCUMENT">Dokumen / Panduan</option>
                <option value="CUSTOM">Konten Tambahan</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              URL Sumber {mode === "crawl_url" ? "(Wajib — Domain Website Ini)" : "(Opsional)"}
            </label>
            <input
              type="text"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Contoh: /program/wakaf-al-quran atau /transparansi"
              className="input mt-1.5 w-full"
              required={mode === "crawl_url"}
            />
          </div>

          {mode === "manual" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Isi Pengetahuan (Akan dipecah menjadi chunk & vector embedding)
              </label>
              <textarea
                value={rawContent}
                onChange={(e) => setRawContent(e.target.value)}
                placeholder="Tulis informasi FAQ, isi artikel, atau ringkasan dokumen resmi yayasan di sini..."
                className="input mt-1.5 min-h-32 w-full"
                required
                minLength={15}
              />
            </div>
          )}

          <div className="flex items-center gap-3">
            <button type="submit" disabled={busy} className="btn-primary">
              {busy
                ? "Memproses..."
                : editingId
                ? "Simpan & Index Ulang"
                : mode === "crawl_url"
                ? "Crawl & Index Halaman"
                : "+ Simpan & Index Pengetahuan"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Batal Edit
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Daftar Sumber Pengetahuan */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <h3 className="text-lg font-extrabold text-slate-900">
          Daftar Sumber Pengetahuan ({sources.length})
        </h3>

        <div className="mt-4 space-y-3">
          {sources.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-brand-mint px-2 py-0.5 text-[10px] font-bold text-brand-green">
                    {s.sourceType}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      s.indexStatus === "INDEXED"
                        ? "bg-emerald-50 text-emerald-700"
                        : s.indexStatus === "FAILED"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {s.indexStatus} · {s.chunkCount} chunk
                  </span>
                  {!s.isActive && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      NONAKTIF
                    </span>
                  )}
                </div>
                <h4 className="mt-1.5 font-bold text-slate-900">{s.title}</h4>
                {s.sourceUrl && (
                  <p className="text-xs text-brand-green font-mono">{s.sourceUrl}</p>
                )}
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{s.rawContent}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Terakhir di-index:{" "}
                  {s.lastIndexedAt ? new Date(s.lastIndexedAt).toLocaleString("id-ID") : "-"} ·
                  Oleh: {s.creatorName}
                </p>
                {s.lastError && (
                  <p className="mt-1 text-xs font-semibold text-rose-600">{s.lastError}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={reindexing}
                  onClick={() => reindex(s.id)}
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Index Ulang
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(s)}
                  className="rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-bold text-blue-700"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(s)}
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700"
                >
                  {s.isActive ? "Nonaktifkan" : "Aktifkan"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSource(s.id)}
                  className="rounded-xl border border-rose-200 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-50"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
