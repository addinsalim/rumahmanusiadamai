import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireFinanceApprover, requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const createDisbursementSchema = z.object({
  allocationId: z.string().uuid().optional().or(z.literal("")),
  campaignId: z.string().uuid().optional().or(z.literal("")),
  amount: z.number().int().min(1000, "Nominal penyaluran minimal Rp 1.000").max(100_000_000_000),
  recipientDescription: z
    .string()
    .trim()
    .min(5, "Keterangan penerima manfaat minimal 5 karakter")
    .max(3000),
  disbursedAt: z.string().optional(),
  proofUrl: z.string().trim().max(500).optional().or(z.literal("")),
  status: z.enum(["COMPLETED", "PENDING"]).default("COMPLETED")
});

export async function GET() {
  try {
    await requireAnyRole(["FINANCE_ADMIN", "SUPER_ADMIN", "CAMPAIGN_ADMIN"]);
    const disbursements = await prisma.disbursement.findMany({
      include: {
        allocation: { include: { campaign: { include: { pillar: true } } } },
        recorder: { select: { name: true, email: true } }
      },
      orderBy: [{ disbursedAt: "desc" }, { createdAt: "desc" }]
    });

    return NextResponse.json({
      disbursements: disbursements.map((d) => ({
        id: d.id,
        allocationId: d.allocationId,
        allocationNumber: d.allocation.allocationNumber,
        campaignId: d.allocation.campaignId,
        campaignTitle: d.allocation.campaign.title,
        pillarName: d.allocation.campaign.pillar.name,
        amount: d.amount.toString(),
        status: d.status,
        disbursedAt: (d.disbursedAt ?? d.createdAt).toISOString(),
        recipientDescription: d.recipientDescription,
        proofUrl: d.proofUrl,
        recorderName: d.recorder.name
      }))
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireFinanceApprover();
    const body = await request.json();
    const parsed = createDisbursementSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data penyaluran tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (!input.allocationId && !input.campaignId) {
      return NextResponse.json(
        { error: "Pilih pengajuan alokasi yang disetujui atau pilih campaign program." },
        { status: 400 }
      );
    }

    const disbursedDate = input.disbursedAt ? new Date(input.disbursedAt) : new Date();
    if (Number.isNaN(disbursedDate.getTime())) {
      return NextResponse.json({ error: "Format tanggal penyaluran tidak valid." }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      let allocationId = input.allocationId || "";

      if (allocationId) {
        const allocation = await tx.allocation.findUnique({ where: { id: allocationId } });
        if (!allocation || allocation.status !== "APPROVED") {
          throw new Error("Pengajuan alokasi tidak ditemukan atau belum berstatus APPROVED.");
        }
      } else if (input.campaignId) {
        const campaign = await tx.campaign.findUnique({ where: { id: input.campaignId } });
        if (!campaign) {
          throw new Error("Campaign tidak ditemukan.");
        }
        // Buat catatan alokasi langsung dengan status APPROVED agar realisasi langsung terhubung rapi
        const autoAlloc = await tx.allocation.create({
          data: {
            allocationNumber: `ALK-DIR-${Date.now()}`,
            campaignId: campaign.id,
            amount: BigInt(input.amount),
            purpose: input.recipientDescription,
            status: "APPROVED",
            requestedBy: actor.id,
            approvedAt: new Date()
          }
        });
        allocationId = autoAlloc.id;
      }

      const disbursement = await tx.disbursement.create({
        data: {
          allocationId,
          amount: BigInt(input.amount),
          status: input.status,
          disbursedAt: input.status === "COMPLETED" ? disbursedDate : null,
          recipientDescription: input.recipientDescription,
          proofUrl: input.proofUrl || null,
          recordedBy: actor.id
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "DISBURSEMENT_RECORDED",
          entityType: "Disbursement",
          entityId: disbursement.id,
          newValues: {
            allocationId,
            amount: disbursement.amount.toString(),
            status: disbursement.status,
            recipientDescription: input.recipientDescription
          }
        }
      });

      return disbursement;
    });

    return NextResponse.json(
      {
        message: "Realisasi penyaluran dana berhasil dicatat.",
        disbursement: {
          id: created.id,
          amount: created.amount.toString(),
          status: created.status
        }
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes("alokasi")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return errorResponse(error);
  }
}
