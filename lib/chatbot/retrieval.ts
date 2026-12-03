import { prisma } from "@/lib/prisma";
import {
  cosineSimilarity,
  generateEmbedding,
  generateLocalVector,
  lexicalOverlapScore,
  LOCAL_EMBEDDING_MODEL
} from "@/lib/chatbot/embeddings";
import { syncWebsiteKnowledge } from "@/lib/chatbot/crawler";

export interface RetrievedCitation {
  sourceId: string;
  sourceTitle: string;
  sourceUrl: string | null;
  sourceType: string;
  score: number;
}

export interface RetrievedChunk {
  id: string;
  sourceId: string;
  sourceTitle: string;
  sourceUrl: string | null;
  sourceType: string;
  content: string;
  score: number;
}

export async function retrieveRelevantContext(
  query: string,
  topK = 5
): Promise<{
  chunks: RetrievedChunk[];
  citations: RetrievedCitation[];
  maxConfidence: number;
}> {
  // Pastikan knowledge base tidak kosong pada pemakaian pertama
  const activeSourceCount = await prisma.chatbotKnowledgeSource.count({
    where: { isActive: true }
  });
  if (activeSourceCount === 0) {
    await syncWebsiteKnowledge(undefined, false);
  }

  const setting = await prisma.chatbotSetting.findUnique({ where: { id: "default" } });
  const provider = setting?.aiProvider ?? "GEMINI";

  const chunks = await prisma.chatbotKnowledgeChunk.findMany({
    where: {
      isActive: true,
      source: { isActive: true, indexStatus: "INDEXED" }
    },
    include: {
      source: {
        select: { id: true, title: true, sourceUrl: true, sourceType: true }
      }
    }
  });

  if (chunks.length === 0) {
    return { chunks: [], citations: [], maxConfidence: 0 };
  }

  const localQueryVec = generateLocalVector(query);
  let externalQueryVec: { vector: number[]; model: string } | null = null;
  const hasExternalChunk = chunks.some((c) => c.embeddingModel !== LOCAL_EMBEDDING_MODEL);
  if (hasExternalChunk) {
    externalQueryVec = await generateEmbedding(query, provider);
  }

  const scored: RetrievedChunk[] = chunks.map((chunk) => {
    const storedVec = Array.isArray(chunk.embeddingJson)
      ? (chunk.embeddingJson as number[])
      : [];

    let vecScore = 0;
    if (
      externalQueryVec &&
      chunk.embeddingModel === externalQueryVec.model &&
      storedVec.length === externalQueryVec.vector.length
    ) {
      vecScore = cosineSimilarity(externalQueryVec.vector, storedVec);
    } else if (storedVec.length === localQueryVec.length) {
      vecScore = cosineSimilarity(localQueryVec, storedVec);
    }

    const lexScore = lexicalOverlapScore(query, `${chunk.source.title} ${chunk.content}`);
    // Hybrid ranking: gabungkan kemiripan vektor semantik dan pencocokan kata kunci
    const combinedScore = Math.min(1, vecScore * 0.58 + lexScore * 0.42);

    return {
      id: chunk.id,
      sourceId: chunk.source.id,
      sourceTitle: chunk.source.title,
      sourceUrl: chunk.source.sourceUrl,
      sourceType: chunk.source.sourceType,
      content: chunk.content,
      score: Number(combinedScore.toFixed(4))
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const relevant = scored.filter((item) => item.score >= 0.16).slice(0, topK);
  const maxConfidence = scored[0]?.score ?? 0;

  // Deduplikasi sumber referensi untuk ditampilkan di UI
  const citationMap = new Map<string, RetrievedCitation>();
  for (const item of relevant) {
    if (!citationMap.has(item.sourceId)) {
      citationMap.set(item.sourceId, {
        sourceId: item.sourceId,
        sourceTitle: item.sourceTitle,
        sourceUrl: item.sourceUrl,
        sourceType: item.sourceType,
        score: item.score
      });
    }
  }

  return {
    chunks: relevant,
    citations: Array.from(citationMap.values()),
    maxConfidence
  };
}
