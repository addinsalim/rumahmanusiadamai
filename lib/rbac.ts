import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security-log";

export type RoleCode = "DONOR" | "CONTENT_ADMIN" | "CAMPAIGN_ADMIN" | "FINANCE_ADMIN" | "SUPER_ADMIN";

/**
 * Memverifikasi sesi sekaligus status aktif & role aktual user dari database (OWASP A01:2025)
 * sehingga akun yang dinonaktifkan atau dicabut rolenya langsung tertolak meski JWT masih berlaku.
 */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("UNAUTHENTICATED");

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      userRoles: { include: { role: true } }
    }
  });

  if (!dbUser || !dbUser.isActive) {
    logSecurityEvent({
      event: "INACTIVE_OR_MISSING_SESSION_BLOCKED",
      severity: "WARN",
      actorId: session.user.id
    });
    throw new Error("UNAUTHENTICATED");
  }

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    roles: dbUser.userRoles.map((ur) => ur.role.code) as RoleCode[]
  };
}

export async function requireAnyRole(allowed: RoleCode[]) {
  const user = await requireUser();
  if (!allowed.some((role) => user.roles.includes(role))) {
    logSecurityEvent({
      event: "RBAC_FORBIDDEN_ATTEMPT",
      severity: "WARN",
      actorId: user.id,
      detail: `Required one of [${allowed.join(",")}]`
    });
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function requireFinanceApprover() {
  return requireAnyRole(["FINANCE_ADMIN", "SUPER_ADMIN"]);
}
