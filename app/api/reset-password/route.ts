import { NextResponse } from "next/server";
import { z } from "zod";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { findUserByIdentifier } from "@/lib/auth-helpers";
import { clearPasswordResetOtps, verifyPasswordResetOtp } from "@/lib/mail";
import {
  clearFailures,
  consumeRateLimit,
  getFailureCount,
  getRequestIp,
  recordFailure
} from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";

const schema = z
  .object({
    identifier: z.string().trim().min(4, "Masukkan email atau nomor telepon.").max(191),
    code: z.string().trim().min(6, "Masukkan 6 digit kode OTP.").max(10),
    newPassword: z
      .string()
      .min(8, "Password baru minimal 8 karakter.")
      .max(72, "Password maksimal 72 karakter."),
    confirmPassword: z.string().min(8, "Konfirmasi password minimal 8 karakter.").max(72)
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi password baru tidak cocok.",
    path: ["confirmPassword"]
  });

export async function POST(request: Request) {
  try {
    const ip = await getRequestIp(request);
    const ipLimit = consumeRateLimit(`reset-ip:${ip}`, 12, 60_000);
    if (!ipLimit.allowed) {
      logSecurityEvent({ event: "RESET_PASSWORD_RATE_LIMIT", severity: "WARN", ip });
      return NextResponse.json(
        { error: `Terlalu banyak percobaan. Coba lagi dalam ${ipLimit.retryAfterSec} detik.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data reset password tidak valid." },
        { status: 400 }
      );
    }

    const { identifier, code, newPassword } = parsed.data;
    const user = await findUserByIdentifier(identifier);

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Kode verifikasi tidak valid atau akun tidak ditemukan." },
        { status: 400 }
      );
    }

    const failKey = `reset-otp-fail:${user.email}`;
    if (getFailureCount(failKey) >= 5) {
      await clearPasswordResetOtps(user.email);
      logSecurityEvent({ event: "RESET_OTP_BRUTEFORCE_LOCKED", severity: "WARN", ip, identifier: user.email });
      return NextResponse.json(
        { error: "Terlalu banyak percobaan kode salah. Kode dibatalkan, silakan minta kode baru." },
        { status: 429 }
      );
    }

    const check = await verifyPasswordResetOtp(user.email, code);
    if (!check.valid) {
      const fails = recordFailure(failKey, 15 * 60_000);
      if (fails >= 5) {
        await clearPasswordResetOtps(user.email);
      }
      logSecurityEvent({
        event: "RESET_OTP_FAILED",
        severity: "WARN",
        ip,
        identifier: user.email,
        detail: `${check.reason} (fail ${fails}/5)`
      });
      const msg =
        check.reason === "EXPIRED"
          ? "Kode reset password telah kedaluwarsa (berlaku 15 menit). Silakan minta kode baru."
          : fails >= 5
            ? "Terlalu banyak percobaan kode salah. Silakan minta kode reset password baru."
            : "Kode verifikasi salah atau tidak ditemukan.";
      return NextResponse.json({ error: msg }, { status: fails >= 5 ? 429 : 400 });
    }

    const passwordHash = await hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        emailVerified: user.emailVerified ?? new Date()
      }
    });

    await clearPasswordResetOtps(user.email);
    clearFailures(failKey);
    logSecurityEvent({ event: "PASSWORD_RESET_COMPLETED", actorId: user.id, ip, identifier: user.email });

    return NextResponse.json({
      success: true,
      email: user.email,
      message: "Password berhasil diperbarui. Silakan masuk menggunakan password baru Anda."
    });
  } catch (error) {
    console.error("[RESET PASSWORD API ERROR]:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan sistem saat memperbarui password." },
      { status: 500 }
    );
  }
}
