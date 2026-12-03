import { NextResponse } from "next/server";
import { z } from "zod";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const VALID_ROLES = [
  "DONOR",
  "CONTENT_ADMIN",
  "CAMPAIGN_ADMIN",
  "FINANCE_ADMIN",
  "SUPER_ADMIN"
] as const;

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  verifyEmail: z.boolean().optional(),
  roles: z.array(z.enum(VALID_ROLES)).min(1).optional(),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(72).optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAnyRole(["SUPER_ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data pembaruan tidak valid." },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id },
      include: { userRoles: { include: { role: true } } }
    });
    if (!target) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    const { isActive, verifyEmail, roles, newPassword } = parsed.data;

    if (target.id === actor.id) {
      if (isActive === false) {
        return NextResponse.json(
          { error: "Tidak dapat menonaktifkan akun Super Admin Anda sendiri." },
          { status: 400 }
        );
      }
      if (roles && !roles.includes("SUPER_ADMIN")) {
        return NextResponse.json(
          { error: "Tidak dapat mencabut role SUPER_ADMIN dari akun Anda sendiri." },
          { status: 400 }
        );
      }
    }

    const passwordHash = newPassword ? await hash(newPassword, 12) : undefined;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(typeof isActive === "boolean" ? { isActive } : {}),
          ...(verifyEmail ? { emailVerified: target.emailVerified ?? new Date() } : {}),
          ...(passwordHash ? { passwordHash } : {})
        }
      });

      if (roles) {
        const dbRoles = await tx.role.findMany({
          where: { code: { in: roles } }
        });
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({
          data: dbRoles.map((r) => ({
            userId: id,
            roleId: r.id,
            assignedBy: actor.id
          }))
        });
      }

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "ADMIN_USER_UPDATED",
          entityType: "User",
          entityId: id,
          oldValues: {
            isActive: target.isActive,
            roles: target.userRoles.map((ur) => ur.role.code)
          },
          newValues: {
            ...(typeof isActive === "boolean" ? { isActive } : {}),
            ...(verifyEmail ? { verifyEmail: true } : {}),
            ...(roles ? { roles } : {}),
            ...(passwordHash ? { passwordReset: true } : {})
          }
        }
      });
    });

    return NextResponse.json({ message: "Data akun pengguna berhasil diperbarui." });
  } catch (error) {
    return errorResponse(error);
  }
}
