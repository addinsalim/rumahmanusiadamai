import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const patchSchema = z.object({
  pillarId: z.string().uuid("Pilih pilar program yang valid").optional(),
  title: z.string().trim().min(5, "Judul program minimal 5 karakter").max(200).optional(),
  shortDescription: z.string().trim().min(10, "Ringkasan minimal 10 karakter").max(500).optional(),
  description: z.string().trim().min(20, "Deskripsi lengkap minimal 20 karakter").optional(),
  targetAmount: z.number().int().min(100000, "Target minimal Rp 100.000").optional(),
  status: z.enum(["DRAFT", "REVIEW", "PUBLISHED", "PAUSED", "COMPLETED", "ARCHIVED"]).optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole(["CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data pembaruan campaign tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.campaign.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Campaign tidak ditemukan." }, { status: 404 });
    }

    const input = parsed.data;
    if (input.pillarId) {
      const pillar = await prisma.pillar.findUnique({ where: { id: input.pillarId } });
      if (!pillar) {
        return NextResponse.json({ error: "Pilar program tidak ditemukan." }, { status: 404 });
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id },
        data: {
          ...(input.pillarId !== undefined ? { pillarId: input.pillarId } : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.shortDescription !== undefined
            ? { shortDescription: input.shortDescription }
            : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.targetAmount !== undefined
            ? { targetAmount: BigInt(input.targetAmount) }
            : {}),
          ...(input.status !== undefined
            ? {
                status: input.status,
                publishedAt:
                  input.status === "PUBLISHED" && !existing.publishedAt
                    ? new Date()
                    : existing.publishedAt
              }
            : {})
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "CAMPAIGN_UPDATED",
          entityType: "Campaign",
          entityId: id,
          oldValues: {
            title: existing.title,
            targetAmount: existing.targetAmount.toString(),
            status: existing.status
          },
          newValues: {
            title: input.title ?? existing.title,
            targetAmount:
              input.targetAmount !== undefined
                ? String(input.targetAmount)
                : existing.targetAmount.toString(),
            status: input.status ?? existing.status
          }
        }
      });
    });

    return NextResponse.json({ message: "Campaign berhasil diperbarui." });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole(["SUPER_ADMIN", "CAMPAIGN_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.campaign.findUnique({
      where: { id },
      include: {
        _count: { select: { donations: true, allocations: true } }
      }
    });
    if (!existing) {
      return NextResponse.json({ error: "Campaign tidak ditemukan." }, { status: 404 });
    }

    if (existing._count.donations > 0 || existing._count.allocations > 0) {
      return NextResponse.json(
        {
          error:
            "Campaign sudah memiliki riwayat donasi/alokasi. Ubah status menjadi ARCHIVED atau COMPLETED alih-alih menghapusnya."
        },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.campaignUpdate.deleteMany({ where: { campaignId: id } });
      await tx.campaignFundPolicy.deleteMany({ where: { campaignId: id } });
      await tx.campaign.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "CAMPAIGN_DELETED",
          entityType: "Campaign",
          entityId: id,
          oldValues: { title: existing.title, slug: existing.slug }
        }
      });
    });

    return NextResponse.json({ message: "Campaign berhasil dihapus." });
  } catch (error) {
    return errorResponse(error);
  }
}
