import { NextResponse } from "next/server";
import { z } from "zod";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createAndStoreOtp, sendVerificationEmail } from "@/lib/mail";
import { isAdminRoles } from "@/lib/auth-helpers";
import { consumeRateLimit, getRequestIp, normalizeEmail } from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";

const schema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(150),
  email: z.string().trim().email("Format email tidak valid"),
  phone: z.string().trim().min(8, "Nomor ponsel minimal 8 digit").max(25),
  password: z.string().min(8, "Password minimal 8 karakter").max(72)
});

export async function POST(request: Request) {
  try {
    const ip = await getRequestIp(request);
    const ipLimit = consumeRateLimit(`register-ip:${ip}`, 10, 60_000);
    if (!ipLimit.allowed) {
      logSecurityEvent({ event: "REGISTER_RATE_LIMIT", severity: "WARN", ip });
      return NextResponse.json(
        { error: `Terlalu banyak permintaan pendaftaran. Coba lagi dalam ${ipLimit.retryAfterSec} detik.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      const errorMsg = parsed.error.issues?.[0]?.message || "Data formulir pendaftaran tidak valid.";
      return NextResponse.json({ error: errorMsg }, { status: 400 });
    }

    const name = parsed.data.name;
    const email = normalizeEmail(parsed.data.email);
    const cleanPhone = parsed.data.phone.replace(/[^0-9+]/g, "");
    if (cleanPhone.length < 8) {
      return NextResponse.json({ error: "Nomor ponsel minimal 8 digit angka." }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      include: { userRoles: { include: { role: true } } }
    });

    if (existingUser) {
      const roles = existingUser.userRoles.map((ur) => ur.role.code);
      if (existingUser.emailVerified || isAdminRoles(roles)) {
        return NextResponse.json(
          { error: "Email sudah terdaftar dan terverifikasi. Silakan langsung masuk." },
          { status: 409 }
        );
      }

      const passwordHash = await hash(parsed.data.password, 12);
      await prisma.user.update({
        where: { id: existingUser.id },
        data: { name, phone: cleanPhone, passwordHash }
      });

      const code = await createAndStoreOtp(email);
      const mailResult = await sendVerificationEmail(email, name, code);

      return NextResponse.json(
        {
          message: "Akun Anda sebelumnya belum diverifikasi. Kode verifikasi baru telah dikirim ke email Anda.",
          email,
          needVerification: true,
          simulatedCode:
            process.env.NODE_ENV !== "production" && mailResult.simulated ? code : undefined
        },
        { status: 200 }
      );
    }

    const phoneExists = await prisma.user.findFirst({
      where: { phone: cleanPhone, emailVerified: { not: null } }
    });
    if (phoneExists) {
      return NextResponse.json(
        { error: "Nomor ponsel sudah digunakan oleh akun donatur lain." },
        { status: 409 }
      );
    }

    const passwordHash = await hash(parsed.data.password, 12);
    const donorRole = await prisma.role.findUnique({ where: { code: "DONOR" } });
    if (!donorRole) {
      return NextResponse.json(
        { error: "Konfigurasi role DONOR belum tersedia di sistem." },
        { status: 500 }
      );
    }

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        phone: cleanPhone,
        passwordHash,
        emailVerified: null,
        userRoles: { create: { roleId: donorRole.id } }
      },
      select: { id: true, name: true, email: true, phone: true }
    });

    const code = await createAndStoreOtp(email);
    const mailResult = await sendVerificationEmail(email, name, code);
    logSecurityEvent({ event: "DONOR_REGISTERED", actorId: newUser.id, ip, identifier: email });

    return NextResponse.json(
      {
        success: true,
        message: "Pendaftaran berhasil! Kode verifikasi telah dikirim ke email Anda.",
        user: newUser,
        email,
        needVerification: true,
        simulatedCode:
          process.env.NODE_ENV !== "production" && mailResult.simulated ? code : undefined
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[REGISTER API ERROR]:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat mendaftarkan akun." },
      { status: 500 }
    );
  }
}
