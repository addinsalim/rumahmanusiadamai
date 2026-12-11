import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireFinanceApprover } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const createDonationSchema = z.object({
  campaignId: z.string().uuid("Pilih campaign yang valid"),
  amount: z.number().int().min(1000, "Nominal minimal Rp 1.000").max(100_000_000_000),
  donorDisplayName: z.string().trim().max(150).optional(),
  donorEmail: z.string().trim().email("Format email tidak valid").optional().or(z.literal("")),
  isAnonymous: z.boolean().default(false),
  status: z.enum(["PAID", "PENDING_PAYMENT"]).default("PAID"),
  note: z.string().trim().max(500).optional()
});

export async function POST(request: Request) {
  try {
    const actor = await requireFinanceApprover();
    const body = await request.json();
    const parsed = createDonationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data donasi tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const campaign = await prisma.campaign.findUnique({
      where: { id: input.campaignId },
      include: { policies: { where: { isActive: true }, take: 1, orderBy: { version: "desc" } } }
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign tidak ditemukan." }, { status: 404 });
    }

    // Hubungkan ke akun donatur bila email cocok, jika tidak pakai akun pencatat admin
    let targetUserId = actor.id;
    let resolvedName = input.donorDisplayName?.trim() || "";
    if (input.donorEmail) {
      const matchedUser = await prisma.user.findUnique({
        where: { email: input.donorEmail.toLowerCase() },
        select: { id: true, name: true }
      });
      if (matchedUser) {
        targetUserId = matchedUser.id;
        if (!resolvedName) resolvedName = matchedUser.name;
      }
    }
    if (!resolvedName) {
      resolvedName = input.isAnonymous ? "Hamba Allah" : "Donatur Langsung";
    }

    const donation = await prisma.$transaction(async (tx) => {
      let policyId = campaign.policies[0]?.id;
      if (!policyId) {
        const createdPolicy = await tx.campaignFundPolicy.create({
          data: {
            campaignId: campaign.id,
            version: 1,
            policyTitle: "Kebijakan Penyaluran Dana Program",
            policyDescription:
              "Seluruh dana terhimpun dialokasikan untuk pelaksanaan program sesuai pilar terkait.",
            isActive: true,
            effectiveAt: new Date(),
            createdBy: actor.id
          }
        });
        policyId = createdPolicy.id;
      }

      const created = await tx.donation.create({
        data: {
          donationNumber: `RMD-ADM-${Date.now()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
          userId: targetUserId,
          campaignId: campaign.id,
          fundPolicyId: policyId,
          amount: BigInt(input.amount),
          isAnonymous: input.isAnonymous,
          donorDisplayName: resolvedName,
          status: input.status,
          paidAt: input.status === "PAID" ? new Date() : null
        }
      });

      await tx.donationStatusHistory.create({
        data: {
          donationId: created.id,
          toStatus: input.status,
          actorUserId: actor.id,
          reason: input.note || "Dicatat secara manual oleh Admin melalui Panel Admin."
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "DONATION_RECORDED_MANUAL",
          entityType: "Donation",
          entityId: created.id,
          newValues: {
            donationNumber: created.donationNumber,
            campaignId: campaign.id,
            amount: created.amount.toString(),
            status: created.status,
            donorDisplayName: resolvedName
          }
        }
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Catatan donasi berhasil ditambahkan.",
        donation: {
          id: donation.id,
          donationNumber: donation.donationNumber,
          amount: donation.amount.toString(),
          status: donation.status
        }
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
