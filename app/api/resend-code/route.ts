import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAndStoreOtp, sendVerificationEmail } from "@/lib/mail";
import { consumeRateLimit, getRequestIp, normalizeEmail } from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";

const schema = z.object({
  email: z.string().trim().email("Format email tidak valid")
});

export async function POST(request: Request) {
  try {
    const ip = await getRequestIp(request);
    const ipLimit = consumeRateLimit(`resend-ip:${ip}`, 8, 60_000);
    if (!ipLimit.allowed) {
      logSecurityEvent({ event: "RESEND_OTP_RATE_LIMIT", severity: "WARN", ip });
      return NextResponse.json(
        { error: `Terlalu banyak permintaan. Coba lagi dalam ${ipLimit.retryAfterSec} detik.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
    }

    const email = normalizeEmail(parsed.data.email);
    const emailLimit = consumeRateLimit(`resend-email:${email}`, 1, 60_000);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: `Silakan tunggu ${emailLimit.retryAfterSec} detik sebelum meminta kode baru.` },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: "Akun dengan email ini tidak ditemukan." }, { status: 404 });
    }

    if (user.emailVerified) {
      return NextResponse.json(
        {
          message: "Email ini sudah terverifikasi sebelumnya. Anda dapat langsung masuk.",
          alreadyVerified: true
        },
        { status: 200 }
      );
    }

    const code = await createAndStoreOtp(email);
    const mailResult = await sendVerificationEmail(email, user.name, code);

    return NextResponse.json(
      {
        success: true,
        message: `Kode verifikasi baru telah dikirim ke ${email}.`,
        simulatedCode:
          process.env.NODE_ENV !== "production" && mailResult.simulated ? code : undefined
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[RESEND CODE API ERROR]:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan sistem saat mengirim ulang kode." },
      { status: 500 }
    );
  }
}
