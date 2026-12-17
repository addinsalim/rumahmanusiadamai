import { NextResponse } from "next/server";
import { z } from "zod";
import { BACKUP_WHATSAPP_NUMBER, OFFICIAL_WHATSAPP_NUMBER } from "@/lib/constants";
import { findUserByIdentifier } from "@/lib/auth-helpers";
import {
  createPasswordResetOtp,
  isSmtpConfigured,
  sendPasswordResetEmail
} from "@/lib/mail";
import { consumeRateLimit, getRequestIp } from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";

const schema = z.object({
  identifier: z
    .string()
    .trim()
    .min(4, "Masukkan email atau nomor telepon yang terdaftar.")
    .max(191)
});

export async function POST(request: Request) {
  try {
    const ip = await getRequestIp(request);
    const ipLimit = consumeRateLimit(`forgot-ip:${ip}`, 8, 60_000);
    if (!ipLimit.allowed) {
      logSecurityEvent({ event: "FORGOT_PASSWORD_RATE_LIMIT", severity: "WARN", ip });
      return NextResponse.json(
        { error: `Terlalu banyak permintaan. Coba lagi dalam ${ipLimit.retryAfterSec} detik.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Format input tidak valid." },
        { status: 400 }
      );
    }

    const { identifier } = parsed.data;
    const smtpConfigured = isSmtpConfigured();

    // Cari pengguna secara diam-diam tanpa membocorkan apakah akun ada
    const user = await findUserByIdentifier(identifier);

    if (user && user.isActive) {
      const otp = await createPasswordResetOtp(user.email);
      if (otp.rateLimited) {
        return NextResponse.json(
          {
            error: `Mohon tunggu ${otp.waitSeconds} detik sebelum meminta kode reset password lagi.`
          },
          { status: 429 }
        );
      }

      await sendPasswordResetEmail(user.email, user.name, otp.code);
    }

    if (!smtpConfigured) {
      return NextResponse.json({
        success: true,
        smtpConfigured: false,
        message:
          `Permintaan diterima, namun layanan pengiriman email otomatis (SMTP) belum diaktifkan di server. Untuk bantuan reset password cepat, silakan hubungi WhatsApp Admin Utama di ${OFFICIAL_WHATSAPP_NUMBER} (atau Cadangan: ${BACKUP_WHATSAPP_NUMBER}).`
      });
    }

    return NextResponse.json({
      success: true,
      smtpConfigured: true,
      message:
        "Jika akun dengan email atau nomor telepon tersebut terdaftar dan aktif, kode reset password 6 digit telah dikirim ke kotak masuk email Anda (berlaku 15 menit)."
    });
  } catch (error) {
    console.error("[FORGOT PASSWORD API ERROR]:", error);
    return NextResponse.json(
      { error: "Terjadi gangguan sistem saat memproses permintaan reset password." },
      { status: 500 }
    );
  }
}
