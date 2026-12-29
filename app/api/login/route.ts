import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { signIn } from "@/auth";
import { createAndStoreOtp, sendVerificationEmail } from "@/lib/mail";
import { findUserByIdentifier, isAdminRoles } from "@/lib/auth-helpers";
import { consumeRateLimit, getRequestIp, normalizeEmail } from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";

export type LoginResult = {
  success: boolean;
  error?: string;
  email?: string;
  simulatedCode?: string;
  redirectTo?: string;
};

/**
 * Dedicated Route Handler for credentials login so NextAuth sets cookies
 * without triggering a Next.js Server Action RSC re-render/redirect of /login.
 */
export async function POST(request: Request) {
  const hdrs = await headers();
  const origin = hdrs.get("origin");
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host");

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return NextResponse.json<LoginResult>(
          { success: false, error: "Origin tidak diizinkan." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json<LoginResult>(
        { success: false, error: "Origin tidak valid." },
        { status: 400 }
      );
    }
  }

  let rawIdentifier = "";
  let password = "";
  let rawCallbackUrl = "";
  try {
    const body = await request.json();
    rawIdentifier = typeof body?.identifier === "string" ? body.identifier.trim() : "";
    password = typeof body?.password === "string" ? body.password : "";
    rawCallbackUrl = typeof body?.callbackUrl === "string" ? body.callbackUrl.trim() : "";
  } catch {
    return NextResponse.json<LoginResult>(
      { success: false, error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  if (!rawIdentifier || !password) {
    return NextResponse.json<LoginResult>(
      { success: false, error: "Mohon masukkan email / nomor ponsel dan password Anda." },
      { status: 400 }
    );
  }

  const ip = await getRequestIp();
  const idKey = rawIdentifier.includes("@")
    ? normalizeEmail(rawIdentifier)
    : rawIdentifier.replace(/[^0-9+]/g, "");
  const idLimit = consumeRateLimit(`login-action:${idKey}`, 10, 5 * 60_000);
  const ipLimit = consumeRateLimit(`login-action-ip:${ip}`, 30, 5 * 60_000);
  if (!idLimit.allowed || !ipLimit.allowed) {
    logSecurityEvent({ event: "LOGIN_ACTION_RATE_LIMIT", severity: "WARN", ip, identifier: idKey });
    return NextResponse.json<LoginResult>(
      {
        success: false,
        error: "Terlalu banyak percobaan masuk. Silakan tunggu beberapa menit sebelum mencoba lagi."
      },
      { status: 429 }
    );
  }

  const user = await findUserByIdentifier(rawIdentifier);

  if (!user || !user.isActive || !user.passwordHash) {
    logSecurityEvent({ event: "LOGIN_ACTION_FAILED", severity: "WARN", ip, identifier: idKey });
    return NextResponse.json<LoginResult>(
      { success: false, error: "Email atau nomor ponsel tidak terdaftar." },
      { status: 401 }
    );
  }

  const valid = await compare(password, user.passwordHash);
  if (!valid) {
    logSecurityEvent({
      event: "LOGIN_INVALID_PASSWORD",
      severity: "WARN",
      ip,
      actorId: user.id,
      identifier: idKey
    });
    return NextResponse.json<LoginResult>(
      { success: false, error: "Password yang Anda masukkan tidak sesuai." },
      { status: 401 }
    );
  }

  // Cek verifikasi email khusus Donatur
  const roleCodes = user.userRoles.map((ur) => ur.role.code);
  const isDonorOnly = roleCodes.includes("DONOR") && !roleCodes.some((r) => r !== "DONOR");

  if (isDonorOnly && !user.emailVerified) {
    const code = await createAndStoreOtp(user.email);
    const mailResult = await sendVerificationEmail(user.email, user.name, code);
    return NextResponse.json<LoginResult>(
      {
        success: false,
        error: "EMAIL_NOT_VERIFIED",
        email: user.email,
        simulatedCode: process.env.NODE_ENV !== "production" && mailResult.simulated ? code : undefined
      },
      { status: 403 }
    );
  }

  const isSafeDonorRedirect =
    rawCallbackUrl.startsWith("/") &&
    !rawCallbackUrl.startsWith("//") &&
    !rawCallbackUrl.includes("\\") &&
    !rawCallbackUrl.startsWith("/login") &&
    !rawCallbackUrl.startsWith("/admin");

  const targetRedirect = isAdminRoles(roleCodes)
    ? "/admin"
    : isSafeDonorRedirect
    ? rawCallbackUrl
    : "/dashboard";

  try {
    await signIn("credentials", {
      identifier: user.email,
      password,
      redirect: false
    });
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT") || error?.message?.includes("NEXT_REDIRECT")) {
      return NextResponse.json<LoginResult>({ success: true, redirectTo: targetRedirect });
    }
    return NextResponse.json<LoginResult>(
      { success: false, error: "Gagal memproses sesi masuk. Silakan coba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json<LoginResult>({ success: true, redirectTo: targetRedirect });
}
