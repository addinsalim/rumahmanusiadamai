import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { crawlAndIndexUrl, upsertAndIndexSource } from "@/lib/chatbot/crawler";

export const dynamic = "force-dynamic";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

export async function GET() {
  try {
    await requireAnyRole([...ALLOWED]);
    const sources = await prisma.chatbotKnowledgeSource.findMany({
      include: { creator: { select: { name: true } } },
      orderBy: { updatedAt: "desc" }
    });

    return NextResponse.json({
      sources: sources.map((s) => ({
        id: s.id,
        title: s.title,
        sourceType: s.sourceType,
        sourceUrl: s.sourceUrl,
        rawContent: s.rawContent,
        isActive: s.isActive,
        indexStatus: s.indexStatus,
        lastError: s.lastError,
        chunkCount: s.chunkCount,
        lastIndexedAt: s.lastIndexedAt ? s.lastIndexedAt.toISOString() : null,
        updatedAt: s.updatedAt.toISOString(),
        creatorName: s.creator?.name || "Sistem"
      }))
    });
  } catch (error) {
    return errorResponse(error);
  }
}

const createKnowledgeSchema = z.object({
  mode: z.enum(["manual", "crawl_url"]).default("manual"),
  title: z.string().trim().max(240).optional(),
  sourceType: z
    .enum(["WEBSITE_PAGE", "ARTICLE", "FAQ", "PROGRAM_SERVICE", "DOCUMENT", "CUSTOM"])
    .default("FAQ"),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  rawContent: z.string().trim().max(100000).optional()
});

export async function POST(request: Request) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const body = await request.json();
    const parsed = createKnowledgeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data knowledge base tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    if (input.mode === "crawl_url") {
      if (!input.sourceUrl) {
        return NextResponse.json({ error: "URL halaman wajib diisi." }, { status: 400 });
      }
      const reqHost = request.headers.get("host")?.split(":")[0];
      const result = await crawlAndIndexUrl(
        input.sourceUrl,
        input.title || undefined,
        actor.id,
        reqHost ? [reqHost] : []
      );
      await prisma.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "CHATBOT_KNOWLEDGE_CRAWLED",
          entityType: "ChatbotKnowledgeSource",
          entityId: result.id,
          newValues: { sourceUrl: input.sourceUrl, chunkCount: result.chunkCount }
        }
      });
      return NextResponse.json(
        {
          message: `Halaman berhasil di-crawl dan di-index (${result.chunkCount} chunk).`,
          result
        },
        { status: 201 }
      );
    }

    if (!input.title || input.title.length < 3) {
      return NextResponse.json({ error: "Judul minimal 3 karakter." }, { status: 400 });
    }
    if (!input.rawContent || input.rawContent.length < 15) {
      return NextResponse.json({ error: "Isi konten minimal 15 karakter." }, { status: 400 });
    }

    const result = await upsertAndIndexSource({
      title: input.title,
      sourceType: input.sourceType,
      sourceUrl: input.sourceUrl || null,
      rawContent: input.rawContent,
      createdBy: actor.id,
      forceReindex: true
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: actor.id,
        action: "CHATBOT_KNOWLEDGE_SAVED",
        entityType: "ChatbotKnowledgeSource",
        entityId: result.id,
        newValues: { title: input.title, sourceType: input.sourceType, chunkCount: result.chunkCount }
      }
    });

    return NextResponse.json(
      {
        message: `Sumber pengetahuan berhasil disimpan & di-index (${result.chunkCount} chunk).`,
        result
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
