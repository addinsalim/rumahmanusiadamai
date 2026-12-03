import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { AdminProfileForm } from "@/components/admin-profile-form";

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

  const [
    adminRecord,
    paidAgg,
    pendingDonationCount,
    pendingAllocationCount,
    publishedCampaignCount,
    userCount,
    waitingChatbotCount,
    recentLogs
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.donation.aggregate({ where: { status: "PAID" }, _sum: { amount: true }, _count: true }),
    prisma.donation.count({ where: { status: "PENDING_PAYMENT" } }),
    prisma.allocation.count({ where: { status: "PENDING" } }),
    prisma.campaign.count({ where: { status: "PUBLISHED" } }),
    prisma.user.count(),
    prisma.chatbotConversation.count({ where: { status: "WAITING_FOR_ADMIN" } }),
    prisma.auditLog.findMany({
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 8
    })
  ]);

  return (
    <main className="container-page py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Administrasi Yayasan Rumah Manusia Damai
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Panel Kontrol Admin</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Masuk sebagai <strong>{adminRecord?.name || session.user.name}</strong></span>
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
        <Link href="/dashboard" className="btn-secondary">
          &larr; Kembali ke Ruang Donatur
        </Link>
      </div>

      {/* Ringkasan Statistik */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-brand-green p-6 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Total Donasi Terverifikasi
          </p>
          <p className="mt-2 text-2xl font-extrabold">{rupiah(paidAgg._sum.amount ?? 0n)}</p>
          <p className="mt-1 text-xs text-white/75">
            {paidAgg._count} lunas · {pendingDonationCount} menunggu konfirmasi
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Campaign Aktif
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{publishedCampaignCount}</p>
          <p className="mt-1 text-xs text-slate-400">Program donasi dipublikasikan</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pengajuan Penyaluran
          </p>
          <p className="mt-2 text-2xl font-extrabold text-amber-600">{pendingAllocationCount}</p>
          <p className="mt-1 text-xs text-slate-400">Menunggu keputusan keuangan</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Akun Terdaftar
          </p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{userCount}</p>
          <p className="mt-1 text-xs text-slate-400">Donatur & pengurus admin</p>
        </div>
      </section>

      {/* Menu Modul Admin */}
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/chatbot"
          className="group rounded-3xl border border-emerald-200 bg-emerald-50/30 p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
        >
          <span className="inline-block rounded-xl bg-brand-green px-3 py-1 text-xs font-bold text-white">
            AI CHATBOT & RAG
          </span>
          <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
            Kelola AI Chatbot & Live Chat
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Balas handover pengguna, kelola Knowledge Base RAG, lihat analitik & pengaturan AI.
          </p>
          <p className="mt-4 text-xs font-bold text-brand-green">
            Buka AI Chatbot ({waitingChatbotCount} menunggu admin) &rarr;
          </p>
        </Link>

        {isSuperAdmin && (
          <Link
            href="/admin/users"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-emerald-50 px-3 py-1 text-xs font-bold text-brand-green">
              SUPER_ADMIN
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Kelola Akun Admin & Donatur
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Tambah akun pengurus admin baru, atur hak akses role, reset password, atau verifikasi akun donatur.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">Buka Manajemen Akun &rarr;</p>
          </Link>
        )}

        {canManageCampaign && (
          <Link
            href="/admin/campaigns"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              PROGRAM & DONASI
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Kelola Campaign & Konfirmasi Donasi
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Buat program donasi baru di tiap pilar dan konfirmasi pembayaran donasi transfer masuk.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">
              Buka Campaign & Donasi ({pendingDonationCount} pending) &rarr;
            </p>
          </Link>
        )}

        {(canManageFinance || canManageCampaign) && (
          <Link
            href="/admin/allocations"
            className="group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-green hover:shadow-md"
          >
            <span className="inline-block rounded-xl bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
              KEUANGAN
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900 group-hover:text-brand-green">
              Pengajuan & Penyaluran Dana
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Ajukan pencairan dana program serta tinjau dan setujui pengajuan penyaluran dana.
            </p>
            <p className="mt-4 text-xs font-bold text-brand-green">
              Buka Penyaluran ({pendingAllocationCount} pending) &rarr;
            </p>
          </Link>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pengaturan Akun Admin yang Sedang Login */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-extrabold text-slate-900">Pengaturan Akun Admin Saya</h2>
          <p className="mt-1 mb-5 text-sm text-slate-500">
            Atur nama tampilan, tambahkan nomor ponsel untuk login, atau perbarui password akun Anda secara berkala.
          </p>
          <AdminProfileForm
            initialName={adminRecord?.name || session.user.name || "Admin"}
            email={adminRecord?.email || session.user.email || ""}
            initialPhone={adminRecord?.phone || ""}
          />
        </section>

        {/* Log Audit Aktivitas Terbaru */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-extrabold text-slate-900">Riwayat Aktivitas Admin (Audit Log)</h2>
          <p className="mt-1 mb-5 text-sm text-slate-500">
            Catatan perubahan penting pada akun, donasi, campaign, dan persetujuan dana.
          </p>
          <div className="space-y-3">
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
      </div>
    </main>
  );
}
