import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { isValidOrgPhotoUrl } from "@/lib/organization";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

const patchSchema = z.object({
  groupType: z.enum(["PENDIRI", "PEMBINA", "PENGAWAS", "PENGURUS_HARIAN"]).optional(),
  roleTitle: z.string().trim().min(2, "Jabatan minimal 2 karakter").max(120).optional(),
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(200).optional(),
  subtitle: z.string().trim().max(200).optional().nullable(),
  photoUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => isValidOrgPhotoUrl(v), {
      message: "Format foto tidak valid atau ukuran gambar melebihi batas (maks ~1.5MB)."
    }),
  isHighlighted: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data perubahan pengurus tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.organizationMember.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Anggota struktur tidak ditemukan." }, { status: 404 });
    }

    const input = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.organizationMember.update({
        where: { id },
        data: {
          ...(input.groupType !== undefined ? { groupType: input.groupType } : {}),
          ...(input.roleTitle !== undefined ? { roleTitle: input.roleTitle } : {}),
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.subtitle !== undefined ? { subtitle: input.subtitle || null } : {}),
          ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl || null } : {}),
          ...(input.isHighlighted !== undefined ? { isHighlighted: input.isHighlighted } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {})
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "ORG_MEMBER_UPDATED",
          entityType: "OrganizationMember",
          entityId: id,
          oldValues: {
            fullName: existing.fullName,
            roleTitle: existing.roleTitle,
            groupType: existing.groupType
          },
          newValues: {
            fullName: next.fullName,
            roleTitle: next.roleTitle,
            groupType: next.groupType
          }
        }
      });

      return next;
    });

    revalidatePath("/");

    return NextResponse.json({
      message: "Data pengurus / anggota struktur berhasil diperbarui.",
      member: updated
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const { id } = await context.params;

    const existing = await prisma.organizationMember.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Anggota struktur tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.organizationMember.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "ORG_MEMBER_DELETED",
          entityType: "OrganizationMember",
          entityId: id,
          oldValues: {
            fullName: existing.fullName,
            roleTitle: existing.roleTitle,
            groupType: existing.groupType
          }
        }
      });
    });

    revalidatePath("/");

    return NextResponse.json({ message: "Anggota struktur berhasil dihapus." });
  } catch (error) {
    return errorResponse(error);
  }
}
