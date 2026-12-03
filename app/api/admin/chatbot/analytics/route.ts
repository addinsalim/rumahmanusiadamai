import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import { getChatbotAnalytics } from "@/lib/chatbot/analytics";

export const dynamic = "force-dynamic";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

export async function GET(request: Request) {
  try {
    await requireAnyRole([...ALLOWED]);
    const url = new URL(request.url);
    const days = Number(url.searchParams.get("days")) || 30;
    const data = await getChatbotAnalytics(days);
    return NextResponse.json(data);
  } catch (error) {
    return errorResponse(error);
  }
}
