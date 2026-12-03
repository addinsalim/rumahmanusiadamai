import { prisma } from "@/lib/prisma";

/**
 * Mengambil total donasi berstatus PAID per campaignId langsung menggunakan agregasi MySQL.
 */
export async function getCollectedAmountMap(campaignIds: string[]): Promise<Map<string, bigint>> {
  if (campaignIds.length === 0) return new Map();

  const grouped = await prisma.donation.groupBy({
    by: ["campaignId"],
    where: {
      campaignId: { in: campaignIds },
      status: "PAID"
    },
    _sum: { amount: true }
  });

  const map = new Map<string, bigint>();
  for (const row of grouped) {
    map.set(row.campaignId, row._sum.amount ?? 0n);
  }
  return map;
}
