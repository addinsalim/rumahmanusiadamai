import { prisma } from "@/lib/prisma";
import {
  cosineSimilarity,
  expandQuerySynonyms,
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

/**
 * Memberikan dorongan skor berbasis maksud pertanyaan agar sumber utama website
 * selalu menang di atas fragmen campaign ketika donatur menanyakan info umum.
 */
function computeIntentBoost(
  query: string,
  sourceTitle: string,
  sourceUrl: string | null,
  sourceType: string
): number {
  const q = query.toLowerCase();
  const title = sourceTitle.toLowerCase();
  const url = (sourceUrl || "").toLowerCase();
  let boost = 0;

  if (/\b(5 pilar|lima pilar|pilar program|program apa|programnya|bidang apa)\b/i.test(q)) {
    if (url === "/#program") boost += 0.35;
    if (url.startsWith("/campaign/")) boost -= 0.1;
  }

  if (/\b(rekening|norek|no rek|bsi|bank|qris|nmid|transfer|trf|tf)\b/i.test(q)) {
    if (url === "/#kontak") boost += 0.42;
    if (sourceType === "FAQ") boost += 0.16;
  }

  if (/\b(alamat|lokasi|kantor|pusat|cabang|duren sawit|pondok kelapa|maps|whatsapp|wa|email|sosmed|sosial media|medsos|instagram|ig|tiktok|youtube|yt)\b/i.test(q)) {
    if (url === "/#kontak") boost += 0.34;
  }

  if (/\b(pengurus|pembina|pengawas|ketua|sekretaris|bendahara|pendiri|organisasi)\b/i.test(q)) {
    if (url === "/#pengurus") boost += 0.35;
  }

  if (/\b(legalitas|legal|sk|kemenkumham|ahu|akta|notaris|bogor|warsyam)\b/i.test(q)) {
    if (url === "/#legalitas") boost += 0.35;
  }

  if (/\b(visi|misi|tujuan)\b/i.test(q)) {
    if (url === "/#visi-misi") boost += 0.35;
  }

  if (/\b(daftar|registrasi|register|bikin akun|login|masuk|gmail|google|otp|verifikasi|lupa password|kata sandi|reset)\b/i.test(q)) {
    if (sourceType === "FAQ") boost += 0.35;
  }

  if (/\b(transparansi|laporan|dana masuk|tersalurkan|audit)\b/i.test(q)) {
    if (url === "/transparansi") boost += 0.35;
  }

  if (/\b(manahijusadat|salimpaung|tanah datar|ponpes|santri|dokumentasi|alquran|al-qur'an|quran)\b/i.test(q)) {
    if (url === "/program/wakaf-al-quran" || title.includes("wakaf al-qur")) boost += 0.28;
  }

  if (/\b(air bersih|sumur|raumah|3t)\b/i.test(q)) {
    if (url === "/program/wakaf-air-bersih" || url === "/campaign/wakaf-air-bersih-daerah-3t") boost += 0.28;
  }

  return boost;
}

export async function retrieveRelevantContext(
  query: string,
  topK = 8,
  historyContext?: string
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

  // Untuk pertanyaan lanjutan singkat, gabungkan konteks percakapan sebelumnya
  const isShortFollowUp =
    Boolean(historyContext?.trim()) &&
    (query.trim().split(/\s+/).length <= 6 ||
      /\b(itu|tersebut|nya|di sana|kesana|ke sana|target|caranya|gimana|berapa)\b/i.test(query));

  const effectiveQuery = isShortFollowUp ? `${query} ${historyContext}` : query;
  const expandedQuery = expandQuerySynonyms(effectiveQuery);

  const localQueryVec = generateLocalVector(expandedQuery);
  let externalQueryVec: { vector: number[]; model: string } | null = null;
  const hasExternalChunk = chunks.some((c) => c.embeddingModel !== LOCAL_EMBEDDING_MODEL);
  if (hasExternalChunk) {
    externalQueryVec = await generateEmbedding(effectiveQuery, provider);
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
    const intentBoost = computeIntentBoost(
      effectiveQuery,
      chunk.source.title,
      chunk.source.sourceUrl,
      chunk.source.sourceType
    );

    const combinedScore = Math.max(
      0,
      Math.min(1, vecScore * 0.45 + lexScore * 0.45 + intentBoost)
    );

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
