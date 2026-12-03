import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getChatbotSettings } from "@/lib/chatbot/ai";
import { getChatCookieOptions, getOrCreateVisitorSession } from "@/lib/chatbot/security";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [settings, session, visitor] = await Promise.all([
      getChatbotSettings(),
      auth(),
      getOrCreateVisitorSession()
    ]);

    // Cek verifikasi status admin aktif secara jujur (admin yang mengirim balasan/tugas dalam 15 menit terakhir)
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
    const recentAdminActivity = await prisma.chatbotMessage.count({
      where: {
        senderType: "ADMIN",
        createdAt: { gte: fifteenMinAgo }
      }
    });

    const response = NextResponse.json({
      botName: settings.botName,
      avatarUrl: settings.avatarUrl,
      welcomeMessageId: settings.welcomeMessageId,
      welcomeMessageEn: settings.welcomeMessageEn,
      defaultLanguage: settings.defaultLanguage,
      widgetColor: settings.widgetColor,
      widgetPosition: settings.widgetPosition,
      handoverEnabled: settings.handoverEnabled,
      aiOnline: true,
      adminVerifiedOnline: recentAdminActivity > 0,
      user: session?.user
        ? { id: session.user.id, name: session.user.name, email: session.user.email }
        : null
    });

    if (visitor.cookieValueToSet) {
      response.cookies.set(getChatCookieOptions(visitor.cookieValueToSet));
    }

    return response;
  } catch (error) {
    console.error("[CHATBOT CONFIG ERROR]:", error);
    return NextResponse.json({ error: "Gagal memuat konfigurasi chatbot." }, { status: 500 });
  }
}
