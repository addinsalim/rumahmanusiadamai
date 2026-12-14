import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clearEmailVerificationOtps, verifyEmailOtp } from "@/lib/mail";
import {
  clearFailures,
  consumeRateLimit,
  getFailureCount,
  getRequestIp,
  normalizeEmail,
  recordFailure
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";

const schema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  code: z.string().trim().min(4, "Kode verifikasi tidak lengkap").max(10)
});

export async function POST(request: Request) {
  try {
    const ip = await getRequestIp(request);
    const ipLimit = consumeRateLimit(`verify-ip:${ip}`, 15, 60_000);
    if (!ipLimit.allowed) {
      logSecurityEvent({ event: "VERIFY_EMAIL_RATE_LIMIT", severity: "WARN", ip });
      return NextResponse.json(
        { error: `Terlalu banyak percobaan. Coba lagi dalam ${ipLimit.retryAfterSec} detik.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Email atau kode verifikasi tidak valid." }, { status: 400 });
    }

    const email = normalizeEmail(parsed.data.email);
    const code = parsed.data.code.trim();
    const failKey = `verify-otp-fail:${email}`;

    if (getFailureCount(failKey) >= 5) {
      await clearEmailVerificationOtps(email);
      logSecurityEvent({ event: "VERIFY_OTP_BRUTEFORCE_LOCKED", severity: "WARN", ip, identifier: email });
      return NextResponse.json(
        { error: "Terlalu banyak percobaan kode salah. Kode dibatalkan, silakan kirim ulang kode baru." },
        { status: 429 }
      );
    }

    const check = await verifyEmailOtp(email, code);
    if (!check.valid) {
      const fails = recordFailure(failKey, 15 * 60_000);
      if (fails >= 5) {
        await clearEmailVerificationOtps(email);
      }
      logSecurityEvent({
        event: "VERIFY_OTP_FAILED",
        severity: "WARN",
        ip,
        identifier: email,
        detail: `${check.reason} (fail ${fails}/5)`
      });

      const msg =
        check.reason === "EXPIRED"
          ? "Kode verifikasi telah kedaluwarsa (berlaku 15 menit). Silakan klik 'Kirim Ulang Kode'."
          : fails >= 5
            ? "Terlalu banyak percobaan kode salah. Silakan kirim ulang kode verifikasi baru."
            : "Kode verifikasi salah atau tidak ditemukan. Pastikan Anda memasukkan 6 digit yang sesuai.";
      return NextResponse.json({ error: msg }, { status: fails >= 5 ? 429 : 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: "Akun pengguna tidak ditemukan." }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date(), isActive: true }
    });

    await clearEmailVerificationOtps(email);
    clearFailures(failKey);
    logSecurityEvent({ event: "EMAIL_VERIFIED", actorId: user.id, ip, identifier: email });

    return NextResponse.json(
      {
        success: true,
        message: "Selamat! Alamat email Anda telah berhasil diverifikasi. Silakan masuk untuk melanjutkan."
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[VERIFY EMAIL API ERROR]:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan sistem saat memverifikasi kode." },
      { status: 500 }
    );
  }
}
