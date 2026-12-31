import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { z } from "zod";

const citationSchema = z.object({
  sourceId: z.string(),
  sourceTitle: z.string(),
  sourceUrl: z.string().nullable().optional(),
  sourceType: z.string(),
  score: z.number()
});

export const pythonChatResponseSchema = z.object({
  answer: z.string(),
  language: z.enum(["id", "en"]),
  citations: z.array(citationSchema),
  maxConfidence: z.number(),
  isUnanswered: z.boolean(),
  handoverRequested: z.boolean(),
  blockedByHarness: z.boolean(),
  harnessFlags: z.array(z.string()),
  usedProvider: z.string(),
  learnedSignalsUsed: z.array(z.string()),
  latencyMs: z.number()
});

export const pythonLearnResponseSchema = z.object({
  learnedAt: z.string(),
  engine: z.string(),
  learnedQAs: z.array(
    z.object({
      title: z.string(),
      sourceType: z.string(),
      sourceUrl: z.string(),
      rawContent: z.string(),
      contentHash: z.string(),
      origin: z.string(),
      language: z.string(),
      chunkContent: z.string(),
      embedding: z.array(z.number()),
      embeddingModel: z.string(),
      tokenCount: z.number()
    })
  ),
  rejectedStats: z.record(z.string(), z.number()),
  learningState: z.object({
    learnedAliases: z.record(z.string(), z.array(z.string())),
    sourceWeights: z.record(z.string(), z.number()),
    unansweredClusters: z.array(
      z.object({
        representativeQuery: z.string(),
        count: z.number(),
        examples: z.array(z.string()),
        language: z.string()
      })
    ),
    stats: z.object({
      scannedMessages: z.number(),
      qaCandidates: z.number(),
      newLearnedQAs: z.number(),
      aliasCount: z.number(),
      weightedSources: z.number(),
      openGapClusters: z.number()
    })
  })
});

export type PythonChatResponse = z.infer<typeof pythonChatResponseSchema>;
export type PythonLearnResponse = z.infer<typeof pythonLearnResponseSchema>;

export interface PythonLearnedState {
  learnedAliases?: Record<string, string[]>;
  sourceWeights?: Record<string, number>;
  unansweredClusters?: {
    representativeQuery: string;
    count: number;
    examples: string[];
    language: string;
  }[];
  stats?: {
    scannedMessages: number;
    qaCandidates: number;
    newLearnedQAs: number;
    aliasCount: number;
    weightedSources: number;
    openGapClusters: number;
  };
  learnedAt?: string;
}

const PYTHON_BIN_CANDIDATES = [
  ...(process.env.PYTHON_BIN ? [process.env.PYTHON_BIN] : []),
  ...(process.platform === "win32" ? ["python", "py"] : ["python3", "python"])
];

const bridgeCircuit = {
  failures: 0,
  openedAt: 0,
  threshold: 3,
  cooldownMs: 30_000,
  isOpen(): boolean {
    if (this.openedAt === 0) return false;
    if (Date.now() - this.openedAt >= this.cooldownMs) {
      this.failures = 0;
      this.openedAt = 0;
      return false;
    }
    return true;
  },
  recordSuccess() {
    this.failures = 0;
    this.openedAt = 0;
  },
  recordFailure() {
    this.failures += 1;
    if (this.failures >= this.threshold) {
      this.openedAt = Date.now();
    }
  }
};

export function getPythonBridgeHealth() {
  return {
    circuitOpen: bridgeCircuit.isOpen(),
    consecutiveFailures: bridgeCircuit.failures
  };
}

function signInternalPayload(rawBody: string): { timestamp: string; signature: string } {
  const secret = process.env.AUTH_SECRET || "rmd-local-dev-session-secret";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return { timestamp, signature };
}

function resolvePythonEndpointUrl(requestOrigin?: string): string | null {
  if (process.env.PYTHON_CHATBOT_URL) {
    return process.env.PYTHON_CHATBOT_URL;
  }
  if (requestOrigin && /^https?:\/\//.test(requestOrigin)) {
    const cleanOrigin = process.env.VERCEL
      ? requestOrigin.replace(/^http:\/\//i, "https://")
      : requestOrigin;
    return `${cleanOrigin.replace(/\/$/, "")}/api/chatbot_py`;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/api/chatbot_py`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}/api/chatbot_py`;
  }
  return null;
}

async function callViaHttp(
  payload: Record<string, unknown>,
  requestOrigin?: string,
  timeoutMs = 8000
): Promise<unknown> {
  const endpoint = resolvePythonEndpointUrl(requestOrigin);
  if (!endpoint) {
    throw new Error("Python serverless endpoint URL tidak tersedia.");
  }

  const rawBody = JSON.stringify(payload);
  let lastErr: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const { timestamp, signature } = signInternalPayload(rawBody);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-py-timestamp": timestamp,
          "x-py-signature": signature
        },
        body: rawBody,
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (res.ok) {
        return await res.json();
      }
      const errText = await res.text().catch(() => "");
      lastErr = new Error(`Python HTTP ${res.status}: ${errText.slice(0, 160)}`);
      if (res.status < 500) break;
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("Gagal memanggil Python HTTP endpoint.");
}

async function spawnPythonCli(
  bin: string,
  rawInput: string,
  timeoutMs = 12000
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const args = bin === "py" ? ["-3", "-m", "python_chatbot.cli"] : ["-m", "python_chatbot.cli"];
    const child = spawn(bin, args, {
      cwd: process.cwd(),
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, PYTHONUTF8: "1" }
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error(`Python CLI timeout (${timeoutMs}ms)`));
      }
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d) => {
      stdout += d;
    });
    child.stderr.on("data", (d) => {
      stderr += d;
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (code !== 0 && !stdout.trim()) {
        reject(new Error(`Python exit ${code}: ${stderr.slice(0, 200)}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error(`Invalid Python JSON output: ${stdout.slice(0, 160)}`));
      }
    });

    child.stdin.write(rawInput, "utf8");
    child.stdin.end();
  });
}

async function callPythonRaw(
  payload: Record<string, unknown>,
  options?: { requestOrigin?: string; timeoutMs?: number }
): Promise<unknown> {
  if (bridgeCircuit.isOpen()) {
    throw new Error("Python bridge circuit breaker terbuka sementara setelah kegagalan beruntun.");
  }

  const timeoutMs = options?.timeoutMs ?? 12000;
  const isServerless = Boolean(process.env.VERCEL || process.env.PYTHON_CHATBOT_URL);

  if (isServerless) {
    try {
      const res = await callViaHttp(payload, options?.requestOrigin, timeoutMs);
      bridgeCircuit.recordSuccess();
      return res;
    } catch (err) {
      bridgeCircuit.recordFailure();
      throw err;
    }
  }

  const serialized = JSON.stringify({ ...payload, runtimeMode: "python-subprocess" });
  let lastErr: unknown = null;
  for (const bin of PYTHON_BIN_CANDIDATES) {
    try {
      const res = await spawnPythonCli(bin, serialized, timeoutMs);
      bridgeCircuit.recordSuccess();
      return res;
    } catch (err) {
      lastErr = err;
    }
  }
  bridgeCircuit.recordFailure();
  throw lastErr instanceof Error ? lastErr : new Error("Python runtime tidak ditemukan.");
}

export async function runPythonChat(params: {
  message: string;
  language: "id" | "en";
  history: { senderType: string; content: string }[];
  chunks: {
    id: string;
    sourceId: string;
    sourceTitle: string;
    sourceUrl: string | null;
    sourceType: string;
    content: string;
    embedding: unknown;
  }[];
  learnedState?: PythonLearnedState;
  settings: {
    aiProvider: string;
    aiModel: string;
    temperature: number;
    maxTokens: number;
    handoverEnabled: boolean;
  };
  requestOrigin?: string;
}): Promise<PythonChatResponse> {
  const raw = await callPythonRaw(
    {
      action: "chat",
      message: params.message,
      language: params.language,
      history: params.history,
      chunks: params.chunks.map((c) => ({
        id: c.id,
        sourceId: c.sourceId,
        sourceTitle: c.sourceTitle,
        sourceUrl: c.sourceUrl,
        sourceType: c.sourceType,
        content: c.content,
        embedding: Array.isArray(c.embedding) ? c.embedding : []
      })),
      learnedState: params.learnedState ?? {},
      settings: params.settings
    },
    { requestOrigin: params.requestOrigin, timeoutMs: 12000 }
  );

  const parsed = pythonChatResponseSchema.parse(raw);
  if (!parsed.answer.trim()) {
    throw new Error("Harness contract violation: empty answer from Python engine.");
  }
  return parsed;
}

export async function runPythonLearn(params: {
  messages: {
    conversationId: string;
    senderType: string;
    content: string;
    isUnanswered: boolean;
    confidenceScore: number | null;
    feedbackRating: string | null;
    citations: unknown;
    createdAt: string;
  }[];
  existingChunks: {
    id: string;
    sourceId: string;
    content: string;
    embedding: unknown;
  }[];
  previousState?: PythonLearnedState;
  requestOrigin?: string;
}): Promise<PythonLearnResponse> {
  const raw = await callPythonRaw(
    {
      action: "learn",
      messages: params.messages,
      existingChunks: params.existingChunks.map((c) => ({
        id: c.id,
        sourceId: c.sourceId,
        content: c.content,
        embedding: Array.isArray(c.embedding) ? c.embedding : []
      })),
      previousState: params.previousState ?? {}
    },
    { requestOrigin: params.requestOrigin, timeoutMs: 20000 }
  );

  return pythonLearnResponseSchema.parse(raw);
}
