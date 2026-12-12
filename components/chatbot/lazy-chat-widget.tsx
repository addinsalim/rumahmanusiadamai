"use client";

import dynamic from "next/dynamic";

const DynamicChatWidget = dynamic(
  () => import("@/components/chatbot/chat-widget").then((mod) => mod.ChatWidget),
  { ssr: false }
);

export function LazyChatWidget() {
  return <DynamicChatWidget />;
}
