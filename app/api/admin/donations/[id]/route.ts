import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireFinanceApprover } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const patchSchema = z.object({
  amount: z.number().int().min(1000, "Nominal minimal Rp 1.000").max(100_000_000_000).optional(),
  donorDisplayName: z.string().trim().min(1).max(150).optional().nullable(),
  isAnonymous: z.boolean().optional(),
  status: z.enum(["PENDING_PAYMENT", "PAID", "CANCELLED"]).optional(),
  reason: z.string().trim().max(500).optional()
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
        { error: parsed.error.issues?.[0]?.message || "Data perubahan donasi tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.donation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Catatan donasi tidak ditemukan." }, { status: 404 });
    }

    const input = parsed.data;
    const nextStatus = input.status ?? existing.status;

    await prisma.$transaction(async (tx) => {
      await tx.donation.update({
        where: { id },
        data: {
          ...(input.amount !== undefined ? { amount: BigInt(input.amount) } : {}),
          ...(input.donorDisplayName !== undefined
            ? { donorDisplayName: input.donorDisplayName }
            : {}),
          ...(input.isAnonymous !== undefined ? { isAnonymous: input.isAnonymous } : {}),
          status: nextStatus,
          paidAt:
            nextStatus === "PAID"
              ? existing.paidAt ?? new Date()
              : nextStatus === "PENDING_PAYMENT" || nextStatus === "CANCELLED"
                ? null
                : existing.paidAt
        }
      });

      await tx.donationStatusHistory.create({
        data: {
          donationId: id,
          fromStatus: existing.status,
          toStatus: nextStatus,
          actorUserId: actor.id,
          reason:
            input.reason ||
            `Data/nominal donasi diperbarui oleh Admin (${existing.amount.toString()} -> ${
              input.amount !== undefined ? input.amount : existing.amount.toString()
            }).`
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "DONATION_UPDATED",
          entityType: "Donation",
          entityId: id,
          oldValues: {
            amount: existing.amount.toString(),
            status: existing.status,
            donorDisplayName: existing.donorDisplayName
          },
          newValues: {
            amount:
              input.amount !== undefined ? String(input.amount) : existing.amount.toString(),
            status: nextStatus,
            donorDisplayName:
              input.donorDisplayName !== undefined
                ? input.donorDisplayName
                : existing.donorDisplayName
          }
        }
      });
    });

    return NextResponse.json({ message: "Data donasi berhasil diperbarui." });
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

    const existing = await prisma.donation.findUnique({
      where: { id },
      include: { _count: { select: { refunds: true, paymentAttempts: true } } }
    });
    if (!existing) {
      return NextResponse.json({ error: "Catatan donasi tidak ditemukan." }, { status: 404 });
    }

    if (existing._count.refunds > 0 || existing._count.paymentAttempts > 0) {
      return NextResponse.json(
        { error: "Donasi yang memiliki riwayat pembayaran gateway/refund tidak dapat dihapus." },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.donationReceipt.deleteMany({ where: { donationId: id } });
      await tx.donationStatusHistory.deleteMany({ where: { donationId: id } });
      await tx.donation.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "DONATION_DELETED",
          entityType: "Donation",
          entityId: id,
          oldValues: {
            donationNumber: existing.donationNumber,
            amount: existing.amount.toString(),
            status: existing.status
          }
        }
      });
    });

    return NextResponse.json({ message: "Catatan donasi berhasil dihapus." });
  } catch (error) {
    return errorResponse(error);
  }
}
