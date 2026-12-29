import { NextResponse, after } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrCreateVisitorSession } from "@/lib/chatbot/security";
import { recordAnalyticsEvent } from "@/lib/chatbot/analytics";
import { executePythonSelfLearning } from "@/lib/chatbot/learning";

const schema = z.object({
  messageId: z.string().uuid(),
  rating: z.enum(["POSITIVE", "NEGATIVE"]),
  comment: z.string().trim().max(500).optional()
});

export async function POST(request: Request) {
  try {
    const [session, visitor] = await Promise.all([auth(), getOrCreateVisitorSession()]);
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Feedback tidak valid." }, { status: 400 });
    }

    const msg = await prisma.chatbotMessage.findUnique({
      where: { id: parsed.data.messageId },
      include: { conversation: true }
    });
    if (!msg) {
      return NextResponse.json({ error: "Pesan tidak ditemukan." }, { status: 404 });
    }

    const ownsBySession = msg.conversation.visitorSessionId === visitor.visitorSessionId;
    const ownsByUser = Boolean(session?.user?.id && msg.conversation.userId === session.user.id);
    if (!ownsBySession && !ownsByUser) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    await prisma.chatbotFeedback.upsert({
      where: { messageId: msg.id },
      update: { rating: parsed.data.rating, comment: parsed.data.comment ?? null },
      create: {
        messageId: msg.id,
        conversationId: msg.conversationId,
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null
      }
    });

    await recordAnalyticsEvent({
      eventType: parsed.data.rating === "POSITIVE" ? "FEEDBACK_POSITIVE" : "FEEDBACK_NEGATIVE",
      conversationId: msg.conversationId,
      language: msg.conversation.language
    });

    const requestOrigin = new URL(request.url).origin;
    after(async () => {
      try {
        await executePythonSelfLearning({ requestOrigin });
      } catch (err) {
        console.warn("[PYTHON LEARN AFTER FEEDBACK WARN]:", err);
      }
    });

    return NextResponse.json({ success: true, rating: parsed.data.rating });
  } catch (error) {
    console.error("[CHATBOT FEEDBACK ERROR]:", error);
    return NextResponse.json({ error: "Gagal menyimpan feedback." }, { status: 500 });
  }
}
