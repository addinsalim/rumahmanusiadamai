import crypto from "node:crypto";

export const LOCAL_EMBEDDING_DIM = 384;
export const LOCAL_EMBEDDING_MODEL = "local-hybrid-384";

export function sha256(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

export function normalizeTextForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const stopWords = new Set([
    "dan", "atau", "yang", "di", "ke", "dari", "untuk", "pada", "dengan", "adalah",
    "ini", "itu", "ada", "saya", "kami", "kita", "anda", "the", "a", "an", "is",
    "are", "in", "on", "at", "to", "for", "of", "and", "or", "with", "what", "how"
  ]);
  return normalizeTextForSearch(text)
    .split(" ")
    .filter((w) => (w.length >= 2 || /^\d+$/.test(w)) && !stopWords.has(w));
}

/**
 * Memecah teks panjang menjadi chunk yang rapi (menghindari pemotongan tengah kalimat).
 */
export function chunkText(
  rawText: string,
  maxChars = 700,
  overlapChars = 120
): { index: number; content: string; contentHash: string; tokenCount: number }[] {
  const clean = rawText.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];

  const paragraphs = clean.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;

    if ((current + "\n\n" + p).trim().length <= maxChars) {
      current = current ? `${current}\n\n${p}` : p;
    } else {
      if (current) {
        chunks.push(current);
      }
      if (p.length <= maxChars) {
        // Ambil overlap pada batas kata/kalimat agar tidak memotong kata di tengah
        const rawTail = current.slice(-overlapChars);
        const firstSpace = rawTail.indexOf(" ");
        const tail = firstSpace >= 0 ? rawTail.slice(firstSpace + 1).trim() : "";
        current = tail && tail.length + p.length + 2 <= maxChars ? `${tail}\n\n${p}` : p;
      } else {
        // Pecah paragraf sangat panjang per kalimat
        const sentences = p.split(/(?<=[.!?])\s+/);
        let sub = "";
        for (const s of sentences) {
          if ((sub + " " + s).trim().length <= maxChars) {
            sub = sub ? `${sub} ${s}` : s;
          } else {
            if (sub) chunks.push(sub);
            sub = s.slice(0, maxChars);
          }
        }
        current = sub;
      }
    }
  }
  if (current) chunks.push(current);

  return chunks.map((content, index) => ({
    index,
    content,
    contentHash: sha256(content),
    tokenCount: Math.ceil(content.length / 4)
  }));
}

function hashFeature(feature: string, seed = 0): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < feature.length; i++) {
    h ^= feature.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Vector lokal L2-normalized berbasis token kata + karakter 3-gram (384 dimensi)
 * sebagai fallback cepat ketika API Embedding eksternal belum dikonfigurasi.
 */
export function generateLocalVector(text: string): number[] {
  const vec = new Array<number>(LOCAL_EMBEDDING_DIM).fill(0);
  const words = tokenize(text);

  for (const w of words) {
    const idx = hashFeature(`w:${w}`, 1) % LOCAL_EMBEDDING_DIM;
    const sign = hashFeature(`s:${w}`, 2) % 2 === 0 ? 1 : -1;
    vec[idx] += sign * 2.0;

    // Trigram untuk kemiripan morfologi/typo Indonesia-Inggris
    const padded = `^${w}$`;
    for (let i = 0; i <= padded.length - 3; i++) {
      const gram = padded.slice(i, i + 3);
      const gIdx = hashFeature(`g:${gram}`, 3) % LOCAL_EMBEDDING_DIM;
      const gSign = hashFeature(`gs:${gram}`, 4) % 2 === 0 ? 1 : -1;
      vec[gIdx] += gSign * 0.7;
    }
  }

  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] /= norm;
  }
  return vec;
}

export async function generateEmbedding(
  text: string,
  preferredProvider: "GEMINI" | "OPENAI" = "GEMINI"
): Promise<{ vector: number[]; model: string }> {
  const trimmed = text.trim().slice(0, 6000);

  if (preferredProvider === "GEMINI" && process.env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(
          process.env.GEMINI_API_KEY
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "models/text-embedding-004",
            content: { parts: [{ text: trimmed }] }
          }),
          signal: AbortSignal.timeout(8000)
        }
      );
      if (res.ok) {
        const json = await res.json();
        const values = json?.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          return { vector: values, model: "gemini-text-embedding-004" };
        }
      }
    } catch (e) {
      console.warn("[CHATBOT EMBEDDING] Gemini fallback to local:", e);
    }
  }

  if (preferredProvider === "OPENAI" && process.env.OPENAI_API_KEY) {
    try {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: trimmed
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const json = await res.json();
        const values = json?.data?.[0]?.embedding;
        if (Array.isArray(values) && values.length > 0) {
          return { vector: values, model: "openai-text-embedding-3-small" };
        }
      }
    } catch (e) {
      console.warn("[CHATBOT EMBEDDING] OpenAI fallback to local:", e);
    }
  }

  return {
    vector: generateLocalVector(trimmed),
    model: LOCAL_EMBEDDING_MODEL
  };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : Math.max(0, dot / denom);
}

export function lexicalOverlapScore(query: string, documentText: string): number {
  const qTokens = Array.from(new Set(tokenize(query)));
  if (qTokens.length === 0) return 0;
  const docNorm = normalizeTextForSearch(documentText);
  const docTokens = new Set(tokenize(documentText));

  let matched = 0;
  for (const qt of qTokens) {
    if (docTokens.has(qt)) {
      matched += 1.0;
    } else if (qt.length >= 4 && docNorm.includes(qt)) {
      matched += 0.65;
    }
  }
  return Math.min(1, matched / qTokens.length);
}
