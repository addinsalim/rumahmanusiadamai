import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getCollectedAmountMap, getDisbursedAmountMap } from "@/lib/campaigns";
import {
  AdminCampaignsClient,
  type CampaignItem,
  type DonationItem,
  type PillarOption
} from "@/components/admin-campaigns-client";

export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const roles = session.user.roles ?? [];
  const allowed = ["CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"];
  if (!allowed.some((r) => roles.includes(r))) redirect("/admin");

  const canVerifyDonations = roles.some((r) => ["FINANCE_ADMIN", "SUPER_ADMIN"].includes(r));

  const [pillars, campaigns, donations] = await Promise.all([
    prisma.pillar.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.campaign.findMany({
      include: { pillar: true },
      orderBy: { createdAt: "desc" }
    }),
    prisma.donation.findMany({
      include: {
        campaign: { select: { title: true } },
        user: { select: { name: true, email: true } }
      },
      orderBy: { createdAt: "desc" },
      take: 50
    })
  ]);

  const campaignIds = campaigns.map((c) => c.id);
  const [collectedMap, disbursedMap] = await Promise.all([
    getCollectedAmountMap(campaignIds),
    getDisbursedAmountMap(campaignIds)
  ]);

  const pillarOptions: PillarOption[] = pillars.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug
  }));

  const campaignItems: CampaignItem[] = campaigns.map((c) => ({
    id: c.id,
    pillarId: c.pillarId,
    title: c.title,
    slug: c.slug,
    shortDescription: c.shortDescription,
    description: c.description,
    pillarName: c.pillar.name,
    status: c.status,
    targetAmount: c.targetAmount.toString(),
    collectedAmount: (collectedMap.get(c.id) ?? 0n).toString(),
    disbursedAmount: (disbursedMap.get(c.id) ?? 0n).toString()
  }));

  const donationItems: DonationItem[] = donations.map((d) => ({
    id: d.id,
    donationNumber: d.donationNumber,
    donorName: d.isAnonymous
      ? `${d.donorDisplayName || d.user.name} (Anonim di publik)`
      : d.donorDisplayName || d.user.name,
    donorDisplayName: d.donorDisplayName || d.user.name,
    isAnonymous: d.isAnonymous,
    donorEmail: d.user.email,
    campaignTitle: d.campaign.title,
    amount: d.amount.toString(),
    status: d.status,
    createdAt: d.createdAt.toISOString()
  }));

  return (
    <main className="container-page py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Administrasi Program &amp; Keuangan
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            Atur Campaign, Target &amp; Nominal Donasi
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/allocations" className="btn-secondary">
            Rekap Penyaluran &rarr;
          </Link>
          <Link href="/admin" className="btn-secondary">
            &larr; Panel Admin
          </Link>
        </div>
      </div>

      <AdminCampaignsClient
        pillars={pillarOptions}
        campaigns={campaignItems}
        donations={donationItems}
        canVerifyDonations={canVerifyDonations}
      />
    </main>
  );
}
