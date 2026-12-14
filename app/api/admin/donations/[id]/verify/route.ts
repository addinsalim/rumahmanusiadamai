import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireFinanceApprover } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const schema = z.object({
  status: z.enum(["PAID", "CANCELLED"]),
  reason: z.string().trim().max(500).optional()
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireFinanceApprover();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Status konfirmasi donasi tidak valid." }, { status: 400 });
    }

    const donation = await prisma.donation.findUnique({ where: { id } });
    if (!donation) {
      return NextResponse.json({ error: "Transaksi donasi tidak ditemukan." }, { status: 404 });
    }

    if (donation.status !== "PENDING_PAYMENT") {
      return NextResponse.json(
        { error: "Hanya donasi berstatus PENDING_PAYMENT yang dapat dikonfirmasi." },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      const updated = await tx.donation.updateMany({
        where: { id, status: "PENDING_PAYMENT" },
        data: {
          status: parsed.data.status,
          paidAt: parsed.data.status === "PAID" ? new Date() : null
        }
      });
      if (updated.count !== 1) {
        throw new Error("CONFLICT");
      }

      await tx.donationStatusHistory.create({
        data: {
          donationId: id,
          fromStatus: donation.status,
          toStatus: parsed.data.status,
          actorUserId: actor.id,
          reason:
            parsed.data.reason ||
            (parsed.data.status === "PAID"
              ? "Dikonfirmasi lunas oleh Admin Keuangan."
              : "Dibatalkan oleh Admin Keuangan.")
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: `DONATION_MARKED_${parsed.data.status}`,
          entityType: "Donation",
          entityId: id,
          oldValues: { status: donation.status },
          newValues: { status: parsed.data.status, reason: parsed.data.reason ?? null }
        }
      });
    });

    return NextResponse.json({
      message:
        parsed.data.status === "PAID"
          ? "Donasi berhasil dikonfirmasi LUNAS."
          : "Donasi berhasil dibatalkan."
    });
  } catch (error) {
    return errorResponse(error);
  }
}
