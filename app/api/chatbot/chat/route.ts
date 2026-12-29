import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { BACKUP_WHATSAPP_NUMBER, OFFICIAL_WHATSAPP_NUMBER } from "@/lib/constants";
import {
  checkRateLimit,
  detectLanguage,
  getChatCookieOptions,
  getClientIp,
  getOrCreateVisitorSession,
  sanitizeUserMessage
} from "@/lib/chatbot/security";
import {
  detectHandoverIntent,
  detectPromptInjectionAttempt,
  generateStreamingResponse,
  getChatbotSettings,
  getConversationalReply
} from "@/lib/chatbot/ai";
import { retrieveRelevantContext } from "@/lib/chatbot/retrieval";
import { syncWebsiteKnowledge } from "@/lib/chatbot/crawler";
import { runPythonChat } from "@/lib/chatbot/python-bridge";
import { getLatestPythonLearningState } from "@/lib/chatbot/learning";
import { recordAnalyticsEvent } from "@/lib/chatbot/analytics";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const chatSchema = z.object({
  conversationId: z.string().uuid().optional().nullable(),
  message: z.string().min(1, "Pesan tidak boleh kosong").max(2500),
  language: z.enum(["id", "en"]).optional()
});

function sseFormat(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request) {
  const startTime = Date.now();

  try {
    const [session, visitor, ip, settings] = await Promise.all([
      auth(),
      getOrCreateVisitorSession(),
      getClientIp(),
      getChatbotSettings()
    ]);

    // 1. Rate limiting per visitor session + IP
    const rate = checkRateLimit(`${visitor.visitorSessionId}:${ip}`, settings.rateLimitPerMinute);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak pesan dalam waktu singkat. Silakan tunggu ${rate.retryAfterSec} detik.`
        },
        { status: 429 }
      );
    }

    // 2. Batas harian per visitor session
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const todayMessages = await prisma.chatbotMessage.count({
      where: {
        senderType: "USER",
        createdAt: { gte: dayStart },
        conversation: { visitorSessionId: visitor.visitorSessionId }
      }
    });
    if (todayMessages >= settings.dailyMessageLimit) {
      return NextResponse.json(
        { error: `Batas penggunaan pesan harian tercapai. Silakan hubungi WhatsApp Admin Utama kami di ${OFFICIAL_WHATSAPP_NUMBER} (Cadangan: ${BACKUP_WHATSAPP_NUMBER}).` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Format pesan tidak valid." }, { status: 400 });
    }

    const cleanMessage = sanitizeUserMessage(parsed.data.message);
    if (!cleanMessage) {
      return NextResponse.json({ error: "Pesan tidak boleh kosong." }, { status: 400 });
    }

    // 3. Muat atau buat percakapan dengan verifikasi kepemilikan ketat
    let conversation = parsed.data.conversationId
      ? await prisma.chatbotConversation.findUnique({
          where: { id: parsed.data.conversationId },
          include: {
            messages: {
              orderBy: { createdAt: "desc" },
              take: 10
            }
          }
        })
      : null;

    if (conversation) {
      const ownsBySession = conversation.visitorSessionId === visitor.visitorSessionId;
      const ownsByUser = Boolean(session?.user?.id && conversation.userId === session.user.id);
      if ((!ownsBySession && !ownsByUser) || conversation.isDeletedByUser) {
        return NextResponse.json({ error: "Akses percakapan ditolak." }, { status: 403 });
      }
    }

    const detectedLang = detectLanguage(
      cleanMessage,
      (conversation?.language as "id" | "en") || parsed.data.language || "id"
    );

    if (!conversation) {
      const autoTitle = cleanMessage.slice(0, 60) + (cleanMessage.length > 60 ? "..." : "");
      conversation = await prisma.chatbotConversation.create({
        data: {
          userId: session?.user?.id ?? null,
          visitorSessionId: visitor.visitorSessionId,
          visitorName: session?.user?.name ?? null,
          visitorEmail: session?.user?.email ?? null,
          title: autoTitle,
          language: detectedLang,
          status: "AI_ACTIVE"
        },
        include: { messages: true }
      });

      await recordAnalyticsEvent({
        eventType: "CONVERSATION_STARTED",
        conversationId: conversation.id,
        language: detectedLang
      });
    } else if (conversation.title === "Percakapan Baru" || conversation.title === "New Conversation") {
      const autoTitle = cleanMessage.slice(0, 60) + (cleanMessage.length > 60 ? "..." : "");
      await prisma.chatbotConversation.update({
        where: { id: conversation.id },
        data: { title: autoTitle, language: detectedLang }
      });
    } else if (conversation.language !== detectedLang) {
      await prisma.chatbotConversation.update({
        where: { id: conversation.id },
        data: { language: detectedLang }
      });
    }

    // 4. Simpan pesan pengguna
    const userMsgRecord = await prisma.chatbotMessage.create({
      data: {
        conversationId: conversation.id,
        senderType: "USER",
        senderUserId: session?.user?.id ?? null,
        content: cleanMessage
      }
    });

    await prisma.chatbotConversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() }
    });

    await recordAnalyticsEvent({
      eventType: "MESSAGE_SENT",
      conversationId: conversation.id,
      language: detectedLang,
      queryText: cleanMessage
    });

    const convId = conversation.id;
    const convStatus = conversation.status;
    const historyChronological = [...conversation.messages].reverse();

    // 5. Jika status percakapan sudah ditangani / menunggu Admin manusia
    if (convStatus === "WAITING_FOR_ADMIN" || convStatus === "ASSIGNED_TO_ADMIN") {
      const replyText =
        detectedLang === "en"
          ? "Your message has been delivered to our human Admin team. Please wait a moment while an Admin reviews and replies directly in this chat."
          : "Pesan Anda telah diteruskan kepada tim Admin kami. Mohon menunggu sebentar, Admin akan membalas langsung di ruang percakapan ini.";

      const systemMsg = await prisma.chatbotMessage.create({
        data: {
          conversationId: convId,
          senderType: "SYSTEM",
          content: replyText,
          responseTimeMs: Date.now() - startTime
        }
      });

      const stream = new ReadableStream({
        start(controller) {
          const enc = new TextEncoder();
          controller.enqueue(
            enc.encode(
              sseFormat("meta", {
                conversationId: convId,
                userMessageId: userMsgRecord.id,
                status: convStatus,
                language: detectedLang,
                citations: []
              })
            )
          );
          controller.enqueue(enc.encode(sseFormat("token", { text: replyText })));
          controller.enqueue(
            enc.encode(
              sseFormat("done", {
                messageId: systemMsg.id,
                status: convStatus,
                citations: [],
                isUnanswered: false
              })
            )
          );
          controller.close();
        }
      });

      const res = new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive"
        }
      });
      return res;
    }

    // 6. Jalankan Mesin Chatbot Python Self-Learning & Harness (dengan fallback aman bila diperlukan)
    const requestOrigin = new URL(request.url).origin;
    const isConversationalFast = Boolean(getConversationalReply(cleanMessage, detectedLang));
    const isHandoverFast = settings.handoverEnabled && detectHandoverIntent(cleanMessage);
    const skipChunkLoad = isConversationalFast || isHandoverFast;

    let activeChunks = skipChunkLoad
      ? []
      : await prisma.chatbotKnowledgeChunk.findMany({
          where: {
            isActive: true,
            source: { isActive: true, indexStatus: "INDEXED" }
          },
          select: {
            id: true,
            content: true,
            source: {
              select: { id: true, title: true, sourceUrl: true, sourceType: true }
            }
          }
        });

    if (!skipChunkLoad && activeChunks.length === 0) {
      await syncWebsiteKnowledge(undefined, false);
      activeChunks = await prisma.chatbotKnowledgeChunk.findMany({
        where: {
          isActive: true,
          source: { isActive: true, indexStatus: "INDEXED" }
        },
        select: {
          id: true,
          content: true,
          source: {
            select: { id: true, title: true, sourceUrl: true, sourceType: true }
          }
        }
      });
    }

    const learnedState = skipChunkLoad ? {} : await getLatestPythonLearningState();

    let pythonResult: Awaited<ReturnType<typeof runPythonChat>> | null = null;
    try {
      pythonResult = await runPythonChat({
        message: cleanMessage,
        language: detectedLang,
        history: historyChronological.map((m) => ({
          senderType: m.senderType,
          content: m.content
        })),
        chunks: activeChunks.map((ch) => ({
          id: ch.id,
          sourceId: ch.source.id,
          sourceTitle: ch.source.title,
          sourceUrl: ch.source.sourceUrl,
          sourceType: ch.source.sourceType,
          content: ch.content,
          embedding: []
        })),
        learnedState,
        settings: {
          aiProvider: settings.aiProvider,
          aiModel: settings.aiModel,
          temperature: settings.temperature,
          maxTokens: settings.maxTokens,
          handoverEnabled: settings.handoverEnabled
        },
        requestOrigin
      });
    } catch (pyErr) {
      console.warn("[CHATBOT PYTHON FALLBACK]:", pyErr);
    }

    if (pythonResult) {
      const nextConvStatus = pythonResult.handoverRequested ? "WAITING_FOR_ADMIN" : convStatus;
      if (pythonResult.handoverRequested) {
        await prisma.chatbotConversation.update({
          where: { id: convId },
          data: { status: "WAITING_FOR_ADMIN" }
        });
        await recordAnalyticsEvent({
          eventType: "HANDOVER_REQUESTED",
          conversationId: convId,
          language: pythonResult.language,
          queryText: cleanMessage
        });
      }

      const responseTimeMs = Date.now() - startTime;
      const savedMsg = await prisma.chatbotMessage.create({
        data: {
          conversationId: convId,
          senderType: pythonResult.handoverRequested ? "SYSTEM" : "AI",
          content: pythonResult.answer,
          citationsJson: pythonResult.citations as any,
          confidenceScore: pythonResult.maxConfidence,
          responseTimeMs,
          tokenCount: Math.ceil(pythonResult.answer.length / 4),
          isUnanswered: pythonResult.isUnanswered
        }
      });

      await prisma.chatbotConversation.update({
        where: { id: convId },
        data: { lastMessageAt: new Date() }
      });

      if (!pythonResult.handoverRequested) {
        await recordAnalyticsEvent({
          eventType: pythonResult.isUnanswered ? "AI_UNANSWERED" : "AI_ANSWERED",
          conversationId: convId,
          language: pythonResult.language,
          queryText: cleanMessage,
          metadata: {
            confidence: pythonResult.maxConfidence,
            provider: pythonResult.usedProvider,
            responseTimeMs,
            learnedSignalsUsed: pythonResult.learnedSignalsUsed,
            blockedByHarness: pythonResult.blockedByHarness,
            harnessFlags: pythonResult.harnessFlags
          }
        });
      }

      const words = pythonResult.answer.split(/(\s+)/);
      const stream = new ReadableStream({
        async start(controller) {
          const enc = new TextEncoder();
          try {
            controller.enqueue(
              enc.encode(
                sseFormat("meta", {
                  conversationId: convId,
                  userMessageId: userMsgRecord.id,
                  status: nextConvStatus,
                  language: pythonResult.language,
                  citations: pythonResult.citations
                })
              )
            );
            for (const part of words) {
              if (request.signal?.aborted) break;
              if (part) {
                controller.enqueue(enc.encode(sseFormat("token", { text: part })));
              }
            }
            controller.enqueue(
              enc.encode(
                sseFormat("done", {
                  messageId: savedMsg.id,
                  status: nextConvStatus,
                  citations: pythonResult.citations,
                  isUnanswered: pythonResult.isUnanswered,
                  engine: pythonResult.usedProvider,
                  pythonLatencyMs: pythonResult.latencyMs,
                  learnedSignalsUsed: pythonResult.learnedSignalsUsed,
                  suggestHandover:
                    pythonResult.isUnanswered && settings.autoHandoverOnLowConfidence
                })
              )
            );
            controller.close();
          } catch (err) {
            console.error("[CHATBOT PYTHON SSE ERROR]:", err);
            controller.close();
          }
        }
      });

      const pyHeaders = new Headers({
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive"
      });
      if (visitor.cookieValueToSet) {
        const opt = getChatCookieOptions(visitor.cookieValueToSet);
        pyHeaders.append(
          "Set-Cookie",
          `${opt.name}=${opt.value}; Path=${opt.path}; Max-Age=${opt.maxAge}; HttpOnly; SameSite=Lax`
        );
      }
      return new Response(stream, { headers: pyHeaders });
    }

    // 7. Fallback TS apabila runtime Python sementara tidak terjangkau
    if (settings.handoverEnabled && detectHandoverIntent(cleanMessage)) {
      await prisma.chatbotConversation.update({
        where: { id: convId },
        data: { status: "WAITING_FOR_ADMIN" }
      });

      await recordAnalyticsEvent({
        eventType: "HANDOVER_REQUESTED",
        conversationId: convId,
        language: detectedLang,
        queryText: cleanMessage
      });

      const confirmText =
        detectedLang === "en"
          ? `Understood. I have forwarded this conversation to the Yayasan Rumah Manusia Damai Admin team (Status: **Waiting for Admin**). Our admin will join and reply here shortly.\n\nIf urgent, you can also reach our Primary WhatsApp Admin at **${OFFICIAL_WHATSAPP_NUMBER}** (Backup: **${BACKUP_WHATSAPP_NUMBER}**).`
          : `Baik, saya telah mengalihkan percakapan ini kepada tim Admin Yayasan Rumah Manusia Damai (Status: **Menunggu Admin**). Pesan Anda telah masuk ke dasbor Admin.\n\nUntuk respons cepat darurat, Anda juga dapat menghubungi WhatsApp Admin Utama di **${OFFICIAL_WHATSAPP_NUMBER}** (Cadangan: **${BACKUP_WHATSAPP_NUMBER}**).`;

      const sysMsg = await prisma.chatbotMessage.create({
        data: {
          conversationId: convId,
          senderType: "SYSTEM",
          content: confirmText,
          responseTimeMs: Date.now() - startTime
        }
      });

      const stream = new ReadableStream({
        start(controller) {
          const enc = new TextEncoder();
          controller.enqueue(
            enc.encode(
              sseFormat("meta", {
                conversationId: convId,
                userMessageId: userMsgRecord.id,
                status: "WAITING_FOR_ADMIN",
                language: detectedLang,
                citations: []
              })
            )
          );
          controller.enqueue(enc.encode(sseFormat("token", { text: confirmText })));
          controller.enqueue(
            enc.encode(
              sseFormat("done", {
                messageId: sysMsg.id,
                status: "WAITING_FOR_ADMIN",
                citations: [],
                isUnanswered: false
              })
            )
          );
          controller.close();
        }
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive"
        }
      });
    }

    if (detectPromptInjectionAttempt(cleanMessage)) {
      const guardText =
        detectedLang === "en"
          ? "I am sorry, I can only assist with questions related to Yayasan Rumah Manusia Damai, our humanitarian programs, donations, and website services."
          : "Maaf, saya hanya dapat membantu menjawab pertanyaan seputar Yayasan Rumah Manusia Damai, program kebaikan, donasi, dan layanan website kami.";

      const aiGuardMsg = await prisma.chatbotMessage.create({
        data: {
          conversationId: convId,
          senderType: "AI",
          content: guardText,
          responseTimeMs: Date.now() - startTime
        }
      });

      const stream = new ReadableStream({
        start(controller) {
          const enc = new TextEncoder();
          controller.enqueue(
            enc.encode(
              sseFormat("meta", {
                conversationId: convId,
                userMessageId: userMsgRecord.id,
                status: "AI_ACTIVE",
                language: detectedLang,
                citations: []
              })
            )
          );
          controller.enqueue(enc.encode(sseFormat("token", { text: guardText })));
          controller.enqueue(
            enc.encode(
              sseFormat("done", {
                messageId: aiGuardMsg.id,
                status: "AI_ACTIVE",
                citations: [],
                isUnanswered: false
              })
            )
          );
          controller.close();
        }
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive"
        }
      });
    }

    // 7. Jalankan RAG Semantic Retrieval & Streaming Jawaban AI (skip retrieval for greetings/thanks)
    const isConversational = Boolean(getConversationalReply(cleanMessage, detectedLang));
    const recentUserContext = historyChronological
      .filter((m) => m.senderType === "USER")
      .slice(-2)
      .map((m) => m.content)
      .join(" ");
    const rag = isConversational
      ? { chunks: [], citations: [], maxConfidence: 1 }
      : await retrieveRelevantContext(cleanMessage, 12, recentUserContext);

    const stream = new ReadableStream({
      async start(controller) {
        const enc = new TextEncoder();
        try {
          controller.enqueue(
            enc.encode(
              sseFormat("meta", {
                conversationId: convId,
                userMessageId: userMsgRecord.id,
                status: convStatus,
                language: detectedLang,
                citations: rag.citations
              })
            )
          );

          const aiResult = await generateStreamingResponse({
            userMessage: cleanMessage,
            language: detectedLang,
            history: historyChronological.map((m) => ({
              senderType: m.senderType,
              content: m.content
            })),
            contextChunks: rag.chunks,
            maxConfidence: rag.maxConfidence,
            provider: settings.aiProvider,
            model: settings.aiModel,
            temperature: settings.temperature,
            maxTokens: settings.maxTokens,
            onToken: (tokenChunk) => {
              controller.enqueue(enc.encode(sseFormat("token", { text: tokenChunk })));
            },
            signal: request.signal
          });

          const responseTimeMs = Date.now() - startTime;
          const aiMessage = await prisma.chatbotMessage.create({
            data: {
              conversationId: convId,
              senderType: "AI",
              content: aiResult.fullText,
              citationsJson: rag.citations as any,
              confidenceScore: rag.maxConfidence,
              responseTimeMs,
              tokenCount: Math.ceil(aiResult.fullText.length / 4),
              isUnanswered: aiResult.isUnanswered
            }
          });

          await prisma.chatbotConversation.update({
            where: { id: convId },
            data: { lastMessageAt: new Date() }
          });

          await recordAnalyticsEvent({
            eventType: aiResult.isUnanswered ? "AI_UNANSWERED" : "AI_ANSWERED",
            conversationId: convId,
            language: detectedLang,
            queryText: cleanMessage,
            metadata: {
              confidence: rag.maxConfidence,
              provider: aiResult.usedProvider,
              responseTimeMs
            }
          });

          controller.enqueue(
            enc.encode(
              sseFormat("done", {
                messageId: aiMessage.id,
                status: convStatus,
                citations: rag.citations,
                isUnanswered: aiResult.isUnanswered,
                suggestHandover: aiResult.isUnanswered && settings.autoHandoverOnLowConfidence
              })
            )
          );
          controller.close();
        } catch (err) {
          console.error("[CHATBOT STREAM ERROR]:", err);
          controller.enqueue(
            enc.encode(
              sseFormat("error", {
                message:
                  detectedLang === "en"
                    ? "Connection interrupted while generating response. Please try again."
                    : "Koneksi terputus saat menghasilkan jawaban. Silakan coba kirim ulang."
              })
            )
          );
          controller.close();
        }
      }
    });

    const headersObj = new Headers({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    });
    if (visitor.cookieValueToSet) {
      const opt = getChatCookieOptions(visitor.cookieValueToSet);
      headersObj.append(
        "Set-Cookie",
        `${opt.name}=${opt.value}; Path=${opt.path}; Max-Age=${opt.maxAge}; HttpOnly; SameSite=Lax`
      );
    }

    return new Response(stream, { headers: headersObj });
  } catch (error) {
    console.error("[CHATBOT CHAT POST ERROR]:", error);
    return NextResponse.json(
      { error: "Terjadi gangguan sementara pada layanan chatbot." },
      { status: 500 }
    );
  }
}
