"use client";

import { useState } from "react";
import Link from "next/link";

export interface CitationItem {
  sourceId: string;
  sourceTitle: string;
  sourceUrl: string | null;
  sourceType: string;
}

export interface ChatMessageItem {
  id: string;
  senderType: "USER" | "AI" | "ADMIN" | "SYSTEM";
  content: string;
  citations?: CitationItem[];
  isUnanswered?: boolean;
  suggestHandover?: boolean;
  feedback?: "POSITIVE" | "NEGATIVE" | null;
  createdAt: string;
}

function renderInlineFormatting(text: string) {
  // Split **bold** safely without dangerouslySetInnerHTML
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function SafeRichText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
              <span>{renderInlineFormatting(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

export function ChatMessageBubble({
  message,
  language,
  onFeedback,
  onRequestHandover
}: {
  message: ChatMessageItem;
  language: "id" | "en";
  onFeedback: (messageId: string, rating: "POSITIVE" | "NEGATIVE") => void;
  onRequestHandover: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.senderType === "USER";
  const isAdmin = message.senderType === "ADMIN";
  const isSystem = message.senderType === "SYSTEM";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  const timeStr = new Date(message.createdAt).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit"
  });

  if (isSystem) {
    return (
      <div className="my-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 shadow-2xs">
        <SafeRichText text={message.content} />
        <p className="mt-1 text-[10px] text-amber-600/80 text-right">{timeStr}</p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
      {!isUser && (
        <span className="mb-1 ml-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {isAdmin ? "Admin Yayasan" : "Asisten AI"}
        </span>
      )}

      <div
        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
          isUser
            ? "rounded-br-sm bg-brand-green text-white"
            : isAdmin
            ? "rounded-bl-sm border-2 border-emerald-300 bg-emerald-50 text-slate-800"
            : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
        }`}
      >
        <SafeRichText text={message.content} />

        {/* Sumber Referensi Jawaban */}
        {!isUser && message.citations && message.citations.length > 0 && (
          <div className="mt-2.5 border-t border-slate-100 pt-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              {language === "en" ? "Sources:" : "Sumber Referensi:"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {message.citations.slice(0, 3).map((cit) =>
                cit.sourceUrl && cit.sourceUrl.startsWith("/") ? (
                  <Link
                    key={cit.sourceId}
                    href={cit.sourceUrl}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-mint px-2 py-0.5 text-[10px] font-semibold text-brand-green hover:bg-emerald-100 transition"
                  >
                    <span>↗</span>
                    <span className="max-w-[170px] truncate">{cit.sourceTitle}</span>
                  </Link>
                ) : (
                  <span
                    key={cit.sourceId}
                    className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                  >
                    {cit.sourceTitle}
                  </span>
                )
              )}
            </div>
          </div>
        )}

        {/* Tawaran Hubungi Admin jika jawaban belum memadai */}
        {!isUser && message.suggestHandover && (
          <button
            type="button"
            onClick={onRequestHandover}
            className="mt-2.5 w-full rounded-xl bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700 transition"
          >
            {language === "en" ? "Talk to Human Admin" : "Hubungi Admin Yayasan"}
          </button>
        )}
      </div>

      {/* Footer Timestamp + Copy + Feedback */}
      <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-slate-400">
        <span>{timeStr}</span>
        {!isUser && message.id !== "streaming-temp" && (
          <>
            <button
              type="button"
              onClick={handleCopy}
              className="hover:text-brand-green transition"
              title={language === "en" ? "Copy response" : "Salin jawaban"}
            >
              {copied ? (language === "en" ? "Copied ✓" : "Tersalin ✓") : language === "en" ? "Copy" : "Salin"}
            </button>
            {message.senderType === "AI" && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onFeedback(message.id, "POSITIVE")}
                  className={`rounded px-1 py-0.5 transition ${
                    message.feedback === "POSITIVE"
                      ? "bg-emerald-100 text-emerald-700 font-bold"
                      : "hover:text-emerald-600"
                  }`}
                  aria-label="Feedback positif"
                >
                  👍
                </button>
                <button
                  type="button"
                  onClick={() => onFeedback(message.id, "NEGATIVE")}
                  className={`rounded px-1 py-0.5 transition ${
                    message.feedback === "NEGATIVE"
                      ? "bg-rose-100 text-rose-700 font-bold"
                      : "hover:text-rose-600"
                  }`}
                  aria-label="Feedback negatif"
                >
                  👎
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
