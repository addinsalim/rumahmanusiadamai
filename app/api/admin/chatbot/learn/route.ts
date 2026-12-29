import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { executePythonSelfLearning, getLatestPythonLearningState } from "@/lib/chatbot/learning";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

export async function GET() {
  try {
    await requireAnyRole([...ALLOWED]);
    const [state, learnedSourcesCount] = await Promise.all([
      getLatestPythonLearningState(),
      prisma.chatbotKnowledgeSource.count({
        where: { sourceUrl: "/#learned-qa", isActive: true }
      })
    ]);

    return NextResponse.json({
      learnedSourcesCount,
      learnedAt: state.learnedAt || null,
      stats: state.stats || {
        scannedMessages: 0,
        qaCandidates: 0,
        newLearnedQAs: 0,
        aliasCount: Object.keys(state.learnedAliases || {}).length,
        weightedSources: Object.keys(state.sourceWeights || {}).length,
        openGapClusters: (state.unansweredClusters || []).length
      },
      unansweredClusters: state.unansweredClusters || [],
      topAliases: Object.entries(state.learnedAliases || {}).slice(0, 12)
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const requestOrigin = new URL(request.url).origin;
    const result = await executePythonSelfLearning({
      actorUserId: actor.id,
      requestOrigin,
      syncDbFirst: true
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: actor.id,
        action: "CHATBOT_PYTHON_SELF_LEARN",
        entityType: "ChatbotKnowledgeSource",
        entityId: "python-learner",
        newValues: {
          learnedQACount: result.learnedQACount,
          stats: result.learningState.stats,
          rejectedStats: result.rejectedStats
        }
      }
    });

    return NextResponse.json({
      message: `Pembelajaran mandiri Python selesai (+${result.learnedQACount} pengetahuan baru, ${result.learningState.stats.aliasCount} sinonim donatur, ${result.learningState.stats.openGapClusters} topik butuh jawaban).`,
      ...result
    });
  } catch (error) {
    return errorResponse(error);
  }
}
