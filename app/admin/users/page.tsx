import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { AdminUsersClient, type AdminUserItem } from "@/components/admin-users-client";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!session.user.roles?.includes("SUPER_ADMIN")) redirect("/admin");

  const users = await prisma.user.findMany({
    include: {
      userRoles: { include: { role: true } },
      _count: { select: { donations: true } }
    },
    orderBy: { createdAt: "desc" }
  });

  const serialized: AdminUserItem[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    isActive: u.isActive,
    emailVerified: u.emailVerified ? u.emailVerified.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
    roles: u.userRoles.map((ur) => ur.role.code),
    donationCount: u._count.donations
  }));

  return (
    <main className="container-page py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Super Admin · Manajemen Pengguna
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            Kelola Akun Admin & Donatur
          </h1>
        </div>
        <Link href="/admin" className="btn-secondary">
          &larr; Kembali ke Panel Admin
        </Link>
      </div>

      <AdminUsersClient initialUsers={serialized} currentAdminId={session.user.id} />
    </main>
  );
}
