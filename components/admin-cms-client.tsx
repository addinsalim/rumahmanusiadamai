"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminModal } from "@/components/admin-modal";
import type { CmsSectionKey, CmsSectionMeta, ResolvedCmsSection } from "@/lib/cms";

export function AdminCmsClient({
  definitions,
  sections
}: {
  definitions: CmsSectionMeta[];
  sections: Record<CmsSectionKey, ResolvedCmsSection>;
}) {
  const router = useRouter();
  const [editingKey, setEditingKey] = useState<CmsSectionKey | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftPublished, setDraftPublished] = useState(true);
  const [draftFields, setDraftFields] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);
  const [syncingAi, setSyncingAi] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const activeDef = editingKey
    ? definitions.find((d) => d.sectionKey === editingKey)
    : undefined;

  function openEditModal(key: CmsSectionKey) {
    const current = sections[key];
    setEditingKey(key);
    setDraftTitle(current.title);
    setDraftPublished(current.isPublished);
    setDraftFields({ ...current.content });
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    if (!editingKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionKey: editingKey,
          title: draftTitle,
          isPublished: draftPublished,
          content: draftFields
        })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setEditingKey(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal menyimpan perubahan CMS.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDefault(key: CmsSectionKey) {
    if (!confirm("Kembalikan seluruh teks section ini ke bawaan awal?")) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionKey: key, resetToDefault: true })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setEditingKey(null);
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal mengembalikan ke default.", type: "error" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePublish(key: CmsSectionKey, currentVal: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionKey: key, isPublished: !currentVal })
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        router.refresh();
      } else {
        setMessage({ text: data.error || "Gagal mengubah status section.", type: "error" });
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
          text: "Data CMS terbaru (alamat, rekening, WhatsApp, profil) berhasil disinkronkan ke AI Chatbot!",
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
    <div className="space-y-6">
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

      {/* Info & Sinkron AI Chatbot */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-5">
        <div>
          <p className="text-sm font-bold text-slate-900">
            CMS Section Website Publik
          </p>
          <p className="text-xs text-slate-600">
            Ubah teks Hero, Tentang Kami, Legalitas, Visi &amp; Misi, Kantor/Rekening/WhatsApp, Banner Transparansi, &amp; Footer melalui Modal Form. Sinkronkan AI Chatbot jika mengubah profil, legalitas, visi misi, rekening, atau kontak.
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

      {/* Daftar Section CMS */}
      <div className="grid gap-4">
        {definitions.map((def) => {
          const sec = sections[def.sectionKey];
          const canHide =
            def.sectionKey === "about" ||
            def.sectionKey === "legalitas" ||
            def.sectionKey === "visi_misi" ||
            def.sectionKey === "transparency_banner";
          const previewKeys = def.fields.slice(0, 3);

          return (
            <section
              key={def.sectionKey}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                      {def.sectionKey}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        sec.isPublished
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {sec.isPublished ? "DITAMPILKAN" : "DISEMBUNYIKAN"}
                    </span>
                    {sec.updatedAt && (
                      <span className="text-[11px] text-slate-400">
                        Diperbarui: {new Date(sec.updatedAt).toLocaleString("id-ID")}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 text-lg font-extrabold text-slate-900">{sec.title}</h2>
                  <p className="text-xs text-slate-500">{def.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canHide && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleTogglePublish(def.sectionKey, sec.isPublished)}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      {sec.isPublished ? "Sembunyikan" : "Tampilkan"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEditModal(def.sectionKey)}
                    className="btn-primary text-xs py-2 px-4"
                  >
                    Edit Konten Section
                  </button>
                </div>
              </div>

              <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3 text-xs">
                {previewKeys.map((f) => (
                  <div key={f.key} className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{f.label}</p>
                    <p className="mt-1 line-clamp-2 font-medium text-slate-700">
                      {sec.content[f.key]}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* MODAL FORM: Edit CMS Section */}
      <AdminModal
        open={Boolean(editingKey && activeDef)}
        onClose={() => setEditingKey(null)}
        title={activeDef ? `Edit CMS: ${activeDef.title}` : "Edit Konten Section"}
        description={activeDef?.description}
      >
        {activeDef && (
          <form onSubmit={handleSaveModal} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 border border-slate-100">
              <div className="text-xs">
                <span className="font-bold text-slate-700">Kode Section: </span>
                <span className="font-mono text-brand-green">{activeDef.sectionKey}</span>
              </div>
              {(activeDef.sectionKey === "about" ||
                activeDef.sectionKey === "transparency_banner") && (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={draftPublished}
                    onChange={(e) => setDraftPublished(e.target.checked)}
                  />
                  Tampilkan section ini di Beranda
                </label>
              )}
            </div>

            {activeDef.fields.map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  {field.label}
                </label>
                {field.type === "textarea" ? (
                  <textarea
                    value={draftFields[field.key] ?? ""}
                    onChange={(e) =>
                      setDraftFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    rows={3}
                    className="input mt-1.5 w-full text-sm"
                    required
                  />
                ) : (
                  <input
                    type="text"
                    value={draftFields[field.key] ?? ""}
                    onChange={(e) =>
                      setDraftFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="input mt-1.5 w-full text-sm"
                    required
                  />
                )}
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleResetDefault(activeDef.sectionKey)}
                className="text-xs font-bold text-slate-500 hover:text-rose-600 hover:underline"
              >
                Kembalikan ke Bawaan Awal
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingKey(null)}
                  className="btn-secondary text-xs"
                >
                  Batal
                </button>
                <button type="submit" disabled={busy} className="btn-primary text-xs">
                  {busy ? "Menyimpan..." : "Simpan Perubahan CMS"}
                </button>
              </div>
            </div>
          </form>
        )}
      </AdminModal>
    </div>
  );
}
