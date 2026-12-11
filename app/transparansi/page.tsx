import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { getCollectedAmountMap, getDisbursedAmountMap } from "@/lib/campaigns";

export const dynamic = "force-dynamic";

export default async function TransparencyPage() {
  const [paid, disbursed, campaigns, recentDisbursements] = await Promise.all([
    prisma.donation.aggregate({ where: { status: "PAID" }, _sum: { amount: true }, _count: true }),
    prisma.disbursement.aggregate({
      where: { status: "COMPLETED" },
      _sum: { amount: true },
      _count: true
    }),
    prisma.campaign.findMany({
      where: { status: { in: ["PUBLISHED", "COMPLETED"] } },
      include: { pillar: true },
      orderBy: { createdAt: "desc" }
    }),
    prisma.disbursement.findMany({
      where: { status: "COMPLETED" },
      include: { allocation: { include: { campaign: { include: { pillar: true } } } } },
      orderBy: [{ disbursedAt: "desc" }, { createdAt: "desc" }],
      take: 15
    })
  ]);

  const campaignIds = campaigns.map((c) => c.id);
  const [collectedMap, disbursedMap] = await Promise.all([
    getCollectedAmountMap(campaignIds),
    getDisbursedAmountMap(campaignIds)
  ]);

  const totalPaid = paid._sum.amount ?? 0n;
  const totalDisbursed = disbursed._sum.amount ?? 0n;
  const remainingBalance = totalPaid > totalDisbursed ? totalPaid - totalDisbursed : 0n;

  return (
    <main className="container-page py-14 space-y-10">
      <div>
        <p className="text-sm font-bold uppercase tracking-widest text-brand-green">Akuntabilitas</p>
        <h1 className="mt-2 text-4xl font-extrabold text-slate-900">Pusat Transparansi</h1>
        <p className="mt-3 max-w-2xl leading-7 text-slate-500">
          Seluruh angka di bawah dihitung langsung dari data transaksi donasi terverifikasi (PAID) dan realisasi penyaluran (COMPLETED) di database. Informasi pribadi donatur dijaga kerahasiaannya.
        </p>
      </div>

      {/* Ringkasan Utama */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl bg-brand-green p-7 text-white shadow-sm">
          <p className="text-sm text-white/80">Total donasi terverifikasi</p>
          <p className="mt-2 text-3xl font-extrabold">{rupiah(totalPaid)}</p>
          <p className="mt-2 text-xs text-white/75">{paid._count} transaksi donasi lunas</p>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xs">
          <p className="text-sm text-slate-500">Total penyaluran terealisasi</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{rupiah(totalDisbursed)}</p>
          <p className="mt-2 text-xs text-slate-500">{disbursed._count} catatan penyaluran</p>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xs">
          <p className="text-sm text-slate-500">Dana menunggu penyaluran</p>
          <p className="mt-2 text-3xl font-extrabold text-brand-green">{rupiah(remainingBalance)}</p>
          <p className="mt-2 text-xs text-slate-500">Selisih donasi masuk &amp; tersalurkan</p>
        </div>
      </section>

      {/* Rekap Per Program / Campaign */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">Rekapitulasi Per Campaign Program</h2>
        <p className="mt-1 text-sm text-slate-500">
          Rincian dana masuk dan penyaluran aktual per campaign donasi.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Program / Campaign</th>
                <th className="py-3 pr-4">Pilar</th>
                <th className="py-3 pr-4">Target</th>
                <th className="py-3 pr-4">Terkumpul</th>
                <th className="py-3">Tersalurkan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {campaigns.map((c) => {
                const col = collectedMap.get(c.id) ?? 0n;
                const dis = disbursedMap.get(c.id) ?? 0n;
                return (
                  <tr key={c.id}>
                    <td className="py-3.5 pr-4 font-semibold text-slate-900">
                      <Link href={`/campaign/${c.slug}`} className="hover:text-brand-green hover:underline">
                        {c.title}
                      </Link>
                    </td>
                    <td className="py-3.5 pr-4 text-xs font-semibold text-brand-green">
                      {c.pillar.name}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-600">{rupiah(c.targetAmount)}</td>
                    <td className="py-3.5 pr-4 font-bold text-slate-900">{rupiah(col)}</td>
                    <td className="py-3.5 font-bold text-emerald-700">{rupiah(dis)}</td>
                  </tr>
                );
              })}
              {campaigns.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    Belum ada campaign program aktif.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Riwayat Penyaluran Nyata */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="text-xl font-extrabold text-slate-900">Catatan Penyaluran Terbaru</h2>
        <p className="mt-1 text-sm text-slate-500">
          Daftar realisasi penyaluran bantuan kepada penerima manfaat.
        </p>
        <div className="mt-5 space-y-3">
          {recentDisbursements.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
            >
              <div>
                <p className="text-xs font-bold text-brand-green">
                  {item.allocation.campaign.pillar.name} · {item.allocation.campaign.title}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">{rupiah(item.amount)}</p>
                <p className="mt-1 text-xs text-slate-600">{item.recipientDescription}</p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <p>{new Date(item.disbursedAt ?? item.createdAt).toLocaleDateString("id-ID")}</p>
                {item.proofUrl && (
                  <a
                    href={item.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block font-semibold text-brand-green hover:underline"
                  >
                    Lihat Bukti &rarr;
                  </a>
                )}
              </div>
            </div>
          ))}
          {recentDisbursements.length === 0 && (
            <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              Belum ada catatan penyaluran yang direalisasikan saat ini.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
