import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const patchDocSchema = z.object({
  pillarId: z.string().uuid().optional(),
  title: z.string().trim().min(4).max(200).optional(),
  activityDate: z.string().trim().min(3).max(60).optional(),
  location: z.string().trim().min(3).max(180).optional(),
  summary: z.string().trim().min(10).max(3000).optional(),
  metric: z.string().trim().min(2).max(120).optional(),
  tag: z.string().trim().min(2).max(80).optional(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  isPublished: z.boolean().optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole([
      "CONTENT_ADMIN",
      "CAMPAIGN_ADMIN",
      "FINANCE_ADMIN",
      "SUPER_ADMIN"
    ]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchDocSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data perubahan dokumentasi tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.programDocumentation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Dokumentasi kegiatan tidak ditemukan." }, { status: 404 });
    }

    const input = parsed.data;
    await prisma.$transaction(async (tx) => {
      await tx.programDocumentation.update({
        where: { id },
        data: {
          ...(input.pillarId !== undefined ? { pillarId: input.pillarId } : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.activityDate !== undefined ? { activityDate: input.activityDate } : {}),
          ...(input.location !== undefined ? { location: input.location } : {}),
          ...(input.summary !== undefined ? { summary: input.summary } : {}),
          ...(input.metric !== undefined ? { metric: input.metric } : {}),
          ...(input.tag !== undefined ? { tag: input.tag } : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl || null } : {}),
          ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {})
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "PROGRAM_DOC_UPDATED",
          entityType: "ProgramDocumentation",
          entityId: id,
          oldValues: { title: existing.title, metric: existing.metric },
          newValues: {
            title: input.title ?? existing.title,
            metric: input.metric ?? existing.metric
          }
        }
      });
    });

    return NextResponse.json({ message: "Dokumentasi & capaian program berhasil diperbarui." });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole(["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "SUPER_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.programDocumentation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Dokumentasi kegiatan tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.programDocumentation.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "PROGRAM_DOC_DELETED",
          entityType: "ProgramDocumentation",
          entityId: id,
          oldValues: { title: existing.title, metric: existing.metric }
        }
      });
    });

    return NextResponse.json({ message: "Dokumentasi kegiatan berhasil dihapus." });
  } catch (error) {
    return errorResponse(error);
  }
}
