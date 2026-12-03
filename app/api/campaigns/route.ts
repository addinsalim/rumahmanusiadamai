import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCollectedAmountMap } from "@/lib/campaigns";

export async function GET() {
  const campaigns = await prisma.campaign.findMany({
    where: { status: "PUBLISHED" },
    include: {
      pillar: true,
      policies: { where: { isActive: true }, take: 1, orderBy: { version: "desc" } }
    },
    orderBy: { publishedAt: "desc" }
  });
  const collectedMap = await getCollectedAmountMap(campaigns.map((c) => c.id));

  const data = campaigns.map((campaign) => ({
    id: campaign.id,
    title: campaign.title,
    slug: campaign.slug,
    shortDescription: campaign.shortDescription,
    description: campaign.description,
    targetAmount: campaign.targetAmount.toString(),
    pillar: campaign.pillar.name,
    coverImage: campaign.coverImage,
    policy: campaign.policies[0]
      ? {
          title: campaign.policies[0].policyTitle,
          description: campaign.policies[0].policyDescription,
          version: campaign.policies[0].version
        }
      : null,
    collectedAmount: (collectedMap.get(campaign.id) ?? 0n).toString()
  }));

  return NextResponse.json({ campaigns: data });
}
