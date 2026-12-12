"use server";

import { signIn, signOut } from "@/auth";
import { compare } from "bcryptjs";
import { createAndStoreOtp, sendVerificationEmail } from "@/lib/mail";
import { findUserByIdentifier, isAdminRoles } from "@/lib/auth-helpers";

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

  const user = await findUserByIdentifier(rawIdentifier);

  if (!user || !user.isActive || !user.passwordHash) {
    return { success: false, error: "Email atau nomor ponsel tidak terdaftar." };
  }

  const valid = await compare(password, user.passwordHash);
  if (!valid) {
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
      simulatedCode: mailResult.simulated ? code : undefined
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
