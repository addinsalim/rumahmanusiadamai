"use server";

import { signIn, signOut } from "@/auth";
import { compare } from "bcryptjs";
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

export async function loginWithCredentials(formData: FormData): Promise<LoginResult> {
  const rawIdentifier = ((formData.get("identifier") as string) || "").trim();
  const password = (formData.get("password") as string) || "";

  if (!rawIdentifier || !password) {
    return { success: false, error: "Mohon masukkan email / nomor ponsel dan password Anda." };
  }

  const ip = await getRequestIp();
  const idKey = rawIdentifier.includes("@") ? normalizeEmail(rawIdentifier) : rawIdentifier.replace(/[^0-9+]/g, "");
  const idLimit = consumeRateLimit(`login-action:${idKey}`, 10, 5 * 60_000);
  const ipLimit = consumeRateLimit(`login-action-ip:${ip}`, 30, 5 * 60_000);
  if (!idLimit.allowed || !ipLimit.allowed) {
    logSecurityEvent({ event: "LOGIN_ACTION_RATE_LIMIT", severity: "WARN", ip, identifier: idKey });
    return {
      success: false,
      error: "Terlalu banyak percobaan masuk. Silakan tunggu beberapa menit sebelum mencoba lagi."
    };
  }

  const user = await findUserByIdentifier(rawIdentifier);

  if (!user || !user.isActive || !user.passwordHash) {
    logSecurityEvent({ event: "LOGIN_ACTION_FAILED", severity: "WARN", ip, identifier: idKey });
    return { success: false, error: "Email atau nomor ponsel tidak terdaftar." };
  }

  const valid = await compare(password, user.passwordHash);
  if (!valid) {
    logSecurityEvent({ event: "LOGIN_ACTION_INVALID_PW", severity: "WARN", ip, actorId: user.id, identifier: idKey });
    return { success: false, error: "Password yang Anda masukkan tidak sesuai." };
  }

  // Cek verifikasi email khusus Donatur
  const roleCodes = user.userRoles.map((ur) => ur.role.code);
  const isDonorOnly = roleCodes.includes("DONOR") && !roleCodes.some((r) => r !== "DONOR");

  if (isDonorOnly && !user.emailVerified) {
    const code = await createAndStoreOtp(user.email);
    const mailResult = await sendVerificationEmail(user.email, user.name, code);
    return {
      success: false,
      error: "EMAIL_NOT_VERIFIED",
      email: user.email,
      simulatedCode: process.env.NODE_ENV !== "production" && mailResult.simulated ? code : undefined
    };
  }

  const targetRedirect = isAdminRoles(roleCodes) ? "/admin" : "/dashboard";

  try {
    await signIn("credentials", {
      identifier: user.email,
      password,
      redirect: false
    });
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT") || error?.message?.includes("NEXT_REDIRECT")) {
      return { success: true, redirectTo: targetRedirect };
    }
    return { success: false, error: "Gagal memproses sesi masuk. Silakan coba lagi." };
  }

  return { success: true, redirectTo: targetRedirect };
}

export async function loginWithGoogleAction() {
  await signIn("google", { redirectTo: "/dashboard" });
}

export async function logoutAction() {
  await signOut({ redirect: false });
  return { success: true };
}
