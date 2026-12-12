import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

const ADMIN_ROLES = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"];

export default async function AdminHomePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const roles = session.user.roles ?? [];
  const isAdmin = roles.some((r) => ADMIN_ROLES.includes(r));
  if (!isAdmin) redirect("/dashboard");

  const isSuperAdmin = roles.includes("SUPER_ADMIN");
  const canManageCampaign = roles.some((r) =>
    ["CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"].includes(r)
  );
  const canManageFinance = roles.some((r) => ["FINANCE_ADMIN", "SUPER_ADMIN"].includes(r));
  const canManageContent = roles.some((r) =>
    ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "SUPER_ADMIN"].includes(r)
  );

  const [
    adminRecord,
    paidAgg,
    disbursedAgg,
    pendingDonationCount,
    pendingAllocationCount,
    publishedCampaignCount,
    programDocCount,
    userCount,
    waitingChatbotCount,
    recentLogs
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.donation.aggregate({ where: { status: "PAID" }, _sum: { amount: true }, _count: true }),
    prisma.disbursement.aggregate({
      where: { status: "COMPLETED" },
      _sum: { amount: true },
      _count: true
    }),
    prisma.donation.count({ where: { status: "PENDING_PAYMENT" } }),
    prisma.allocation.count({ where: { status: "PENDING" } }),
    prisma.campaign.count({ where: { status: "PUBLISHED" } }),
    prisma.programDocumentation.count(),
    prisma.user.count(),
    prisma.chatbotConversation.count({ where: { status: "WAITING_FOR_ADMIN" } }),
    prisma.auditLog.findMany({
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 8
    })
  ]);

  const totalPaid = paidAgg._sum.amount ?? 0n;
  const totalDisbursed = disbursedAgg._sum.amount ?? 0n;
  const balanceRemaining = totalPaid > totalDisbursed ? totalPaid - totalDisbursed : 0n;

  return (
    <main className="container-page py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Administrasi Yayasan Rumah Manusia Damai
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Panel Kontrol Admin</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>
              Masuk sebagai <strong>{adminRecord?.name || session.user.name}</strong>
            </span>
            <span>•</span>
            {roles.map((r) => (
              <span
                key={r}
                className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-brand-green border border-emerald-200"
              >
                {r}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/cms" className="btn-secondary">
            CMS Konten Web
          </Link>
          <Link href="/admin/settings" className="btn-primary text-xs">
            Pengaturan Akun Admin
          </Link>
        </div>
      </div>

      {/* Ringkasan Keuangan & Capaian Asli (Database) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-brand-green p-6 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Total Donasi Terverifikasi
          </p>
          <p className="mt-2 text-2xl font-extrabold">{rupiah(totalPaid)}</p>
          <p className="mt-1 text-xs text-white/75">
            {paidAgg._count} lunas · {pendingDonationCount} menunggu konfirmasi
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Donasi Tersalurkan
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">{rupiah(totalDisbursed)}</p>
          <p className="mt-1 text-xs text-slate-400">
            {disbursedAgg._count} realisasi penyaluran selesai
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Saldo Program Tersedia
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{rupiah(balanceRemaining)}</p>
          <p className="mt-1 text-xs text-slate-400">
            {pendingAllocationCount} pengajuan penyaluran pending
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Campaign, Capaian &amp; Akun
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {publishedCampaignCount} / {programDocCount}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Campaign aktif · capaian kegiatan · {userCount} akun
          </p>
        </div>
      </section>

      {/* Menu Modul Admin */}
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {canManageCampaign && (
          <Link
            href="/admin/campaigns"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              CAMPAIGN &amp; DONASI
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Atur Campaign &amp; Nominal Donasi
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Buat/edit target &amp; detail campaign, catat donasi masuk manual (WA/offline), ubah nominal donasi, dan verifikasi transfer.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">
              Kelola Campaign &amp; Donasi ({pendingDonationCount} pending) &rarr;
            </p>
          </Link>
        )}

        {(canManageFinance || canManageCampaign) && (
          <Link
            href="/admin/allocations"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
              REKAP PENYALURAN
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Pengajuan &amp; Rekap Dana Tersalurkan
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Lihat rekap donasi masuk vs tersalurkan per campaign, setujui alokasi, dan catat realisasi dana yang tersalurkan.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">
              Buka Rekap Penyaluran ({pendingAllocationCount} pending) &rarr;
            </p>
          </Link>
        )}

        {canManageContent && (
          <Link
            href="/admin/programs"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-purple-50 px-3 py-1 text-xs font-bold text-purple-700">
              PILAR &amp; CAPAIAN
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Capaian &amp; Dokumentasi Program
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Atur pilar program serta tambah, ubah, atau hapus dokumentasi &amp; capaian kegiatan nyata di tiap program.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">
              Kelola Capaian Program ({programDocCount} catatan) &rarr;
            </p>
          </Link>
        )}

        {canManageContent && (
          <Link
            href="/admin/organization"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
              STRUKTUR YAYASAN
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Struktur Organisasi &amp; Pengurus
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Ubah nama, jabatan, dan foto profil para pendiri, pembina, pengawas, serta pengurus yayasan.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">
              Kelola Struktur Organisasi &rarr;
            </p>
          </Link>
        )}

        <Link
          href="/admin/chatbot"
          className="group rounded-3xl border border-emerald-200 bg-emerald-50/30 p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
        >
          <span className="inline-block rounded-xl bg-brand-green px-3 py-1 text-xs font-bold text-white">
            AI CHATBOT &amp; RAG
          </span>
          <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
            Kelola AI Chatbot &amp; Live Chat
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Balas handover pengguna, kelola Knowledge Base RAG, lihat analitik &amp; pengaturan AI.
          </p>
          <p className="mt-4 text-xs font-bold text-brand-green">
            Buka AI Chatbot ({waitingChatbotCount} menunggu admin) &rarr;
          </p>
        </Link>

        {canManageContent && (
          <Link
            href="/admin/cms"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              CMS KONTEN
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              CMS Section Website
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Ubah teks Hero, Tentang Kami, Alamat Kantor, Google Maps, Rekening, WhatsApp &amp; Footer.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">Kelola CMS Konten &rarr;</p>
          </Link>
        )}

        {isSuperAdmin && (
          <Link
            href="/admin/users"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-emerald-50 px-3 py-1 text-xs font-bold text-brand-green">
              SUPER_ADMIN
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Kelola Akun Admin &amp; Donatur
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Tambah akun pengurus admin baru, atur hak akses role, reset password, atau verifikasi akun donatur.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">Buka Manajemen Akun &rarr;</p>
          </Link>
        )}

        <Link
          href="/admin/settings"
          className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
        >
          <span className="inline-block rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            AKUN SAYA
          </span>
          <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
            Pengaturan Akun Admin
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Atur nama tampilan, nomor ponsel untuk login, dan perbarui kata sandi akun admin Anda.
          </p>
          <p className="mt-4 text-xs font-bold text-brand-green">Buka Pengaturan Akun &rarr;</p>
        </Link>
      </section>

      {/* Log Audit Aktivitas Terbaru */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">
          Riwayat Aktivitas Admin (Audit Log)
        </h2>
        <p className="mt-1 mb-5 text-sm text-slate-500">
          Catatan perubahan penting pada akun, donasi, penyaluran, campaign, CMS, struktur, dan capaian program.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {recentLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
            >
              <div>
                <p className="font-bold text-slate-800">{log.action}</p>
                <p className="text-slate-500">
                  Oleh: {log.actor?.name || log.actor?.email || "Sistem"} · {log.entityType}
                </p>
              </div>
              <span className="text-[11px] text-slate-400">
                {new Date(log.createdAt).toLocaleString("id-ID")}
              </span>
            </div>
          ))}
          {recentLogs.length === 0 && (
            <p className="text-sm text-slate-500">Belum ada aktivitas audit tercatat.</p>
          )}
        </div>
      </section>
    </main>
  );
}
