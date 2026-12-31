import crypto from "node:crypto";
import { cookies, headers } from "next/headers";

const COOKIE_NAME = "rmd_chat_sid";
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function getSigningSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET wajib dikonfigurasi di environment production.");
  }
  return secret || "rmd-local-dev-session-secret";
}

function signSessionId(sid: string): string {
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(sid)
    .digest("hex")
    .slice(0, 24);
  return `${sid}.${sig}`;
}

function verifySignedSessionId(cookieVal: string | undefined): string | null {
  if (!cookieVal) return null;
  const parts = cookieVal.split(".");
  if (parts.length !== 2) return null;
  const [sid, sig] = parts;
  if (!sid || !sig || sid.length < 16) return null;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(sid)
    .digest("hex")
    .slice(0, 24);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return sid;
  } catch {
    return null;
  }
}

export async function getOrCreateVisitorSession(): Promise<{
  visitorSessionId: string;
  cookieValueToSet?: string;
}> {
  const cookieStore = await cookies();
  const existing = verifySignedSessionId(cookieStore.get(COOKIE_NAME)?.value);
  if (existing) {
    return { visitorSessionId: existing };
  }
  const newSid = crypto.randomUUID();
  return {
    visitorSessionId: newSid,
    cookieValueToSet: signSessionId(newSid)
  };
}

export function getChatCookieOptions(value: string) {
  return {
    name: COOKIE_NAME,
    value,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 90 // 90 hari
  };
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return h.get("x-real-ip") || "127.0.0.1";
}

export function checkRateLimit(key: string, maxPerMinute = 20): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxPerMinute) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function sanitizeUserMessage(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 2000);
}

export function detectLanguage(text: string, fallback: "id" | "en" = "id"): "id" | "en" {
  const lower = ` ${text.toLowerCase()} `;
  const idMarkers = [
    " apa ", " bagaimana ", " dimana ", " di mana ", " kapan ", " siapa ", " berapa ",
    " mengapa ", " kenapa ", " bisa ", " boleh ", " mau ", " ingin ", " cara ", " daftar ",
    " masuk ", " donasi ", " wakaf ", " yayasan ", " pengurus ", " alamat ", " kantor ",
    " rekening ", " program ", " bantuan ", " admin ", " terima kasih ", " tolong ",
    " halo ", " selamat ", " saya ", " kami ", " anda ", " yang ", " untuk ", " dengan "
  ];
  const enMarkers = [
    " what ", " how ", " where ", " when ", " who ", " why ", " which ", " can ", " could ",
    " would ", " please ", " hello ", " hi ", " help ", " about ", " donate ", " donation ",
    " foundation ", " program ", " programs ", " address ", " account ", " contact ",
    " speak ", " human ", " agent ", " thank you ", " thanks ", " the ", " is ", " are ", " i "
  ];

  let idScore = 0;
  let enScore = 0;
  for (const m of idMarkers) if (lower.includes(m)) idScore += 1;
  for (const m of enMarkers) if (lower.includes(m)) enScore += 1;

  if (enScore > idScore) return "en";
  if (idScore > enScore) return "id";
  return fallback;
}

const PRIVATE_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i
];

export function validateCrawlUrl(
  rawUrl: string,
  extraAllowedHosts: string[] = []
): { valid: true; url: URL } | { valid: false; reason: string } {
  let parsed: URL;
  try {
    // Izinkan path relatif seperti /program/wakaf-al-quran
    if (rawUrl.startsWith("/")) {
      const base = process.env.AUTH_URL || "http://localhost:3000";
      parsed = new URL(rawUrl, base);
    } else {
      parsed = new URL(rawUrl);
    }
  } catch {
    return { valid: false, reason: "Format URL tidak valid." };
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { valid: false, reason: "Hanya protokol HTTP/HTTPS yang diizinkan." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: "URL dengan kredensial embedded tidak diizinkan." };
  }

  const pathname = parsed.pathname.toLowerCase();
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/dashboard")
  ) {
    return { valid: false, reason: "Halaman privat atau admin tidak boleh di-crawl." };
  }

  const allowedHosts = new Set<string>(["localhost", "127.0.0.1"]);
  if (process.env.VERCEL_URL) {
    allowedHosts.add(process.env.VERCEL_URL.toLowerCase());
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowedHosts.add(process.env.VERCEL_PROJECT_PRODUCTION_URL.toLowerCase());
  }
  if (process.env.AUTH_URL) {
    try {
      const authHost = new URL(process.env.AUTH_URL).hostname.toLowerCase();
      allowedHosts.add(authHost);
      allowedHosts.add(authHost.startsWith("www.") ? authHost.slice(4) : `www.${authHost}`);
    } catch {
      // ignore invalid env
    }
  }
  for (const h of extraAllowedHosts) {
    if (h) allowedHosts.add(h.toLowerCase());
  }

  const host = parsed.hostname.toLowerCase();
  if (!allowedHosts.has(host)) {
    return {
      valid: false,
      reason: `Domain "${host}" diblokir. Crawling dibatasi hanya pada domain website ini sendiri (proteksi SSRF).`
    };
  }

  // Tolak akses IP internal/metadata selain localhost/127.0.0.1 yang memang origin lokal
  const isLocalOrigin = host === "localhost" || host === "127.0.0.1";
  if (!isLocalOrigin && PRIVATE_IP_PATTERNS.some((p) => p.test(host))) {
    return { valid: false, reason: "Akses jaringan internal/metadata tidak diizinkan." };
  }

  return { valid: true, url: parsed };
}
