"use client";

import { useState } from "react";
import { ChatbotOverviewTab } from "@/components/admin/chatbot/overview-tab";
import { ChatbotConversationsTab } from "@/components/admin/chatbot/conversations-tab";
import { ChatbotKnowledgeTab } from "@/components/admin/chatbot/knowledge-tab";
import { ChatbotSettingsTab } from "@/components/admin/chatbot/settings-tab";

type TabId = "overview" | "conversations" | "knowledge" | "settings";

export function ChatbotAdminClient({ waitingAdminCount }: { waitingAdminCount: number }) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [jumpConvId, setJumpConvId] = useState<string | null>(null);

  const tabs: { id: TabId; label: string; badge?: number }[] = [
    { id: "overview", label: "Overview & Analytics" },
    { id: "conversations", label: "Kelola Percakapan", badge: waitingAdminCount },
    { id: "knowledge", label: "Knowledge Base (RAG)" },
    { id: "settings", label: "Pengaturan Chatbot" }
  ];

  return (
    <div className="space-y-6">
      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === t.id
                ? "bg-brand-green text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <span>{t.label}</span>
            {typeof t.badge === "number" && t.badge > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                  activeTab === t.id
                    ? "bg-white text-brand-green"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <ChatbotOverviewTab
          onSelectConversation={(convId) => {
            setJumpConvId(convId);
            setActiveTab("conversations");
          }}
        />
      )}
      {activeTab === "conversations" && (
        <ChatbotConversationsTab
          selectedConvId={jumpConvId}
          onClearSelected={() => setJumpConvId(null)}
        />
      )}
      {activeTab === "knowledge" && <ChatbotKnowledgeTab />}
      {activeTab === "settings" && <ChatbotSettingsTab />}
    </div>
  );
}
