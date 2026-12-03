import { NextResponse } from "next/server";
import { z } from "zod";
import { compare, hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const schema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(150),
  phone: z.string().trim().max(30).optional().nullable(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(72).optional().or(z.literal(""))
});

export async function PATCH(request: Request) {
  try {
    const sessionUser = await requireAnyRole([
      "CONTENT_ADMIN",
      "CAMPAIGN_ADMIN",
      "FINANCE_ADMIN",
      "SUPER_ADMIN"
    ]);
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data profil tidak valid." },
        { status: 400 }
      );
    }

    const { name, phone, currentPassword, newPassword } = parsed.data;
    const cleanPhone = phone ? phone.replace(/[^0-9+]/g, "") : null;

    const user = await prisma.user.findUnique({ where: { id: sessionUser.id } });
    if (!user) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });

    if (cleanPhone && cleanPhone.length >= 8) {
      const duplicatePhone = await prisma.user.findFirst({
        where: { phone: cleanPhone, id: { not: user.id } }
      });
      if (duplicatePhone) {
        return NextResponse.json(
          { error: "Nomor ponsel sudah digunakan oleh akun lain." },
          { status: 409 }
        );
      }
    }

    let passwordHashUpdate: string | undefined;
    if (newPassword && newPassword.length >= 8) {
      if (user.passwordHash) {
        if (!currentPassword) {
          return NextResponse.json(
            { error: "Masukkan password saat ini untuk mengganti password." },
            { status: 400 }
          );
        }
        const match = await compare(currentPassword, user.passwordHash);
        if (!match) {
          return NextResponse.json(
            { error: "Password saat ini tidak sesuai." },
            { status: 400 }
          );
        }
      }
      passwordHashUpdate = await hash(newPassword, 12);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name,
        phone: cleanPhone || null,
        ...(passwordHashUpdate ? { passwordHash: passwordHashUpdate } : {})
      },
      select: { id: true, name: true, email: true, phone: true }
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: user.id,
        action: "ADMIN_PROFILE_UPDATED",
        entityType: "User",
        entityId: user.id,
        newValues: {
          name,
          phone: cleanPhone || null,
          passwordChanged: Boolean(passwordHashUpdate)
        }
      }
    });

    return NextResponse.json({
      message: "Profil admin berhasil diperbarui.",
      user: updated
    });
  } catch (error) {
    return errorResponse(error);
  }
}
