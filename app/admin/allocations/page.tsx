import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { AllocationActions } from "@/components/allocation-actions";
import { AllocationCreateForm } from "@/components/allocation-create-form";

export const dynamic = "force-dynamic";

export default async function AllocationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const roles = session.user.roles ?? [];
  const allowed = ["CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"];
  if (!allowed.some((role) => roles.includes(role))) redirect("/dashboard");

  const canApprove = roles.some((role) => ["FINANCE_ADMIN", "SUPER_ADMIN"].includes(role));

  const [allocations, campaigns] = await Promise.all([
    prisma.allocation.findMany({
      include: {
        campaign: true,
        requester: { select: { id: true, name: true } },
        approvalEvent: { include: { reviewer: { select: { name: true } } } }
      },
      orderBy: { requestedAt: "desc" }
    }),
    prisma.campaign.findMany({
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" }
    })
  ]);

  return (
    <main className="container-page py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-green">
            Administrasi Keuangan
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            Pengajuan & Persetujuan Penyaluran Dana
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Satu persetujuan sah dari Admin Keuangan atau Super Admin (bukan pemohon sendiri) sudah cukup.
          </p>
        </div>
        <Link href="/admin" className="btn-secondary">
          &larr; Kembali ke Panel Admin
        </Link>
      </div>

      <AllocationCreateForm campaigns={campaigns} />

      <div className="space-y-4">
        {allocations.map((item) => (
          <article key={item.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">
                  {item.allocationNumber} · {item.campaign.title}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">{rupiah(item.amount)}</h2>
              </div>
              <span
                className={`h-fit rounded-full px-3 py-1 text-xs font-bold ${
                  item.status === "APPROVED"
                    ? "bg-emerald-50 text-emerald-700"
                    : item.status === "REJECTED"
                    ? "bg-rose-50 text-rose-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {item.status}
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-600">{item.purpose}</p>
            <p className="mt-2 text-xs text-slate-400">Pemohon: {item.requester.name}</p>
            {item.approvalEvent && (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                Keputusan: <strong>{item.approvalEvent.decision}</strong> oleh{" "}
                {item.approvalEvent.reviewer.name}. {item.approvalEvent.note}
              </p>
            )}
            {canApprove && item.status === "PENDING" && item.requestedBy !== session.user.id && (
              <AllocationActions id={item.id} />
            )}
            {canApprove && item.status === "PENDING" && item.requestedBy === session.user.id && (
              <p className="mt-3 text-xs font-medium text-amber-700">
                Anda adalah pemohon dan tidak dapat memutuskan pengajuan ini (aturan pemisahan wewenang).
              </p>
            )}
          </article>
        ))}
        {allocations.length === 0 && (
          <p className="rounded-2xl border bg-white p-6 text-slate-500">
            Belum ada pengajuan penyaluran.
          </p>
        )}
      </div>
    </main>
  );
}
