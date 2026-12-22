import { redirect, notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { DonationForm } from "@/components/donation-form";

export const dynamic = "force-dynamic";

export default async function DonationPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { campaignId } = await params;
  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, status: "PUBLISHED" } });
  if (!campaign) notFound();
  return <main className="container-page max-w-2xl pt-7 pb-24 md:py-12"><h1 className="text-2xl md:text-3xl font-extrabold">Donasi untuk {campaign.title}</h1><p className="mt-2 text-sm md:text-base text-slate-500">Pilih nominal, metode pembayaran QRIS atau transfer BSI, dan pengaturan nama donatur.</p><DonationForm campaignId={campaign.id} campaignTitle={campaign.title} /></main>;
}
