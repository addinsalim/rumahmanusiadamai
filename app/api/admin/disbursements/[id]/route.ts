import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireFinanceApprover } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const patchSchema = z.object({
  amount: z.number().int().min(1000, "Nominal penyaluran minimal Rp 1.000").max(100_000_000_000).optional(),
  recipientDescription: z.string().trim().min(5).max(3000).optional(),
  disbursedAt: z.string().optional(),
  proofUrl: z.string().trim().max(500).optional().nullable(),
  status: z.enum(["PENDING", "COMPLETED", "FAILED"]).optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireFinanceApprover();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data perubahan penyaluran tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.disbursement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Catatan penyaluran tidak ditemukan." }, { status: 404 });
    }

    const input = parsed.data;
    const nextStatus = input.status ?? existing.status;

    await prisma.$transaction(async (tx) => {
      await tx.disbursement.update({
        where: { id },
        data: {
          ...(input.amount !== undefined ? { amount: BigInt(input.amount) } : {}),
          ...(input.recipientDescription !== undefined
            ? { recipientDescription: input.recipientDescription }
            : {}),
          ...(input.proofUrl !== undefined ? { proofUrl: input.proofUrl || null } : {}),
          status: nextStatus,
          disbursedAt: input.disbursedAt
            ? new Date(input.disbursedAt)
            : nextStatus === "COMPLETED"
              ? existing.disbursedAt ?? new Date()
              : existing.disbursedAt
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "DISBURSEMENT_UPDATED",
          entityType: "Disbursement",
          entityId: id,
          oldValues: {
            amount: existing.amount.toString(),
            status: existing.status
          },
          newValues: {
            amount:
              input.amount !== undefined ? String(input.amount) : existing.amount.toString(),
            status: nextStatus
          }
        }
      });
    });

    return NextResponse.json({ message: "Catatan penyaluran berhasil diperbarui." });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireFinanceApprover();
    const { id } = await context.params;

    const existing = await prisma.disbursement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Catatan penyaluran tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.disbursement.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "DISBURSEMENT_DELETED",
          entityType: "Disbursement",
          entityId: id,
          oldValues: {
            amount: existing.amount.toString(),
            recipientDescription: existing.recipientDescription
          }
        }
      });
    });

    return NextResponse.json({ message: "Catatan penyaluran berhasil dihapus." });
  } catch (error) {
    return errorResponse(error);
  }
}
