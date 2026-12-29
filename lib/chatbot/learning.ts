import { prisma } from "@/lib/prisma";
import { syncWebsiteKnowledge } from "@/lib/chatbot/crawler";
import {
  type PythonLearnedState,
  type PythonLearnResponse,
  runPythonLearn
} from "@/lib/chatbot/python-bridge";

const LEARNING_EVENT_TYPE = "PYTHON_LEARNING_STATE";

export async function getLatestPythonLearningState(): Promise<PythonLearnedState> {
  const latest = await prisma.chatbotAnalyticsEvent.findFirst({
    where: { eventType: LEARNING_EVENT_TYPE },
    orderBy: { createdAt: "desc" }
  });

  if (!latest?.metadataJson || typeof latest.metadataJson !== "object") {
    return {};
  }
  return latest.metadataJson as unknown as PythonLearnedState;
}

export async function executePythonSelfLearning(params?: {
  actorUserId?: string;
  requestOrigin?: string;
  syncDbFirst?: boolean;
}): Promise<{
  learnedQACount: number;
  rejectedStats: Record<string, number>;
  learningState: PythonLearnResponse["learningState"];
  learnedAt: string;
  engine: string;
}> {
  // 1. Pastikan pengetahuan website & database (program, campaign, pengurus, CMS, transparansi) up-to-date
  if (params?.syncDbFirst) {
    await syncWebsiteKnowledge(params.actorUserId, false);
  } else {
    const activeCount = await prisma.chatbotKnowledgeSource.count({ where: { isActive: true } });
    if (activeCount === 0) {
      await syncWebsiteKnowledge(params?.actorUserId, false);
    }
  }

  // 2. Muat pesan donatur, balasan admin, feedback, chunk aktif, dan state pembelajaran sebelumnya
  const [recentMessages, activeChunks, previousState] = await Promise.all([
    prisma.chatbotMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 400,
      include: { feedback: { select: { rating: true } } }
    }),
    prisma.chatbotKnowledgeChunk.findMany({
      where: { isActive: true, source: { isActive: true } },
      select: { id: true, sourceId: true, content: true, embeddingJson: true }
    }),
    getLatestPythonLearningState()
  ]);

  const orderedMsgs = [...recentMessages].reverse().map((m) => ({
    conversationId: m.conversationId,
    senderType: m.senderType,
    content: m.content,
    isUnanswered: m.isUnanswered,
    confidenceScore: m.confidenceScore,
    feedbackRating: m.feedback?.rating ?? null,
    citations: Array.isArray(m.citationsJson) ? m.citationsJson : [],
    createdAt: m.createdAt.toISOString()
  }));

  const learned = await runPythonLearn({
    messages: orderedMsgs,
    existingChunks: activeChunks.map((c) => ({
      id: c.id,
      sourceId: c.sourceId,
      content: c.content,
      embedding: c.embeddingJson
    })),
    previousState,
    requestOrigin: params?.requestOrigin
  });

  // 3. Simpan Q&A terverifikasi hasil belajar mandiri Python ke database RAG
  let persistedCount = 0;
  for (const qa of learned.learnedQAs) {
    const existingByHash = await prisma.chatbotKnowledgeSource.findFirst({
      where: { contentHash: qa.contentHash }
    });
    if (existingByHash) continue;

    const createdSource = await prisma.chatbotKnowledgeSource.create({
      data: {
        title: qa.title,
        sourceType: "FAQ",
        sourceUrl: qa.sourceUrl,
        rawContent: qa.rawContent,
        contentHash: qa.contentHash,
        isActive: true,
        indexStatus: "INDEXED",
        chunkCount: 1,
        lastIndexedAt: new Date(),
        createdBy: params?.actorUserId ?? null
      }
    });

    await prisma.chatbotKnowledgeChunk.create({
      data: {
        sourceId: createdSource.id,
        chunkIndex: 0,
        content: qa.chunkContent,
        contentHash: qa.contentHash,
        embeddingJson: qa.embedding as any,
        embeddingModel: qa.embeddingModel,
        tokenCount: qa.tokenCount,
        metadataJson: {
          title: qa.title,
          sourceUrl: qa.sourceUrl,
          sourceType: "FAQ",
          learnedOrigin: qa.origin
        },
        isActive: true
      }
    });
    persistedCount += 1;
  }

  // 4. Simpan state pembelajaran terbaru (alias donatur, bobot feedback sumber, cluster belum terjawab)
  const snapshot: PythonLearnedState = {
    ...learned.learningState,
    learnedAt: learned.learnedAt
  };

  await prisma.chatbotAnalyticsEvent.create({
    data: {
      eventType: LEARNING_EVENT_TYPE,
      queryText: `learned=${persistedCount},aliases=${learned.learningState.stats.aliasCount}`,
      metadataJson: snapshot as any
    }
  });

  return {
    learnedQACount: persistedCount,
    rejectedStats: learned.rejectedStats,
    learningState: learned.learningState,
    learnedAt: learned.learnedAt,
    engine: learned.engine
  };
}
