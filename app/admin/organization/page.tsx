import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  AdminOrganizationClient,
  type OrganizationMemberItem
} from "@/components/admin-organization-client";

export const dynamic = "force-dynamic";

export default async function AdminOrganizationPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const roles = session.user.roles ?? [];
  const allowed = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"];
  if (!allowed.some((r) => roles.includes(r))) redirect("/dashboard");

  const members = await prisma.organizationMember.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
  });

  const serialized: OrganizationMemberItem[] = members.map((m) => ({
    id: m.id,
    groupType: m.groupType,
    roleTitle: m.roleTitle,
    fullName: m.fullName,
    subtitle: m.subtitle,
    photoUrl: m.photoUrl,
    isHighlighted: m.isHighlighted,
    isActive: m.isActive,
    sortOrder: m.sortOrder
  }));

  return (
    <main className="container-page py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Administrasi Struktur Organisasi
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            Kelola Pendiri &amp; Pengurus Yayasan
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Ubah nama, jabatan, foto profil, maupun urutan Pendiri, Dewan Pembina, Pengawas, dan Pengurus Harian Yayasan.
          </p>
        </div>
        <Link href="/#pengurus" className="btn-secondary">
          Lihat Tampilan Publik &rarr;
        </Link>
      </div>

      <AdminOrganizationClient members={serialized} />
    </main>
  );
}
