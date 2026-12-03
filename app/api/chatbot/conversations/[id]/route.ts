import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrCreateVisitorSession } from "@/lib/chatbot/security";

export const dynamic = "force-dynamic";

async function findAuthorizedConversation(id: string) {
  const [session, visitor] = await Promise.all([auth(), getOrCreateVisitorSession()]);
  const conversation = await prisma.chatbotConversation.findUnique({
    where: { id },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        include: { feedback: true }
      }
    }
  });

  if (!conversation || conversation.isDeletedByUser) return null;

  const ownsBySession = conversation.visitorSessionId === visitor.visitorSessionId;
  const ownsByUser = Boolean(session?.user?.id && conversation.userId === session.user.id);

  if (!ownsBySession && !ownsByUser) return null;
  return conversation;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const conv = await findAuthorizedConversation(id);
    if (!conv) {
      return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({
      conversation: {
        id: conv.id,
        title: conv.title,
        language: conv.language,
        status: conv.status,
        lastMessageAt: conv.lastMessageAt.toISOString(),
        messages: conv.messages.map((m) => ({
          id: m.id,
          senderType: m.senderType,
          content: m.content,
          citations: m.citationsJson ?? [],
          isUnanswered: m.isUnanswered,
          feedback: m.feedback?.rating ?? null,
          createdAt: m.createdAt.toISOString()
        }))
      }
    });
  } catch (error) {
    console.error("[CHATBOT CONV DETAIL ERROR]:", error);
    return NextResponse.json({ error: "Gagal memuat detail percakapan." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const conv = await findAuthorizedConversation(id);
    if (!conv) {
      return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
    }

    await prisma.chatbotConversation.update({
      where: { id: conv.id },
      data: { isDeletedByUser: true }
    });

    return NextResponse.json({ message: "Percakapan berhasil dihapus dari riwayat Anda." });
  } catch (error) {
    console.error("[CHATBOT CONV DELETE ERROR]:", error);
    return NextResponse.json({ error: "Gagal menghapus percakapan." }, { status: 500 });
  }
}
