import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { DonorDonateButton } from "@/components/donor-donate-button";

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
      select: { id: true, slug: true, title: true },
      orderBy: { publishedAt: "desc" },
      take: 4
    })
  ]);
  const totalPaid = donations
    .filter((item) => item.status === "PAID")
    .reduce((sum, item) => sum + item.amount, 0n);

  const displayName = dbUser?.name || session.user.name || "Sahabat Kebaikan";
  const displayEmail = dbUser?.email || session.user.email || "";
  const displayImage = dbUser?.image || session.user.image;
  const initial = displayName.trim().charAt(0).toUpperCase() || "S";

  return (
    <main className="container-page py-12">
      {/* Kartu Profil Donatur (Sinkron dengan Gmail / Akun Terdaftar) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {displayImage ? (
              <img
                src={displayImage}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full object-cover border-2 border-brand-green/30 shadow-sm sm:h-20 sm:w-20"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-green text-2xl font-black text-white shadow-sm sm:h-20 sm:w-20">
                {initial}
              </div>
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
                Ruang Donatur
              </p>
              <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {displayName}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>{displayEmail}</span>
                {dbUser?.phone && <span>• {dbUser.phone}</span>}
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

          <DonorDonateButton campaigns={publishedCampaigns} />
        </div>
      </section>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl bg-brand-green p-6 text-white">
          <p className="text-sm text-white/75">Total donasi berhasil</p>
          <p className="mt-2 text-2xl font-bold">{rupiah(totalPaid)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-6">
          <p className="text-sm text-slate-500">Jumlah transaksi</p>
          <p className="mt-2 text-2xl font-bold">{donations.length}</p>
        </div>
        <div className="rounded-2xl border bg-white p-6">
          <p className="text-sm text-slate-500">Akses</p>
          <p className="mt-2 text-lg font-bold">{isAdmin ? "Donatur & Admin" : "Donatur"}</p>
        </div>
      </div>

      {isAdmin && (
        <div className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-green">
            Akses Pengurus Yayasan
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-slate-900">Panel Administrasi</h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola akun admin/donatur, program campaign, konfirmasi donasi masuk, dan penyaluran dana sesuai role Anda ({roles.join(", ")}).
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/admin" className="btn-primary">
              Buka Panel Admin
            </Link>
            <Link href="/admin/chatbot" className="btn-secondary bg-white">
              AI Chatbot & Live Chat
            </Link>
            {roles.includes("SUPER_ADMIN") && (
              <Link href="/admin/users" className="btn-secondary bg-white">
                Kelola Akun Admin & Donatur
              </Link>
            )}
            <Link href="/admin/campaigns" className="btn-secondary bg-white">
              Campaign & Donasi
            </Link>
            <Link href="/admin/allocations" className="btn-secondary bg-white">
              Penyaluran Dana
            </Link>
          </div>
        </div>
      )}

      <section className="mt-10 rounded-2xl border bg-white p-6">
        <h2 className="text-xl font-bold">Riwayat Donasi</h2>
        <div className="mt-5 space-y-3">
          {donations.map((donation) => (
            <div
              key={donation.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0"
            >
              <div>
                <p className="font-semibold">{donation.campaign.title}</p>
                <p className="text-xs text-slate-500">
                  {donation.donationNumber} · {donation.status}
                </p>
              </div>
              <p className="font-bold">{rupiah(donation.amount)}</p>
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
