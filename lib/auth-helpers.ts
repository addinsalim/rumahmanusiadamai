import { auth } from "@/auth";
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

export async function getViewerAccessState(): Promise<{
  userId: string | null;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isDonor: boolean;
  roles: string[];
}> {
  const session = await auth();
  if (!session?.user?.id) {
    return { userId: null, isLoggedIn: false, isAdmin: false, isDonor: false, roles: [] };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      isActive: true,
      userRoles: { include: { role: true } }
    }
  });

  if (!dbUser || !dbUser.isActive) {
    return { userId: null, isLoggedIn: false, isAdmin: false, isDonor: false, roles: [] };
  }

  const roles = dbUser.userRoles.map((ur) => ur.role.code);
  const admin = isAdminRoles(roles);
  return {
    userId: dbUser.id,
    isLoggedIn: true,
    isAdmin: admin,
    isDonor: !admin,
    roles
  };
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
