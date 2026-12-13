import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";
import {
  CMS_SECTION_DEFS,
  getCmsSectionMeta,
  getCmsSectionsMap
} from "@/lib/cms";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

const patchSchema = z.object({
  sectionKey: z.enum(["hero", "about", "visi_misi", "contact", "transparency_banner", "footer"]),
  title: z.string().trim().min(3).max(150).optional(),
  isPublished: z.boolean().optional(),
  content: z.record(z.string(), z.string().max(5000)).optional(),
  resetToDefault: z.boolean().optional()
});

export async function GET() {
  try {
    await requireAnyRole([...ALLOWED]);
    const map = await getCmsSectionsMap();
    return NextResponse.json({
      definitions: CMS_SECTION_DEFS,
      sections: map
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireAnyRole([...ALLOWED]);
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data CMS tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const def = getCmsSectionMeta(input.sectionKey);
    if (!def) {
      return NextResponse.json({ error: "Section CMS tidak dikenali." }, { status: 404 });
    }

    const existing = await prisma.siteSection.findUnique({
      where: { sectionKey: input.sectionKey }
    });

    const sanitizedContent: Record<string, string> = { ...def.defaults };
    if (!input.resetToDefault) {
      const existingContent =
        existing?.content &&
        typeof existing.content === "object" &&
        !Array.isArray(existing.content)
          ? (existing.content as Record<string, unknown>)
          : {};

      for (const field of def.fields) {
        const incomingVal = input.content?.[field.key];
        const prevVal = existingContent[field.key];
        if (typeof incomingVal === "string" && incomingVal.trim().length > 0) {
          sanitizedContent[field.key] = incomingVal.trim();
        } else if (typeof prevVal === "string" && prevVal.trim().length > 0) {
          sanitizedContent[field.key] = prevVal;
        }
      }
    }

    const saved = await prisma.$transaction(async (tx) => {
      const record = await tx.siteSection.upsert({
        where: { sectionKey: input.sectionKey },
        update: {
          title: input.resetToDefault ? def.title : input.title ?? existing?.title ?? def.title,
          description: def.description,
          content: sanitizedContent,
          isPublished: input.isPublished ?? existing?.isPublished ?? true,
          updatedBy: actor.id
        },
        create: {
          sectionKey: input.sectionKey,
          title: input.title ?? def.title,
          description: def.description,
          content: sanitizedContent,
          isPublished: input.isPublished ?? true,
          updatedBy: actor.id
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: input.resetToDefault ? "CMS_SECTION_RESET" : "CMS_SECTION_UPDATED",
          entityType: "SiteSection",
          entityId: record.id,
          newValues: {
            sectionKey: input.sectionKey,
            isPublished: record.isPublished
          }
        }
      });

      return record;
    });

    revalidatePath("/", "layout");

    return NextResponse.json({
      message: input.resetToDefault
        ? `Konten "${def.title}" berhasil dikembalikan ke pengaturan awal.`
        : `Konten "${def.title}" berhasil diperbarui.`,
      section: saved
    });
  } catch (error) {
    return errorResponse(error);
  }
}
