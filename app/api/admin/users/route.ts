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

const createAdminSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(150),
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  phone: z.string().trim().max(30).optional().nullable(),
  password: z.string().min(8, "Password minimal 8 karakter").max(72),
  roles: z.array(z.enum(VALID_ROLES)).min(1, "Pilih minimal satu role")
});

export async function GET() {
  try {
    await requireAnyRole(["SUPER_ADMIN"]);
    const users = await prisma.user.findMany({
      include: {
        userRoles: { include: { role: true } },
        _count: { select: { donations: true } }
      },
      orderBy: { createdAt: "desc" }
    });

    const data = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      image: u.image,
      isActive: u.isActive,
      emailVerified: u.emailVerified,
      createdAt: u.createdAt,
      roles: u.userRoles.map((ur) => ur.role.code),
      donationCount: u._count.donations
    }));

    return NextResponse.json({ users: data });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAnyRole(["SUPER_ADMIN"]);
    const body = await request.json();
    const parsed = createAdminSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data pengguna tidak valid." },
        { status: 400 }
      );
    }

    const { name, email, phone, password, roles } = parsed.data;
    const cleanPhone = phone ? phone.replace(/[^0-9+]/g, "") : null;

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return NextResponse.json({ error: "Email sudah terdaftar." }, { status: 409 });
    }

    if (cleanPhone && cleanPhone.length >= 8) {
      const existingPhone = await prisma.user.findFirst({ where: { phone: cleanPhone } });
      if (existingPhone) {
        return NextResponse.json({ error: "Nomor ponsel sudah digunakan." }, { status: 409 });
      }
    }

    const dbRoles = await prisma.role.findMany({
      where: { code: { in: roles } }
    });
    if (dbRoles.length === 0) {
      return NextResponse.json({ error: "Role tidak ditemukan di database." }, { status: 400 });
    }

    const passwordHash = await hash(password, 12);

    const created = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email,
          phone: cleanPhone || null,
          passwordHash,
          isActive: true,
          emailVerified: new Date(),
          userRoles: {
            create: dbRoles.map((r) => ({
              roleId: r.id,
              assignedBy: actor.id
            }))
          }
        },
        include: { userRoles: { include: { role: true } } }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "ADMIN_USER_CREATED",
          entityType: "User",
          entityId: newUser.id,
          newValues: {
            email: newUser.email,
            name: newUser.name,
            roles: dbRoles.map((r) => r.code)
          }
        }
      });

      return newUser;
    });

    return NextResponse.json(
      {
        message: "Akun admin/pengguna berhasil dibuat.",
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          phone: created.phone,
          isActive: created.isActive,
          emailVerified: created.emailVerified,
          roles: created.userRoles.map((ur) => ur.role.code)
        }
      },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
