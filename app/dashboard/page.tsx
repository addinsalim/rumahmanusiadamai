import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { getCollectedAmountMap } from "@/lib/campaigns";
import { DonorProfileButton } from "@/components/donor-profile-modal";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      accounts: { select: { provider: true } },
      userRoles: { include: { role: true } }
    }
  });

  const roles = dbUser?.userRoles.map((r) => r.role.code) ?? session.user.roles ?? [];
  const isAdmin = roles.some((role) =>
    ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"].includes(role)
  );
  if (isAdmin) redirect("/admin");
  const hasGoogle = dbUser?.accounts.some((acc) => acc.provider === "google") ?? false;

  const [donations, publishedCampaigns] = await Promise.all([
    prisma.donation.findMany({
      where: { userId: session.user.id },
      include: { campaign: true },
      orderBy: { createdAt: "desc" },
      take: 20
    }),
    prisma.campaign.findMany({
      where: { status: "PUBLISHED" },
      include: { pillar: { select: { name: true, slug: true } } },
      orderBy: { publishedAt: "desc" }
    })
  ]);

  const collectedMap = await getCollectedAmountMap(publishedCampaigns.map((c) => c.id));
  const totalPaid = donations
    .filter((item) => item.status === "PAID")
    .reduce((sum, item) => sum + item.amount, 0n);

  const displayName = dbUser?.name || session.user.name || "Sahabat Kebaikan";
  const displayEmail = dbUser?.email || session.user.email || "";
  const displayPhone = dbUser?.phone || null;
  const displayImage = dbUser ? dbUser.image : session.user.image || null;
  const initial = displayName.trim().charAt(0).toUpperCase() || "S";

  return (
    <main className="container-page pt-6 pb-24 md:py-12">
      {/* Kartu Profil Donatur & Tombol Kelola Akun */}
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            {displayImage ? (
              <img
                src={displayImage}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 shrink-0 rounded-full object-cover border-2 border-brand-green/30 shadow-sm sm:h-20 sm:w-20"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-green text-xl sm:text-2xl font-black text-white shadow-sm sm:h-20 sm:w-20">
                {initial}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-brand-green">
                Ruang Donatur
              </p>
              <h1 className="mt-0.5 sm:mt-1 truncate text-xl font-extrabold text-slate-900 sm:text-3xl">
                {displayName}
              </h1>
              <div className="mt-1 sm:mt-1.5 flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-0.5 text-xs text-slate-500">
                <span className="break-all sm:break-normal">{displayEmail}</span>
                {displayPhone && <span>• {displayPhone}</span>}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {dbUser?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                    ✓ Email Terverifikasi
                  </span>
                ) : (
                  <Link
                    href={`/verify-email?email=${encodeURIComponent(displayEmail)}`}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200 hover:bg-amber-100"
                  >
                    ! Verifikasi Email
                  </Link>
                )}
                {hasGoogle && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    Terhubung dengan Gmail
                  </span>
                )}
              </div>
            </div>
          </div>

          <DonorProfileButton
            initialName={displayName}
            email={displayEmail}
            initialPhone={displayPhone}
            initialImage={displayImage}
          />
        </div>
      </section>

      {/* Ringkasan Donasi */}
      <div className="mt-5 md:mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <div className="col-span-2 md:col-span-1 flex items-center justify-between md:block rounded-2xl bg-brand-green p-4 md:p-6 text-white shadow-xs">
          <p className="text-xs sm:text-sm text-white/80">Total donasi berhasil</p>
          <p className="md:mt-2 text-xl sm:text-2xl font-bold">{rupiah(totalPaid)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
          <p className="text-xs sm:text-sm text-slate-500">Jumlah transaksi</p>
          <p className="mt-1 md:mt-2 text-xl sm:text-2xl font-bold text-slate-900">{donations.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 md:p-6">
          <p className="text-xs sm:text-sm text-slate-500">Akses</p>
          <p className="mt-1 md:mt-2 text-base sm:text-lg font-bold text-slate-900">Donatur</p>
        </div>
      </div>

      {/* Detail Konten Campaign Aktif langsung di Halaman Profil Donatur */}
      <section className="mt-7 md:mt-10 space-y-4 md:space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-brand-green">
              Program Kebaikan Yayasan
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-extrabold text-slate-900">
              Detail Campaign &amp; Penyaluran
            </h2>
          </div>
          <Link href="/#program" className="text-xs font-bold text-brand-green hover:underline">
            Lihat 5 Pilar Program →
          </Link>
        </div>

        {publishedCampaigns.length > 0 ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {publishedCampaigns.map((campaign) => {
              const collected = collectedMap.get(campaign.id) ?? 0n;
              const target = campaign.targetAmount || 1n;
              const progress = Math.min(100, Number((collected * 100n) / target));

              return (
                <article
                  key={campaign.id}
                  className="flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs transition hover:border-brand-green/40 hover:shadow-md"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/program/${campaign.pillar.slug}`}
                        className="rounded-full bg-brand-mint px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-green hover:bg-emerald-100 transition"
                      >
                        {campaign.pillar.name}
                      </Link>
                      <span className="text-xs font-bold text-slate-400">
                        {progress}% tercapai
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-extrabold text-slate-900 leading-snug">
                      {campaign.title}
                    </h3>
                    <p className="mt-2 text-sm font-medium text-slate-700 leading-relaxed">
                      {campaign.shortDescription}
                    </p>
                    {campaign.description && campaign.description !== campaign.shortDescription && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-500 whitespace-pre-line">
                        {campaign.description}
                      </p>
                    )}

                    <div className="mt-5">
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-green transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          Terkumpul:{" "}
                          <strong className="text-slate-800">{rupiah(collected)}</strong>
                        </span>
                        <span>
                          Target:{" "}
                          <strong className="text-slate-700">{rupiah(campaign.targetAmount)}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 sm:mt-6 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                    <Link
                      href={`/donasi/${campaign.id}`}
                      className="btn-primary sm:flex-1 text-xs text-center px-3 py-2.5"
                    >
                      Donasi Sekarang
                    </Link>
                    <Link
                      href={`/campaign/${campaign.slug}`}
                      className="btn-secondary text-xs text-center px-3 py-2.5 hover:border-brand-green hover:text-brand-green transition"
                    >
                      Detail Campaign →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada campaign aktif yang dipublikasikan saat ini.
          </div>
        )}
      </section>

      {/* Riwayat Donasi */}
      <section className="mt-7 md:mt-10 rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">Riwayat Donasi</h2>
        <div className="mt-5 space-y-3">
          {donations.map((donation) => (
            <div
              key={donation.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
            >
              <div>
                <p className="font-semibold text-slate-900">{donation.campaign.title}</p>
                <p className="text-xs text-slate-500">
                  {donation.donationNumber} · {donation.status}
                </p>
              </div>
              <p className="font-bold text-brand-green">{rupiah(donation.amount)}</p>
            </div>
          ))}
          {donations.length === 0 && (
            <p className="text-sm text-slate-500">Belum ada donasi.</p>
          )}
        </div>
      </section>
    </main>
  );
}
