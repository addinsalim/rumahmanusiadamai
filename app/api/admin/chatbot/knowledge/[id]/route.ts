import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { indexKnowledgeSource } from "@/lib/chatbot/crawler";
import { sha256 } from "@/lib/chatbot/embeddings";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

const patchSchema = z.object({
  title: z.string().trim().min(3).max(240).optional(),
  sourceType: z
    .enum(["WEBSITE_PAGE", "ARTICLE", "FAQ", "PROGRAM_SERVICE", "DOCUMENT", "CUSTOM"])
    .optional(),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  rawContent: z.string().trim().min(15).max(100000).optional(),
  isActive: z.boolean().optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data pembaruan tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.chatbotKnowledgeSource.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Sumber pengetahuan tidak ditemukan." }, { status: 404 });
    }

    const nextTitle = parsed.data.title ?? existing.title;
    const nextContent = parsed.data.rawContent ?? existing.rawContent;
    const nextHash = sha256(`${nextTitle}::${nextContent}`);

    await prisma.chatbotKnowledgeSource.update({
      where: { id },
      data: {
        title: nextTitle,
        sourceType: parsed.data.sourceType ?? existing.sourceType,
        sourceUrl:
          parsed.data.sourceUrl !== undefined ? parsed.data.sourceUrl : existing.sourceUrl,
        rawContent: nextContent,
        contentHash: nextHash,
        isActive: parsed.data.isActive ?? existing.isActive
      }
    });

    const indexed = await indexKnowledgeSource(id);

    await prisma.auditLog.create({
      data: {
        actorUserId: actor.id,
        action: "CHATBOT_KNOWLEDGE_UPDATED",
        entityType: "ChatbotKnowledgeSource",
        entityId: id,
        newValues: { title: nextTitle, isActive: parsed.data.isActive ?? existing.isActive }
      }
    });

    return NextResponse.json({
      message: `Sumber pengetahuan diperbarui (${indexed.chunkCount} chunk aktif).`
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const { id } = await context.params;

    const existing = await prisma.chatbotKnowledgeSource.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Sumber pengetahuan tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.chatbotKnowledgeChunk.deleteMany({ where: { sourceId: id } });
      await tx.chatbotKnowledgeSource.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "CHATBOT_KNOWLEDGE_DELETED",
          entityType: "ChatbotKnowledgeSource",
          entityId: id,
          oldValues: { title: existing.title, sourceUrl: existing.sourceUrl }
        }
      });
    });

    return NextResponse.json({ message: "Sumber pengetahuan dan seluruh chunk-nya berhasil dihapus." });
  } catch (error) {
    return errorResponse(error);
  }
}
