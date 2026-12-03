import { prisma } from "@/lib/prisma";

export async function recordAnalyticsEvent(params: {
  eventType: string;
  conversationId?: string;
  language?: string;
  queryText?: string;
  metadata?: Record<string, any>;
}) {
  try {
    await prisma.chatbotAnalyticsEvent.create({
      data: {
        eventType: params.eventType,
        conversationId: params.conversationId,
        language: params.language,
        queryText: params.queryText ? params.queryText.slice(0, 290) : undefined,
        metadataJson: params.metadata
      }
    });
  } catch (e) {
    console.error("[CHATBOT ANALYTICS ERROR]:", e);
  }
}

export async function getChatbotAnalytics(days = 30) {
  const safeDays = Math.min(365, Math.max(1, days));
  const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalConversations,
    totalMessages,
    uniqueUsersGroup,
    aiResolvedCount,
    handoverNeededCount,
    waitingForAdminCount,
    feedbackCounts,
    avgResponseAgg,
    dailyConversationsRaw,
    userMessagesForTop,
    unansweredMessages,
    weeklyCount,
    todayCount
  ] = await Promise.all([
    prisma.chatbotConversation.count({ where: { createdAt: { gte: since } } }),
    prisma.chatbotMessage.count({ where: { createdAt: { gte: since } } }),
    prisma.chatbotConversation.groupBy({
      by: ["visitorSessionId"],
      where: { createdAt: { gte: since } }
    }),
    prisma.chatbotConversation.count({
      where: {
        createdAt: { gte: since },
        status: { in: ["AI_ACTIVE", "RESOLVED"] },
        assignments: { none: {} }
      }
    }),
    prisma.chatbotConversation.count({
      where: {
        createdAt: { gte: since },
        OR: [
          { status: { in: ["WAITING_FOR_ADMIN", "ASSIGNED_TO_ADMIN"] } },
          { assignments: { some: {} } }
        ]
      }
    }),
    prisma.chatbotConversation.count({
      where: { status: "WAITING_FOR_ADMIN" }
    }),
    prisma.chatbotFeedback.groupBy({
      by: ["rating"],
      where: { createdAt: { gte: since } },
      _count: true
    }),
    prisma.chatbotMessage.aggregate({
      where: {
        senderType: "AI",
        createdAt: { gte: since },
        responseTimeMs: { not: null }
      },
      _avg: { responseTimeMs: true }
    }),
    prisma.chatbotConversation.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
      orderBy: { createdAt: "asc" }
    }),
    prisma.chatbotMessage.findMany({
      where: { senderType: "USER", createdAt: { gte: since } },
      select: { content: true },
      orderBy: { createdAt: "desc" },
      take: 300
    }),
    prisma.chatbotMessage.findMany({
      where: { isUnanswered: true, createdAt: { gte: since } },
      select: { id: true, content: true, createdAt: true, conversationId: true },
      orderBy: { createdAt: "desc" },
      take: 20
    }),
    prisma.chatbotConversation.count({ where: { createdAt: { gte: weekStart } } }),
    prisma.chatbotConversation.count({ where: { createdAt: { gte: todayStart } } })
  ]);

  const positiveFeedback =
    feedbackCounts.find((f) => f.rating === "POSITIVE")?._count ?? 0;
  const negativeFeedback =
    feedbackCounts.find((f) => f.rating === "NEGATIVE")?._count ?? 0;
  const totalFeedback = positiveFeedback + negativeFeedback;
  const satisfactionRate =
    totalFeedback > 0 ? Math.round((positiveFeedback / totalFeedback) * 100) : null;

  // Agregasi tren harian
  const dailyMap = new Map<string, number>();
  const chartDays = Math.min(safeDays, 14);
  for (let i = chartDays - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    dailyMap.set(d.toISOString().slice(0, 10), 0);
  }
  for (const row of dailyConversationsRaw) {
    const key = row.createdAt.toISOString().slice(0, 10);
    if (dailyMap.has(key)) {
      dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1);
    }
  }
  const dailyTrend = Array.from(dailyMap.entries()).map(([date, count]) => ({
    date,
    count
  }));

  // Pertanyaan paling sering diajukan
  const freqMap = new Map<string, { text: string; count: number }>();
  for (const m of userMessagesForTop) {
    const clean = m.content.trim();
    if (clean.length < 4) continue;
    const key = clean.toLowerCase();
    const prev = freqMap.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      freqMap.set(key, { text: clean, count: 1 });
    }
  }
  const topQuestions = Array.from(freqMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const aiResolutionRate =
    totalConversations > 0
      ? Math.round((aiResolvedCount / totalConversations) * 100)
      : 0;
  const handoverRate =
    totalConversations > 0
      ? Math.round((handoverNeededCount / totalConversations) * 100)
      : 0;

  return {
    periodDays: safeDays,
    totalConversations,
    todayConversations: todayCount,
    weeklyConversations: weeklyCount,
    totalMessages,
    uniqueUsers: uniqueUsersGroup.length,
    aiResolvedCount,
    handoverNeededCount,
    waitingForAdminCount,
    aiResolutionRate,
    handoverRate,
    positiveFeedback,
    negativeFeedback,
    satisfactionRate,
    avgResponseTimeMs: Math.round(avgResponseAgg._avg.responseTimeMs ?? 0),
    dailyTrend,
    topQuestions,
    unansweredQuestions: unansweredMessages.map((u) => ({
      id: u.id,
      content: u.content,
      conversationId: u.conversationId,
      createdAt: u.createdAt.toISOString()
    }))
  };
}
