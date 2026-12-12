import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { isValidOrgPhotoUrl } from "@/lib/organization";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

const createSchema = z.object({
  groupType: z.enum(["PENDIRI", "PEMBINA", "PENGAWAS", "PENGURUS_HARIAN"]),
  roleTitle: z.string().trim().min(2, "Jabatan minimal 2 karakter").max(120),
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(200),
  subtitle: z.string().trim().max(200).optional().nullable(),
  photoUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => isValidOrgPhotoUrl(v), {
      message: "Format foto tidak valid atau ukuran gambar melebihi batas (maks ~1.5MB)."
    }),
  isHighlighted: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(10)
});

export async function GET() {
  try {
    await requireAnyRole([...ALLOWED]);
    const members = await prisma.organizationMember.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
    });
    return NextResponse.json({ members });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const body = await request.json();
    const parsed = createSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data anggota struktur tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const member = await prisma.$transaction(async (tx) => {
      const created = await tx.organizationMember.create({
        data: {
          groupType: input.groupType,
          roleTitle: input.roleTitle,
          fullName: input.fullName,
          subtitle: input.subtitle || null,
          photoUrl: input.photoUrl || null,
          isHighlighted: input.isHighlighted,
          isActive: input.isActive,
          sortOrder: input.sortOrder
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "ORG_MEMBER_CREATED",
          entityType: "OrganizationMember",
          entityId: created.id,
          newValues: {
            groupType: created.groupType,
            roleTitle: created.roleTitle,
            fullName: created.fullName
          }
        }
      });

      return created;
    });

    revalidatePath("/");

    return NextResponse.json(
      {
        message: "Anggota struktur organisasi berhasil ditambahkan.",
        member
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
