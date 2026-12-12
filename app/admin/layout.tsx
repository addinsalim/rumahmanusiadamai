import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAdminRoles } from "@/lib/auth-helpers";
import { AdminSidebar } from "@/components/admin-sidebar";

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
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70 lg:flex">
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
  );
}
