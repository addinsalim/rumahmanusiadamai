import { NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { recordAnalyticsEvent } from "@/lib/chatbot/analytics";
import { executePythonSelfLearning } from "@/lib/chatbot/learning";

export const dynamic = "force-dynamic";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAnyRole([...ALLOWED]);
    const { id } = await context.params;
    const conv = await prisma.chatbotConversation.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        assignedAdmin: { select: { id: true, name: true, email: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          include: {
            senderUser: { select: { name: true } },
            feedback: true
          }
        }
      }
    });

    if (!conv) {
      return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({
      conversation: {
        id: conv.id,
        title: conv.title,
        language: conv.language,
        status: conv.status,
        visitorName: conv.user?.name || conv.visitorName || "Pengunjung Web",
        visitorEmail: conv.user?.email || conv.visitorEmail || null,
        visitorPhone: conv.user?.phone || null,
        assignedAdmin: conv.assignedAdmin,
        createdAt: conv.createdAt.toISOString(),
        lastMessageAt: conv.lastMessageAt.toISOString(),
        messages: conv.messages.map((m) => ({
          id: m.id,
          senderType: m.senderType,
          senderName: m.senderUser?.name || null,
          content: m.content,
          citations: m.citationsJson ?? [],
          isUnanswered: m.isUnanswered,
          confidenceScore: m.confidenceScore,
          feedback: m.feedback?.rating ?? null,
          createdAt: m.createdAt.toISOString()
        }))
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}

const actionSchema = z.object({
  action: z.enum(["reply", "takeover", "return_to_ai", "resolve", "close"]),
  content: z.string().trim().max(2500).optional(),
  note: z.string().trim().max(500).optional()
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = actionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Permintaan aksi tidak valid." }, { status: 400 });
    }

    const conv = await prisma.chatbotConversation.findUnique({ where: { id } });
    if (!conv) {
      return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
    }

    const { action, content, note } = parsed.data;
    const isEn = conv.language === "en";

    if (action === "reply") {
      if (!content || content.length < 1) {
        return NextResponse.json({ error: "Isi balasan tidak boleh kosong." }, { status: 400 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.chatbotConversation.update({
          where: { id },
          data: {
            status: "ASSIGNED_TO_ADMIN",
            assignedAdminId: actor.id,
            lastMessageAt: new Date()
          }
        });

        await tx.chatbotMessage.create({
          data: {
            conversationId: id,
            senderType: "ADMIN",
            senderUserId: actor.id,
            content
          }
        });

        const activeAssign = await tx.chatbotAdminAssignment.findFirst({
          where: { conversationId: id, status: "ACTIVE" }
        });
        if (!activeAssign) {
          await tx.chatbotAdminAssignment.create({
            data: {
              conversationId: id,
              adminUserId: actor.id,
              assignedBy: actor.id,
              status: "ACTIVE",
              note: note ?? "Admin membalas langsung"
            }
          });
        }

        await tx.auditLog.create({
          data: {
            actorUserId: actor.id,
            action: "CHATBOT_ADMIN_REPLIED",
            entityType: "ChatbotConversation",
            entityId: id,
            newValues: { status: "ASSIGNED_TO_ADMIN" }
          }
        });
      });

      await recordAnalyticsEvent({
        eventType: "ADMIN_REPLIED",
        conversationId: id,
        language: conv.language
      });

      const requestOrigin = new URL(request.url).origin;
      after(async () => {
        try {
          await executePythonSelfLearning({ actorUserId: actor.id, requestOrigin });
        } catch (err) {
          console.warn("[PYTHON LEARN AFTER ADMIN REPLY WARN]:", err);
        }
      });

      return NextResponse.json({ message: "Balasan admin terkirim." });
    }

    if (action === "takeover") {
      await prisma.$transaction(async (tx) => {
        await tx.chatbotAdminAssignment.updateMany({
          where: { conversationId: id, status: "ACTIVE" },
          data: { status: "TRANSFERRED", endedAt: new Date() }
        });
        await tx.chatbotAdminAssignment.create({
          data: {
            conversationId: id,
            adminUserId: actor.id,
            assignedBy: actor.id,
            status: "ACTIVE",
            note: note ?? "Diambil alih oleh admin"
          }
        });
        await tx.chatbotConversation.update({
          where: { id },
          data: { status: "ASSIGNED_TO_ADMIN", assignedAdminId: actor.id }
        });
        await tx.chatbotMessage.create({
          data: {
            conversationId: id,
            senderType: "SYSTEM",
            content: isEn
              ? `Admin (${actor.name || "Team"}) has joined the conversation.`
              : `Admin (${actor.name || "Tim RMD"}) telah bergabung ke dalam percakapan.`
          }
        });
        await tx.auditLog.create({
          data: {
            actorUserId: actor.id,
            action: "CHATBOT_ADMIN_TAKEOVER",
            entityType: "ChatbotConversation",
            entityId: id
          }
        });
      });

      return NextResponse.json({ message: "Percakapan berhasil diambil alih." });
    }

    if (action === "return_to_ai") {
      await prisma.$transaction(async (tx) => {
        await tx.chatbotAdminAssignment.updateMany({
          where: { conversationId: id, status: "ACTIVE" },
          data: { status: "RETURNED_TO_AI", endedAt: new Date() }
        });
        await tx.chatbotConversation.update({
          where: { id },
          data: { status: "AI_ACTIVE", assignedAdminId: null }
        });
        await tx.chatbotMessage.create({
          data: {
            conversationId: id,
            senderType: "SYSTEM",
            content: isEn
              ? "Conversation has been returned to the AI Assistant."
              : "Percakapan telah dikembalikan kepada Asisten AI."
          }
        });
        await tx.auditLog.create({
          data: {
            actorUserId: actor.id,
            action: "CHATBOT_RETURNED_TO_AI",
            entityType: "ChatbotConversation",
            entityId: id
          }
        });
      });

      await recordAnalyticsEvent({
        eventType: "HANDOVER_RETURNED",
        conversationId: id,
        language: conv.language
      });

      return NextResponse.json({ message: "Percakapan dikembalikan ke AI." });
    }

    // resolve or close
    const nextStatus = action === "resolve" ? "RESOLVED" : "CLOSED";
    await prisma.$transaction(async (tx) => {
      await tx.chatbotAdminAssignment.updateMany({
        where: { conversationId: id, status: "ACTIVE" },
        data: { status: "CLOSED", endedAt: new Date() }
      });
      await tx.chatbotConversation.update({
        where: { id },
        data: { status: nextStatus }
      });
      await tx.chatbotMessage.create({
        data: {
          conversationId: id,
          senderType: "SYSTEM",
          content: isEn
            ? `This conversation was marked as ${nextStatus}.`
            : `Percakapan telah ditandai ${nextStatus === "RESOLVED" ? "Selesai (Resolved)" : "Ditutup (Closed)"}.`
        }
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: `CHATBOT_CONV_${nextStatus}`,
          entityType: "ChatbotConversation",
          entityId: id
        }
      });
    });

    return NextResponse.json({ message: `Status percakapan diubah ke ${nextStatus}.` });
  } catch (error) {
    return errorResponse(error);
  }
}
