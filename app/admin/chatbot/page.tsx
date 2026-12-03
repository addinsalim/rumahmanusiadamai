import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ChatbotAdminClient } from "@/components/admin/chatbot/chatbot-admin-client";

export const dynamic = "force-dynamic";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"];

export default async function AdminChatbotPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!session.user.roles?.some((r) => ALLOWED.includes(r))) redirect("/dashboard");

  const waitingAdminCount = await prisma.chatbotConversation.count({
    where: { status: "WAITING_FOR_ADMIN" }
  });

  return (
    <main className="container-page py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            AI Assistant · RAG & Live Handover
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            Dashboard Pengelolaan AI Chatbot
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau percakapan, balas handover admin secara langsung, kelola basis pengetahuan RAG, dan lihat analitik aktual.
          </p>
        </div>
        <Link href="/admin" className="btn-secondary">
          &larr; Kembali ke Panel Admin
        </Link>
      </div>

      <ChatbotAdminClient waitingAdminCount={waitingAdminCount} />
    </main>
  );
}
