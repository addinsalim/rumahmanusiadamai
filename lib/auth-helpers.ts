import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/security";

const ADMIN_ROLE_CODES = [
  "CONTENT_ADMIN",
  "CAMPAIGN_ADMIN",
  "FINANCE_ADMIN",
  "SUPER_ADMIN"
] as const;

export function isAdminRoles(roles: string[] | undefined | null): boolean {
  if (!roles?.length) return false;
  return roles.some((role) => (ADMIN_ROLE_CODES as readonly string[]).includes(role));
}

/**
 * Mencari pengguna berdasarkan email (case-insensitive) atau berbagai format nomor ponsel
 * (08xx, 628xx, +628xx, dengan atau tanpa spasi/tanda hubung).
 */
export async function findUserByIdentifier(rawIdentifier: string) {
  const identifier = rawIdentifier.trim();
  if (!identifier) return null;

  if (identifier.includes("@")) {
    return prisma.user.findUnique({
      where: { email: normalizeEmail(identifier) },
      include: { userRoles: { include: { role: true } } }
    });
  }

  const clean = identifier.replace(/[^0-9+]/g, "");
  const cleanDigits = identifier.replace(/[^0-9]/g, "");
  if (!cleanDigits) return null;

  const variants = Array.from(
    new Set(
      [
        identifier,
        clean,
        cleanDigits,
        cleanDigits.startsWith("0") ? "62" + cleanDigits.slice(1) : null,
        cleanDigits.startsWith("0") ? "+62" + cleanDigits.slice(1) : "+62" + cleanDigits,
        cleanDigits.startsWith("62") ? "0" + cleanDigits.slice(2) : null,
        cleanDigits.startsWith("62") ? "+" + cleanDigits : null,
        "+" + cleanDigits
      ].filter((v): v is string => Boolean(v && v.length >= 6))
    )
  );

  return prisma.user.findFirst({
    where: { phone: { in: variants } },
    include: { userRoles: { include: { role: true } } }
  });
}
