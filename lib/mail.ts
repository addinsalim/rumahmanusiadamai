import crypto from "crypto";
import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/security";
import { OFFICIAL_EMAIL_BACKUP, OFFICIAL_EMAIL_PRIMARY } from "@/lib/constants";

const RESET_TOKEN_PREFIX = "reset:";
const VERIFY_TOKEN_PREFIX = "verify:";

function getOtpHmacSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET wajib dikonfigurasi di environment production.");
  }
  return secret || "rmd-local-dev-otp-hmac-secret";
}

/** Menggunakan CSPRNG crypto.randomInt agar kode OTP tidak dapat ditebak. */
export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashOtpToken(purpose: "verify" | "reset", cleanEmail: string, code: string): string {
  const digest = crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(`${purpose}:${cleanEmail}:${code.trim()}`)
    .digest("hex");
  return `${purpose === "reset" ? "pwd" : "vrf"}:${digest}`;
}

export async function createAndStoreOtp(email: string): Promise<string> {
  const cleanEmail = normalizeEmail(email);
  const code = generateOtpCode();
  const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 menit

  await prisma.verificationToken.deleteMany({
    where: { identifier: { in: [cleanEmail, `${VERIFY_TOKEN_PREFIX}${cleanEmail}`] } }
  });

  await prisma.verificationToken.create({
    data: {
      identifier: `${VERIFY_TOKEN_PREFIX}${cleanEmail}`,
      token: hashOtpToken("verify", cleanEmail, code),
      expires
    }
  });

  return code;
}

export async function verifyEmailOtp(
  email: string,
  code: string
): Promise<{ valid: boolean; reason?: "INVALID" | "EXPIRED" }> {
  const cleanEmail = normalizeEmail(email);
  const identifier = `${VERIFY_TOKEN_PREFIX}${cleanEmail}`;
  const hashed = hashOtpToken("verify", cleanEmail, code);

  const record = await prisma.verificationToken.findFirst({
    where: { identifier, token: hashed }
  });

  if (!record) {
    return { valid: false, reason: "INVALID" };
  }

  if (new Date() > record.expires) {
    await prisma.verificationToken.deleteMany({
      where: { identifier, token: hashed }
    });
    return { valid: false, reason: "EXPIRED" };
  }

  return { valid: true };
}

export async function clearEmailVerificationOtps(email: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  await prisma.verificationToken.deleteMany({
    where: { identifier: { in: [cleanEmail, `${VERIFY_TOKEN_PREFIX}${cleanEmail}`] } }
  });
}

export async function createPasswordResetOtp(
  email: string
): Promise<{ code: string; rateLimited: boolean; waitSeconds?: number }> {
  const cleanEmail = normalizeEmail(email);
  const identifier = `${RESET_TOKEN_PREFIX}${cleanEmail}`;

  const existing = await prisma.verificationToken.findFirst({
    where: { identifier }
  });
  if (existing) {
    // Token berlaku 15 menit -> dibuat pada (expires - 15 menit)
    const createdAtMs = existing.expires.getTime() - 15 * 60 * 1000;
    const elapsedSec = Math.floor((Date.now() - createdAtMs) / 1000);
    if (elapsedSec < 60) {
      return { code: "", rateLimited: true, waitSeconds: 60 - elapsedSec };
    }
  }

  const code = generateOtpCode();
  const expires = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.verificationToken.deleteMany({
    where: { identifier }
  });

  await prisma.verificationToken.create({
    data: {
      identifier,
      token: hashOtpToken("reset", cleanEmail, code),
      expires
    }
  });

  return { code, rateLimited: false };
}

export async function verifyPasswordResetOtp(
  email: string,
  code: string
): Promise<{ valid: boolean; reason?: "INVALID" | "EXPIRED" }> {
  const cleanEmail = normalizeEmail(email);
  const identifier = `${RESET_TOKEN_PREFIX}${cleanEmail}`;
  const hashed = hashOtpToken("reset", cleanEmail, code);

  const record = await prisma.verificationToken.findFirst({
    where: { identifier, token: hashed }
  });

  if (!record) {
    return { valid: false, reason: "INVALID" };
  }

  if (new Date() > record.expires) {
    await prisma.verificationToken.deleteMany({
      where: { identifier, token: hashed }
    });
    return { valid: false, reason: "EXPIRED" };
  }

  return { valid: true };
}

export async function clearPasswordResetOtps(email: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  await prisma.verificationToken.deleteMany({
    where: { identifier: `${RESET_TOKEN_PREFIX}${cleanEmail}` }
  });
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function verifySmtpConnection(): Promise<{ ok: boolean; error?: string }> {
  if (!isSmtpConfigured()) {
    return { ok: false, error: "SMTP_HOST, SMTP_USER, atau SMTP_PASS belum diisi di .env." };
  }
  try {
    const smtpPort = Number(process.env.SMTP_PORT) || 587;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    await transporter.verify();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function dispatchMail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ success: boolean; simulated: boolean; error?: string }> {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpFrom = process.env.SMTP_FROM || `"Yayasan Rumah Manusia Damai" <${OFFICIAL_EMAIL_PRIMARY}>`;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });

      await transporter.sendMail({
        from: smtpFrom,
        replyTo: OFFICIAL_EMAIL_PRIMARY,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html
      });

      return { success: true, simulated: false };
    } catch (err) {
      console.error("[SMTP ERROR] Gagal mengirim email:", err);
      return { success: true, simulated: true, error: String(err) };
    }
  }

  return { success: true, simulated: true };
}

export async function sendVerificationEmail(email: string, name: string, code: string) {
  const cleanEmail = email.trim().toLowerCase();

  const htmlContent = `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #118B44; margin: 0; font-size: 24px; font-weight: 800;">Yayasan Rumah Manusia Damai</h2>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Gerakan Kebaikan dan Kepedulian Bersama</p>
      </div>
      <div style="padding: 20px 0; border-top: 1px solid #f1f5f9; border-bottom: 1px solid #f1f5f9;">
        <p style="font-size: 16px; color: #1e293b; margin: 0 0 12px 0;">Halo, <strong>${name}</strong>!</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 20px 0;">
          Terima kasih telah bergabung sebagai donatur di Yayasan Rumah Manusia Damai. Untuk mengamankan akun dan memverifikasi alamat email Anda, silakan gunakan kode verifikasi (OTP) berikut:
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <span style="display: inline-block; font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #118B44; background: #f0fdf4; border: 2px dashed #8CC63F; border-radius: 12px; padding: 12px 28px;">
            ${code}
          </span>
        </div>
        <p style="font-size: 13px; color: #dc2626; text-align: center; margin: 0 0 16px 0; font-weight: 600;">
          *Kode ini hanya berlaku selama 15 menit. Jangan berikan kode ini kepada siapa pun.
        </p>
      </div>
      <div style="margin-top: 24px; text-align: center; font-size: 12px; color: #94a3b8; line-height: 1.5;">
        <p style="margin: 0;">Jika Anda tidak merasa mendaftar di Rumah Manusia Damai, silakan abaikan email ini.</p>
        <p style="margin: 8px 0 0 0;">Jln. Madrasah 2 No. 28 B, Duren Sawit, Jakarta Timur 13440 | ${OFFICIAL_EMAIL_PRIMARY}</p>
      </div>
    </div>
  `;

  if (process.env.NODE_ENV !== "production") {
    console.log(`[VERIFIKASI EMAIL RMD] Tujuan: ${cleanEmail} | Kode OTP: ${code}`);
  }

  return dispatchMail({
    to: cleanEmail,
    subject: `${code} adalah Kode Verifikasi Akun Rumah Manusia Damai`,
    text: `Halo ${name}, kode verifikasi akun Anda adalah: ${code}. Kode berlaku 15 menit.`,
    html: htmlContent
  });
}

export async function sendPasswordResetEmail(email: string, name: string, code: string) {
  const cleanEmail = email.trim().toLowerCase();

  const htmlContent = `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #118B44; margin: 0; font-size: 24px; font-weight: 800;">Yayasan Rumah Manusia Damai</h2>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Permintaan Pengaturan Ulang Password</p>
      </div>
      <div style="padding: 20px 0; border-top: 1px solid #f1f5f9; border-bottom: 1px solid #f1f5f9;">
        <p style="font-size: 16px; color: #1e293b; margin: 0 0 12px 0;">Halo, <strong>${name}</strong>!</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 20px 0;">
          Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda. Silakan masukkan kode verifikasi (OTP) berikut di halaman Lupa Password:
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <span style="display: inline-block; font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #118B44; background: #f0fdf4; border: 2px dashed #8CC63F; border-radius: 12px; padding: 12px 28px;">
            ${code}
          </span>
        </div>
        <p style="font-size: 13px; color: #dc2626; text-align: center; margin: 0 0 16px 0; font-weight: 600;">
          *Kode berlaku selama 15 menit. Jangan bagikan kode ini kepada siapa pun.
        </p>
      </div>
      <div style="margin-top: 24px; text-align: center; font-size: 12px; color: #94a3b8; line-height: 1.5;">
        <p style="margin: 0;">Jika Anda tidak meminta reset password, abaikan email ini — kata sandi Anda tetap aman.</p>
        <p style="margin: 8px 0 0 0;">Jln. Madrasah 2 No. 28 B, Duren Sawit, Jakarta Timur 13440 | ${OFFICIAL_EMAIL_PRIMARY} (${OFFICIAL_EMAIL_BACKUP})</p>
      </div>
    </div>
  `;

  if (process.env.NODE_ENV !== "production") {
    console.log(`[RESET PASSWORD RMD] Tujuan: ${cleanEmail} | Kode OTP: ${code}`);
  }

  return dispatchMail({
    to: cleanEmail,
    subject: `${code} adalah Kode Reset Password Rumah Manusia Damai`,
    text: `Halo ${name}, kode reset password akun Anda adalah: ${code}. Kode berlaku 15 menit.`,
    html: htmlContent
  });
}
