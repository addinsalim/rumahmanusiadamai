import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const createCampaignSchema = z.object({
  pillarId: z.string().uuid("Pilih pilar program yang valid"),
  title: z.string().trim().min(5, "Judul program minimal 5 karakter").max(200),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(191)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-)")
    .optional(),
  shortDescription: z.string().trim().min(10, "Ringkasan minimal 10 karakter").max(500),
  description: z.string().trim().min(20, "Deskripsi lengkap minimal 20 karakter"),
  targetAmount: z.number().int().min(100000, "Target minimal Rp 100.000"),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  policyTitle: z.string().trim().min(5).max(200).default("Kebijakan Penyaluran Dana Program"),
  policyDescription: z
    .string()
    .trim()
    .min(10)
    .default(
      "Seluruh dana yang terhimpun dialokasikan untuk pelaksanaan program sesuai pilar terkait dan dilaporkan secara transparan."
    )
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function POST(request: Request) {
  try {
    const actor = await requireAnyRole(["CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"]);
    const body = await request.json();
    const parsed = createCampaignSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data campaign tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const pillar = await prisma.pillar.findUnique({ where: { id: input.pillarId } });
    if (!pillar) {
      return NextResponse.json({ error: "Pilar program tidak ditemukan." }, { status: 404 });
    }

    let finalSlug = input.slug || slugify(input.title);
    const slugExists = await prisma.campaign.findUnique({ where: { slug: finalSlug } });
    if (slugExists) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
    }

    const created = await prisma.$transaction(async (tx) => {
      const campaign = await tx.campaign.create({
        data: {
          pillarId: input.pillarId,
          title: input.title,
          slug: finalSlug,
          shortDescription: input.shortDescription,
          description: input.description,
          targetAmount: BigInt(input.targetAmount),
          status: input.status,
          publishedAt: input.status === "PUBLISHED" ? new Date() : null,
          createdBy: actor.id,
          policies: {
            create: {
              version: 1,
              policyTitle: input.policyTitle,
              policyDescription: input.policyDescription,
              isActive: true,
              effectiveAt: new Date(),
              createdBy: actor.id
            }
          }
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "CAMPAIGN_CREATED",
          entityType: "Campaign",
          entityId: campaign.id,
          newValues: {
            title: campaign.title,
            slug: campaign.slug,
            status: campaign.status
          }
        }
      });

      return campaign;
    });

    return NextResponse.json(
      {
        message: "Campaign donasi berhasil dibuat.",
        campaign: {
          id: created.id,
          title: created.title,
          slug: created.slug,
          status: created.status
        }
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
