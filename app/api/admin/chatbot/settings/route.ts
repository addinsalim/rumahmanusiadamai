import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { getChatbotSettings } from "@/lib/chatbot/ai";

export const dynamic = "force-dynamic";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

export async function GET() {
  try {
    await requireAnyRole([...ALLOWED]);
    const settings = await getChatbotSettings();

    return NextResponse.json({
      settings,
      secretsStatus: {
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        openaiConfigured: Boolean(process.env.OPENAI_API_KEY)
      }
    });
  } catch (error) {
    return errorResponse(error);
  }
}

const patchSchema = z.object({
  botName: z.string().trim().min(2).max(100),
  avatarUrl: z.string().trim().max(500).optional().nullable(),
  welcomeMessageId: z.string().trim().min(5).max(1500),
  welcomeMessageEn: z.string().trim().min(5).max(1500),
  defaultLanguage: z.enum(["auto", "id", "en"]),
  widgetColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Format warna hex tidak valid (#RRGGBB)"),
  widgetPosition: z.enum(["bottom-right", "bottom-left"]),
  aiProvider: z.enum(["GEMINI", "OPENAI"]),
  aiModel: z.string().trim().min(2).max(80),
  temperature: z.number().min(0).max(1.5),
  maxTokens: z.number().int().min(100).max(4000),
  rateLimitPerMinute: z.number().int().min(3).max(120),
  dailyMessageLimit: z.number().int().min(10).max(2000),
  handoverEnabled: z.boolean(),
  autoHandoverOnLowConfidence: z.boolean(),
  crawlAllowedPaths: z.string().trim().max(1000)
});

export async function PATCH(request: Request) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Pengaturan chatbot tidak valid." },
        { status: 400 }
      );
    }

    await getChatbotSettings();

    const updated = await prisma.chatbotSetting.update({
      where: { id: "default" },
      data: {
        ...parsed.data,
        avatarUrl: parsed.data.avatarUrl || null,
        updatedBy: actor.id
      }
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: actor.id,
        action: "CHATBOT_SETTINGS_UPDATED",
        entityType: "ChatbotSetting",
        entityId: "default",
        newValues: {
          botName: updated.botName,
          aiProvider: updated.aiProvider,
          aiModel: updated.aiModel,
          handoverEnabled: updated.handoverEnabled
        }
      }
    });

    return NextResponse.json({
      message: "Pengaturan chatbot berhasil disimpan.",
      settings: updated
    });
  } catch (error) {
    return errorResponse(error);
  }
}
