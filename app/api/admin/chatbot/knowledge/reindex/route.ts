import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { indexKnowledgeSource, syncWebsiteKnowledge } from "@/lib/chatbot/crawler";

export const maxDuration = 60;

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

const schema = z.object({
  sourceId: z.string().uuid().optional(),
  force: z.boolean().optional()
});

export async function POST(request: Request) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const body = await request.json().catch(() => ({}));
    const parsed = schema.safeParse(body);

    if (parsed.success && parsed.data.sourceId) {
      const res = await indexKnowledgeSource(parsed.data.sourceId);
      await prisma.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "CHATBOT_KNOWLEDGE_REINDEXED",
          entityType: "ChatbotKnowledgeSource",
          entityId: parsed.data.sourceId,
          newValues: { chunkCount: res.chunkCount }
        }
      });
      return NextResponse.json({
        message: `Indexing ulang selesai (${res.chunkCount} chunk).`
      });
    }

    const syncRes = await syncWebsiteKnowledge(actor.id, parsed.success ? Boolean(parsed.data.force) : false);
    await prisma.auditLog.create({
      data: {
        actorUserId: actor.id,
        action: "CHATBOT_FULL_WEBSITE_REINDEX",
        entityType: "ChatbotKnowledgeSource",
        entityId: "all",
        newValues: syncRes
      }
    });

    return NextResponse.json({
      message: `Sinkronisasi & indexing ulang seluruh konten website selesai (${syncRes.totalSources} sumber, ${syncRes.indexedChunks} chunk).`,
      ...syncRes
    });
  } catch (error) {
    return errorResponse(error);
  }
}
