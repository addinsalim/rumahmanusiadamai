import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrCreateVisitorSession } from "@/lib/chatbot/security";
import { recordAnalyticsEvent } from "@/lib/chatbot/analytics";

const schema = z.object({
  conversationId: z.string().uuid(),
  reason: z.string().trim().max(500).optional()
});

export async function POST(request: Request) {
  try {
    const [session, visitor] = await Promise.all([auth(), getOrCreateVisitorSession()]);
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Permintaan handover tidak valid." }, { status: 400 });
    }

    const conv = await prisma.chatbotConversation.findUnique({
      where: { id: parsed.data.conversationId }
    });
    if (!conv || conv.isDeletedByUser) {
      return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
    }

    const ownsBySession = conv.visitorSessionId === visitor.visitorSessionId;
    const ownsByUser = Boolean(session?.user?.id && conv.userId === session.user.id);
    if (!ownsBySession && !ownsByUser) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const isEn = conv.language === "en";
    const confirmText = isEn
      ? "Your conversation has been switched to **Waiting for Admin**. Our team has been notified in the Admin Dashboard and will reply directly here."
      : "Percakapan Anda telah dialihkan ke status **Menunggu Admin**. Tim Admin Yayasan Rumah Manusia Damai menerima notifikasi di dasbor dan akan segera membalas langsung di sini.";

    await prisma.$transaction(async (tx) => {
      await tx.chatbotConversation.update({
        where: { id: conv.id },
        data: { status: "WAITING_FOR_ADMIN", lastMessageAt: new Date() }
      });

      await tx.chatbotMessage.create({
        data: {
          conversationId: conv.id,
          senderType: "SYSTEM",
          content: confirmText
        }
      });
    });

    await recordAnalyticsEvent({
      eventType: "HANDOVER_REQUESTED",
      conversationId: conv.id,
      language: conv.language,
      queryText: parsed.data.reason
    });

    return NextResponse.json({
      success: true,
      status: "WAITING_FOR_ADMIN",
      message: confirmText
    });
  } catch (error) {
    console.error("[CHATBOT HANDOVER ERROR]:", error);
    return NextResponse.json({ error: "Gagal mengalihkan ke admin." }, { status: 500 });
  }
}
