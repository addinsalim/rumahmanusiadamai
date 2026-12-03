import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const patchSchema = z.object({
  status: z.enum(["DRAFT", "REVIEW", "PUBLISHED", "PAUSED", "COMPLETED", "ARCHIVED"])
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
      return NextResponse.json({ error: "Status campaign tidak valid." }, { status: 400 });
    }

    const existing = await prisma.campaign.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Campaign tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id },
        data: {
          status: parsed.data.status,
          publishedAt:
            parsed.data.status === "PUBLISHED" && !existing.publishedAt
              ? new Date()
              : existing.publishedAt
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "CAMPAIGN_STATUS_UPDATED",
          entityType: "Campaign",
          entityId: id,
          oldValues: { status: existing.status },
          newValues: { status: parsed.data.status }
        }
      });
    });

    return NextResponse.json({ message: "Status campaign berhasil diperbarui." });
  } catch (error) {
    return errorResponse(error);
  }
}
