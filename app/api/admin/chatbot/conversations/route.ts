import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

export async function GET(request: Request) {
  try {
    await requireAnyRole([...ALLOWED]);
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const search = url.searchParams.get("search")?.trim();
    const dateFrom = url.searchParams.get("dateFrom");
    const dateTo = url.searchParams.get("dateTo");
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const limit = Math.min(50, Math.max(5, Number(url.searchParams.get("limit")) || 20));

    const where: any = {};
    if (status && status !== "ALL") {
      where.status = status;
    }
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { visitorName: { contains: search } },
        { visitorEmail: { contains: search } },
        { messages: { some: { content: { contains: search } } } }
      ];
    }

    const [total, conversations] = await Promise.all([
      prisma.chatbotConversation.count({ where }),
      prisma.chatbotConversation.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          assignedAdmin: { select: { id: true, name: true } },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { content: true, senderType: true, createdAt: true }
          },
          _count: { select: { messages: true } }
        },
        orderBy: { lastMessageAt: "desc" },
        skip: (page - 1) * limit,
        take: limit
      })
    ]);

    return NextResponse.json({
      total,
      page,
      limit,
      conversations: conversations.map((c) => ({
        id: c.id,
        title: c.title,
        language: c.language,
        status: c.status,
        visitorName: c.user?.name || c.visitorName || "Pengunjung Web",
        visitorEmail: c.user?.email || c.visitorEmail || null,
        assignedAdminName: c.assignedAdmin?.name || null,
        messageCount: c._count.messages,
        lastMessage: c.messages[0]?.content ?? "",
        lastSender: c.messages[0]?.senderType ?? null,
        lastMessageAt: c.lastMessageAt.toISOString(),
        createdAt: c.createdAt.toISOString()
      }))
    });
  } catch (error) {
    return errorResponse(error);
  }
}
