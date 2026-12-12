import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAdminRoles } from "@/lib/auth-helpers";
import { AdminSidebar } from "@/components/admin-sidebar";
import { LogoutButton } from "@/components/logout-button";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const roles = session.user.roles ?? [];
  if (!isAdminRoles(roles)) redirect("/dashboard");

  const [pendingDonations, pendingAllocations, waitingChatbot, programDocs, orgMembers] =
    await Promise.all([
      prisma.donation.count({ where: { status: "PENDING_PAYMENT" } }),
      prisma.allocation.count({ where: { status: "PENDING" } }),
      prisma.chatbotConversation.count({ where: { status: "WAITING_FOR_ADMIN" } }),
      prisma.programDocumentation.count(),
      prisma.organizationMember.count({ where: { isActive: true } })
    ]);

  return (
    <div className="min-h-screen bg-slate-50/70 flex flex-col">
      {/* Header Khusus Portal Admin (Terpisah dari Website Utama) */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/admin" className="flex items-center gap-2 shrink-0">
              <Image
                src="/logo.png"
                alt="Yayasan Rumah Manusia Damai"
                width={150}
                height={38}
                className="h-8 w-auto object-contain sm:h-9"
                priority
              />
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-brand-mint px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-green border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-green" />
              Portal Admin
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-brand-green hover:text-brand-green transition"
            >
              <span>Buka Website Publik</span>
              <span>↗</span>
            </a>
            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green transition"
            >
              <span>⚙️</span>
              <span className="hidden sm:inline">Akun Saya</span>
            </Link>
            <LogoutButton className="rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50" />
          </div>
        </div>
      </header>

      <div className="flex-1 lg:flex">
        <AdminSidebar
          userName={session.user.name || "Admin RMD"}
          roles={roles}
          counts={{
            pendingDonations,
            pendingAllocations,
            waitingChatbot,
            programDocs,
            orgMembers
          }}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
