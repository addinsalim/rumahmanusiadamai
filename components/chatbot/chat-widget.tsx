"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import {
  ChatMessageBubble,
  type ChatMessageItem,
  type CitationItem
} from "@/components/chatbot/message-renderer";

interface BotConfig {
  botName: string;
  avatarUrl: string | null;
  welcomeMessageId: string;
  welcomeMessageEn: string;
  defaultLanguage: string;
  widgetColor: string;
  widgetPosition: string;
  handoverEnabled: boolean;
  aiOnline: boolean;
  adminVerifiedOnline: boolean;
}

interface ConversationSummary {
  id: string;
  title: string;
  language: string;
  status: string;
  lastMessageAt: string;
  lastMessage: string;
}

const SUGGESTED_ID = [
  "Apa saja 5 pilar program Yayasan Rumah Manusia Damai?",
  "Bagaimana cara berdonasi & nomor rekening resminya?",
  "Siapa saja susunan pengurus yayasan?",
  "Bagaimana cara daftar akun dan verifikasi email?"
];

const SUGGESTED_EN = [
  "What are the 5 main programs of Rumah Manusia Damai?",
  "How can I donate and what is the official bank account?",
  "Who are the foundation's board members?",
  "Where is the foundation's office located?"
];

export function ChatWidget() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");

  const [config, setConfig] = useState<BotConfig | null>(null);
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [language, setLanguage] = useState<"id" | "en">("id");

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [convStatus, setConvStatus] = useState<string>("AI_ACTIVE");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [historyList, setHistoryList] = useState<ConversationSummary[]>([]);

  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [streamingCitations, setStreamingCitations] = useState<CitationItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [handoverBusy, setHandoverBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isAdminRoute) return;
    fetch("/api/chatbot/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setConfig(data);
          if (data.defaultLanguage === "en") setLanguage("en");
        }
      })
      .catch(() => {});
  }, [isAdminRoute]);

  const loadHistoryList = useCallback(async () => {
    try {
      const res = await fetch("/api/chatbot/conversations");
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data.conversations || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadConversationDetail = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/chatbot/conversations/${id}`);
      if (res.ok) {
        const data = await res.json();
        setConversationId(data.conversation.id);
        setConvStatus(data.conversation.status);
        setMessages(data.conversation.messages || []);
        setShowHistory(false);
        setErrorMsg(null);
      }
    } catch {
      setErrorMsg(
        language === "en" ? "Failed to load conversation." : "Gagal memuat riwayat percakapan."
      );
    }
  }, [language]);

  useEffect(() => {
    if (open) {
      loadHistoryList();
    }
  }, [open, loadHistoryList]);

  // Polling ringan ketika status sedang menunggu/ditangani admin manusia
  useEffect(() => {
    if (!open || !conversationId) return;
    if (convStatus !== "WAITING_FOR_ADMIN" && convStatus !== "ASSIGNED_TO_ADMIN") return;

    const timer = setInterval(() => {
      if (!streaming) {
        loadConversationDetail(conversationId);
      }
    }, 4500);
    return () => clearInterval(timer);
  }, [open, conversationId, convStatus, streaming, loadConversationDetail]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText, open]);

  if (isAdminRoute) return null;

  const botName = config?.botName || "Asisten RMD";
  const accentColor = config?.widgetColor || "#118B44";
  const isLeft = config?.widgetPosition === "bottom-left";
  const welcomeText =
    language === "en"
      ? config?.welcomeMessageEn ||
        "Hello! Welcome to Rumah Manusia Damai Foundation. Ask anything about our programs or donations."
      : config?.welcomeMessageId ||
        "Halo! Selamat datang di Yayasan Rumah Manusia Damai. 👋 Ada yang bisa kami bantu?";

  function startNewChat() {
    if (streaming) abortRef.current?.abort();
    setConversationId(null);
    setConvStatus("AI_ACTIVE");
    setMessages([]);
    setStreamingText("");
    setStreamingCitations([]);
    setErrorMsg(null);
    setShowHistory(false);
  }

  async function deleteConversation(id: string) {
    try {
      const res = await fetch(`/api/chatbot/conversations/${id}`, { method: "DELETE" });
      if (res.ok) {
        setHistoryList((prev) => prev.filter((c) => c.id !== id));
        if (conversationId === id) {
          startNewChat();
        }
      }
    } catch {
      // ignore
    }
  }

  async function handleSend(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;

    setInput("");
    setErrorMsg(null);
    setStreaming(true);
    setStreamingText("");
    setStreamingCitations([]);

    const tempUserMsg: ChatMessageItem = {
      id: `user-${Date.now()}`,
      senderType: "USER",
      content: text,
      createdAt: new Date().toISOString()
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    const controller = new AbortController();
    abortRef.current = controller;

    let activeConvId = conversationId;
    let accumulated = "";
    let latestCitations: CitationItem[] = [];
    let finalMsgId = `ai-${Date.now()}`;
    let finalStatus = convStatus;
    let isUnanswered = false;
    let suggestHandover = false;
    let senderType: "AI" | "SYSTEM" = "AI";

    try {
      const res = await fetch("/api/chatbot/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConvId,
          message: text,
          language
        }),
        signal: controller.signal
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.error ||
            (language === "en" ? "Unable to reach assistant." : "Gagal menghubungi asisten.")
        );
      }

      if (!res.body) throw new Error("Stream tidak tersedia.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const rawEvent of events) {
          const lines = rawEvent.split("\n");
          let eventName = "message";
          let dataLine = "";
          for (const l of lines) {
            if (l.startsWith("event:")) eventName = l.slice(6).trim();
            if (l.startsWith("data:")) dataLine += l.slice(5).trim();
          }
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine);

          if (eventName === "meta") {
            if (payload.conversationId) {
              activeConvId = payload.conversationId;
              setConversationId(payload.conversationId);
            }
            if (payload.status) {
              finalStatus = payload.status;
              setConvStatus(payload.status);
              if (payload.status === "WAITING_FOR_ADMIN" || payload.status === "ASSIGNED_TO_ADMIN") {
                senderType = "SYSTEM";
              }
            }
            if (payload.language === "en" || payload.language === "id") {
              setLanguage(payload.language);
            }
            if (Array.isArray(payload.citations)) {
              latestCitations = payload.citations;
              setStreamingCitations(payload.citations);
            }
          } else if (eventName === "token") {
            accumulated += payload.text || "";
            setStreamingText(accumulated);
          } else if (eventName === "done") {
            if (payload.messageId) finalMsgId = payload.messageId;
            if (payload.status) {
              finalStatus = payload.status;
              setConvStatus(payload.status);
            }
            if (Array.isArray(payload.citations)) latestCitations = payload.citations;
            isUnanswered = Boolean(payload.isUnanswered);
            suggestHandover = Boolean(payload.suggestHandover);
          } else if (eventName === "error") {
            setErrorMsg(payload.message || "Terjadi kendala saat streaming.");
          }
        }
      }

      if (accumulated.trim()) {
        const completedMsg: ChatMessageItem = {
          id: finalMsgId,
          senderType,
          content: accumulated,
          citations: latestCitations,
          isUnanswered,
          suggestHandover,
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, completedMsg]);
      }
      setStreamingText("");
      loadHistoryList();
    } catch (err: any) {
      if (err?.name === "AbortError") {
        if (accumulated.trim()) {
          setMessages((prev) => [
            ...prev,
            {
              id: `aborted-${Date.now()}`,
              senderType: "AI",
              content: accumulated + "\n\n_(dihentikan oleh pengguna)_",
              citations: latestCitations,
              createdAt: new Date().toISOString()
            }
          ]);
        }
        setStreamingText("");
      } else {
        setErrorMsg(
          err?.message ||
            (language === "en"
              ? "Connection error occurred. Please try again."
              : "Koneksi terganggu. Silakan coba kirim pesan lagi.")
        );
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
      if (finalStatus !== convStatus) setConvStatus(finalStatus);
    }
  }

  async function handleFeedback(messageId: string, rating: "POSITIVE" | "NEGATIVE") {
    try {
      const res = await fetch("/api/chatbot/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, rating })
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, feedback: rating } : m))
        );
      }
    } catch {
      // ignore
    }
  }

  async function handleRequestHandover() {
    if (handoverBusy) return;

    if (!conversationId) {
      await handleSend(
        language === "en" ? "I would like to speak to an admin" : "Saya ingin berbicara dengan admin"
      );
      return;
    }

    setHandoverBusy(true);
    try {
      const res = await fetch("/api/chatbot/handover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId })
      });
      const data = await res.json();
      if (res.ok) {
        setConvStatus("WAITING_FOR_ADMIN");
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            senderType: "SYSTEM",
            content: data.message,
            createdAt: new Date().toISOString()
          }
        ]);
      } else {
        setErrorMsg(data.error || "Gagal mengalihkan ke admin.");
      }
    } catch {
      setErrorMsg("Gagal menghubungi server handover.");
    } finally {
      setHandoverBusy(false);
    }
  }

  const posClass = isLeft ? "left-4 sm:left-6" : "right-4 sm:right-6";

  return (
    <div className={`fixed bottom-4 sm:bottom-6 ${posClass} z-40 font-sans`}>
      {/* Floating Launcher Button */}
      {(!open || minimized) && (
        <div className="group relative flex items-center gap-3">
          <div className="pointer-events-none hidden rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-lg transition-all duration-200 group-hover:opacity-100 md:block opacity-95">
            <span>{language === "en" ? "Need any help?" : "Ada yang bisa kami bantu?"}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setMinimized(false);
            }}
            style={{ backgroundColor: accentColor }}
            aria-label="Buka Asisten Virtual Rumah Manusia Damai"
            className="relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
          >
            {/* Status dot online */}
            <span className="absolute right-0.5 top-0.5 flex h-3 w-3 sm:h-3.5 sm:w-3.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-lime opacity-75" />
              <span className="relative inline-flex h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full border-2 border-white bg-brand-lime" />
            </span>
            <svg className="h-6 w-6 sm:h-7 sm:w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
              />
            </svg>
          </button>
        </div>
      )}

      {/* Main Chat Window */}
      {open && !minimized && (
        <div className="flex h-[min(560px,80dvh)] sm:h-[min(610px,85vh)] w-[min(400px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl">
          {/* Header */}
          <div
            style={{ backgroundColor: accentColor }}
            className="flex items-center justify-between px-4 py-3.5 text-white shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 text-lg font-black">
                {config?.avatarUrl ? (
                  <img
                    src={config.avatarUrl}
                    alt={botName}
                    className="h-full w-full rounded-2xl object-cover"
                  />
                ) : (
                  "🤖"
                )}
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-brand-lime" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-extrabold">{botName}</h2>
                <p className="text-[11px] text-white/85 truncate">
                  {convStatus === "WAITING_FOR_ADMIN"
                    ? language === "en"
                      ? "Waiting for Admin..."
                      : "Menunggu Admin..."
                    : convStatus === "ASSIGNED_TO_ADMIN"
                    ? language === "en"
                      ? "Connected with Admin"
                      : "Terhubung dengan Admin"
                    : "AI Online 24/7"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLanguage((l) => (l === "id" ? "en" : "id"))}
                className="rounded-lg bg-white/15 px-2 py-1 text-[10px] font-bold uppercase hover:bg-white/25 transition"
                title="Ganti bahasa / Switch language"
              >
                {language.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="rounded-lg p-1.5 hover:bg-white/20 transition"
                title={language === "en" ? "Chat History" : "Riwayat Percakapan"}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={startNewChat}
                className="rounded-lg p-1.5 hover:bg-white/20 transition"
                title={language === "en" ? "New Chat" : "Percakapan Baru"}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                className="rounded-lg p-1.5 hover:bg-white/20 transition"
                title="Minimize"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 hover:bg-white/20 transition"
                title={language === "en" ? "Close" : "Tutup"}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* History Drawer View */}
          {showHistory ? (
            <div className="flex-1 overflow-y-auto bg-white p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {language === "en" ? "Conversation History" : "Riwayat Percakapan"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="text-xs font-bold text-brand-green hover:underline"
                >
                  {language === "en" ? "Back" : "Kembali"}
                </button>
              </div>

              {historyList.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  {language === "en"
                    ? "No saved conversations yet."
                    : "Belum ada riwayat percakapan."}
                </p>
              ) : (
                historyList.map((conv) => (
                  <div
                    key={conv.id}
                    className={`flex items-start justify-between gap-2 rounded-2xl border p-3 transition ${
                      conv.id === conversationId
                        ? "border-brand-green bg-emerald-50/40"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadConversationDetail(conv.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="truncate text-xs font-bold text-slate-900">{conv.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {conv.lastMessage || "..."}
                      </p>
                      <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
                        {conv.status}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteConversation(conv.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title={language === "en" ? "Delete conversation" : "Hapus percakapan"}
                    >
                      🗑
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            /* Chat Messages Area */
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {/* Welcome & Suggested Questions when empty */}
              {messages.length === 0 && !streaming && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[13px] leading-relaxed text-slate-700 shadow-2xs whitespace-pre-line">
                    {welcomeText}
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      {language === "en" ? "Suggested Questions:" : "Pertanyaan Populer:"}
                    </p>
                    {(language === "en" ? SUGGESTED_EN : SUGGESTED_ID).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleSend(q)}
                        className="block w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:border-brand-green hover:bg-brand-mint/40 transition shadow-2xs"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <ChatMessageBubble
                  key={m.id}
                  message={m}
                  language={language}
                  onFeedback={handleFeedback}
                  onRequestHandover={handleRequestHandover}
                />
              ))}

              {/* Real-time Streaming Response Bubble */}
              {streaming && (
                <div className="flex flex-col items-start">
                  <span className="mb-1 ml-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {language === "en" ? "AI is typing..." : "AI sedang mengetik..."}
                  </span>
                  {streamingText ? (
                    <ChatMessageBubble
                      message={{
                        id: "streaming-temp",
                        senderType: "AI",
                        content: streamingText,
                        citations: streamingCitations,
                        createdAt: new Date().toISOString()
                      }}
                      language={language}
                      onFeedback={() => {}}
                      onRequestHandover={() => {}}
                    />
                  ) : (
                    <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-brand-green" />
                      <span
                        className="h-2 w-2 animate-bounce rounded-full bg-brand-green"
                        style={{ animationDelay: "0.15s" }}
                      />
                      <span
                        className="h-2 w-2 animate-bounce rounded-full bg-brand-green"
                        style={{ animationDelay: "0.3s" }}
                      />
                    </div>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {errorMsg}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Footer Controls & Message Input */}
          {!showHistory && (
            <div className="border-t border-slate-200 bg-white p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                {config?.handoverEnabled !== false &&
                convStatus !== "WAITING_FOR_ADMIN" &&
                convStatus !== "ASSIGNED_TO_ADMIN" ? (
                  <button
                    type="button"
                    disabled={handoverBusy || streaming}
                    onClick={handleRequestHandover}
                    className="font-semibold text-slate-500 hover:text-brand-green transition"
                  >
                    👤 {language === "en" ? "Speak to Admin" : "Hubungi Admin"}
                  </button>
                ) : (
                  <span className="font-semibold text-amber-700">
                    {convStatus === "WAITING_FOR_ADMIN"
                      ? language === "en"
                        ? "⏳ Waiting for admin reply..."
                        : "⏳ Menunggu balasan admin..."
                      : convStatus === "ASSIGNED_TO_ADMIN"
                      ? language === "en"
                        ? "✓ Admin is handling this chat"
                        : "✓ Admin menangani chat ini"
                      : ""}
                  </span>
                )}

                {conversationId && (
                  <button
                    type="button"
                    onClick={() => deleteConversation(conversationId)}
                    className="text-slate-400 hover:text-rose-600 transition"
                  >
                    {language === "en" ? "Delete chat" : "Hapus chat"}
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={streaming}
                  placeholder={
                    language === "en"
                      ? "Type your question..."
                      : "Ketik pertanyaan Anda..."
                  }
                  className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-brand-green focus:bg-white transition"
                />

                {streaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="flex h-10 shrink-0 items-center justify-center rounded-2xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700 transition"
                  >
                    {language === "en" ? "Stop" : "Stop"}
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    style={{ backgroundColor: accentColor }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm disabled:opacity-40 hover:opacity-90 transition"
                    aria-label="Kirim pesan"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2.5}
                        d="M5 12h14M12 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
