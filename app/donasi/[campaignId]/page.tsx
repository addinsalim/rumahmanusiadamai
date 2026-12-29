import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewerAccessState } from "@/lib/auth-helpers";
import { DonationForm } from "@/components/donation-form";

export const dynamic = "force-dynamic";

export default async function DonationPage({
  params
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const viewer = await getViewerAccessState();

  if (!viewer.isLoggedIn) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/donasi/${campaignId}`)}`);
  }

  if (viewer.isAdmin) {
    return (
      <main className="container-page max-w-xl pt-10 pb-24 md:py-16">
        <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-7 sm:p-9 text-center shadow-xs">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-2xl">
            🛡️
          </div>
          <h1 className="mt-4 text-xl sm:text-2xl font-extrabold text-slate-900">
            Akses Donasi Khusus Akun Donatur
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            Anda sedang masuk menggunakan akun pengelola / admin. Akun admin tidak diberikan akses untuk melakukan transaksi donasi. Silakan gunakan akun donatur apabila ingin berdonasi.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/admin" className="btn-primary text-xs">
              ← Kembali ke Panel Admin
            </Link>
            <Link href="/" className="btn-secondary text-xs">
              Lihat Beranda
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const campaign = await prisma.campaign.findFirst({
    where: { id: campaignId, status: "PUBLISHED" }
  });
  if (!campaign) notFound();

  return (
    <main className="container-page max-w-2xl pt-7 pb-24 md:py-12">
      <h1 className="text-2xl md:text-3xl font-extrabold">Donasi untuk {campaign.title}</h1>
      <p className="mt-2 text-sm md:text-base text-slate-500">
        Pilih nominal, metode pembayaran QRIS atau transfer BSI, dan pengaturan nama donatur.
      </p>
      <DonationForm campaignId={campaign.id} campaignTitle={campaign.title} />
    </main>
  );
}
