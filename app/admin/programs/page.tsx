import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  AdminProgramsClient,
  type AdminPillarItem,
  type AdminProgramDocItem
} from "@/components/admin-programs-client";

export const dynamic = "force-dynamic";

export default async function AdminProgramsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const roles = session.user.roles ?? [];
  const allowed = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"];
  if (!allowed.some((r) => roles.includes(r))) redirect("/dashboard");

  const [pillars, docs] = await Promise.all([
    prisma.pillar.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.programDocumentation.findMany({
      include: { pillar: { select: { name: true, slug: true } } },
      orderBy: { createdAt: "desc" }
    })
  ]);

  const pillarItems: AdminPillarItem[] = pillars.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    isActive: p.isActive,
    sortOrder: p.sortOrder
  }));

  const docItems: AdminProgramDocItem[] = docs.map((d) => ({
    id: d.id,
    pillarId: d.pillarId,
    pillarName: d.pillar.name,
    pillarSlug: d.pillar.slug,
    title: d.title,
    activityDate: d.activityDate,
    location: d.location,
    summary: d.summary,
    metric: d.metric,
    tag: d.tag,
    imageUrl: d.imageUrl,
    isPublished: d.isPublished,
    createdAt: d.createdAt.toISOString()
  }));

  return (
    <main className="container-page py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Administrasi Program &amp; Capaian
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            Kelola Pilar, Capaian &amp; Dokumentasi Program
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Tambahkan atau perbarui catatan kegiatan nyata beserta capaian di lapangan agar langsung tampil di website publik &amp; AI Chatbot.
          </p>
        </div>
        <Link href="/admin" className="btn-secondary">
          &larr; Kembali ke Panel Admin
        </Link>
      </div>

      <AdminProgramsClient pillars={pillarItems} documentations={docItems} />
    </main>
  );
}
