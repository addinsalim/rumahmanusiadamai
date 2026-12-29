import { headers } from "next/headers";

type Bucket = { count: number; resetAt: number };
const rateLimitStore = new Map<string, Bucket>();

function pruneStore(now: number) {
  if (rateLimitStore.size < 4000) return;
  for (const [k, v] of rateLimitStore.entries()) {
    if (now > v.resetAt) rateLimitStore.delete(k);
  }
}

/** Normalisasi Unicode NFKC + lowercase untuk mencegah homoglyph bypass email. */
export function normalizeEmail(raw: string): string {
  return raw.normalize("NFKC").trim().toLowerCase();
}

export async function getRequestIp(request?: Request): Promise<string> {
  if (request) {
    const fwd = request.headers.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
    const real = request.headers.get("x-real-ip");
    if (real) return real.trim();
  }
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
    return h.get("x-real-ip")?.trim() || "127.0.0.1";
  } catch {
    return "127.0.0.1";
  }
}

export function consumeRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  pruneStore(now);
  const existing = rateLimitStore.get(key);

  if (!existing || now > existing.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, maxAttempts - 1), retryAfterSec: 0 };
  }

  if (existing.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - existing.count),
    retryAfterSec: 0
  };
}

export function getFailureCount(key: string): number {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) return 0;
  return entry.count;
}

export function recordFailure(key: string, windowMs: number): number {
  const now = Date.now();
  pruneStore(now);
  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export function clearFailures(key: string): void {
  rateLimitStore.delete(key);
}

const TRUSTED_MAPS_HOSTS = new Set([
  "maps.google.com",
  "www.google.com",
  "google.com",
  "goo.gl",
  "maps.app.goo.gl"
]);

/** Validasi URL Google Maps aman (HTTPS & hostname resmi saja, mencegah XSS/iframe injection). */
export function isTrustedGoogleMapsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return false;
    return TRUSTED_MAPS_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

const TRUSTED_SOCIAL_HOSTS: Record<"instagram" | "tiktok" | "youtube", Set<string>> = {
  instagram: new Set(["instagram.com", "www.instagram.com"]),
  tiktok: new Set(["tiktok.com", "www.tiktok.com", "vm.tiktok.com"]),
  youtube: new Set(["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com"])
};

/** Validasi URL media sosial resmi agar hanya menerima HTTPS dengan domain platform terkait. */
export function isTrustedSocialUrl(
  raw: string,
  platform: "instagram" | "tiktok" | "youtube"
): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return false;
    return TRUSTED_SOCIAL_HOSTS[platform].has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
