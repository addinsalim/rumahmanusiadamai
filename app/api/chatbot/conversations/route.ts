import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getChatCookieOptions, getOrCreateVisitorSession } from "@/lib/chatbot/security";
import { recordAnalyticsEvent } from "@/lib/chatbot/analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [session, visitor] = await Promise.all([auth(), getOrCreateVisitorSession()]);

    const whereClause = session?.user?.id
      ? {
          isDeletedByUser: false,
          OR: [{ userId: session.user.id }, { visitorSessionId: visitor.visitorSessionId }]
        }
      : {
          isDeletedByUser: false,
          visitorSessionId: visitor.visitorSessionId
        };

    const conversations = await prisma.chatbotConversation.findMany({
      where: whereClause,
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { content: true, senderType: true, createdAt: true }
        }
      },
      orderBy: { lastMessageAt: "desc" },
      take: 30
    });

    const response = NextResponse.json({
      conversations: conversations.map((c) => ({
        id: c.id,
        title: c.title,
        language: c.language,
        status: c.status,
        lastMessageAt: c.lastMessageAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
        lastMessage: c.messages[0]?.content ?? ""
      }))
    });

    if (visitor.cookieValueToSet) {
      response.cookies.set(getChatCookieOptions(visitor.cookieValueToSet));
    }
    return response;
  } catch (error) {
    console.error("[CHATBOT CONVERSATIONS GET ERROR]:", error);
    return NextResponse.json({ error: "Gagal memuat riwayat percakapan." }, { status: 500 });
  }
}

const createSchema = z.object({
  title: z.string().trim().max(200).optional(),
  language: z.enum(["id", "en"]).optional()
});

export async function POST(request: Request) {
  try {
    const [session, visitor] = await Promise.all([auth(), getOrCreateVisitorSession()]);
    const body = await request.json().catch(() => ({}));
    const parsed = createSchema.safeParse(body);

    const language = parsed.success && parsed.data.language ? parsed.data.language : "id";
    const title =
      parsed.success && parsed.data.title
        ? parsed.data.title
        : language === "en"
        ? "New Conversation"
        : "Percakapan Baru";

    const created = await prisma.chatbotConversation.create({
      data: {
        userId: session?.user?.id ?? null,
        visitorSessionId: visitor.visitorSessionId,
        visitorName: session?.user?.name ?? null,
        visitorEmail: session?.user?.email ?? null,
        title,
        language
      }
    });

    await recordAnalyticsEvent({
      eventType: "CONVERSATION_STARTED",
      conversationId: created.id,
      language
    });

    const response = NextResponse.json({ conversation: created }, { status: 201 });
    if (visitor.cookieValueToSet) {
      response.cookies.set(getChatCookieOptions(visitor.cookieValueToSet));
    }
    return response;
  } catch (error) {
    console.error("[CHATBOT CONVERSATIONS POST ERROR]:", error);
    return NextResponse.json({ error: "Gagal membuat percakapan baru." }, { status: 500 });
  }
}
