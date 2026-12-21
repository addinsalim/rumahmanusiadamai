import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { signOut } from "@/auth";

const KNOWN_AUTH_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "authjs.callback-url",
  "__Secure-authjs.callback-url",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.callback-url",
  "__Secure-next-auth.callback-url"
];

/**
 * Dedicated Route Handler for signing out without invoking a Next.js Server Action
 * re-render of protected routes (/admin, /dashboard), preventing mid-navigation
 * RSC redirect/unmount client exceptions.
 */
export async function POST() {
  const hdrs = await headers();
  const origin = hdrs.get("origin");
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host");

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Origin tidak valid." }, { status: 400 });
    }
  }

  try {
    await signOut({ redirect: false });
  } catch {
    // Tetap lanjutkan pembersihan cookie eksplisit di bawah
  }

  const cookieStore = await cookies();
  const response = NextResponse.json({ success: true });

  const cookieNames = new Set<string>(KNOWN_AUTH_COOKIES);
  for (const c of cookieStore.getAll()) {
    if (
      c.name.includes("authjs.") ||
      c.name.includes("next-auth.")
    ) {
      cookieNames.add(c.name);
    }
  }

  for (const name of cookieNames) {
    response.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: name.startsWith("__Secure-") || name.startsWith("__Host-")
    });
  }

  return response;
}
