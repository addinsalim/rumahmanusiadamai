import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { AppError, errorResponse } from "@/lib/http";
import { isTrustedGoogleMapsUrl, isTrustedSocialUrl } from "@/lib/security";
import {
  CMS_SECTION_DEFS,
  getCmsSectionMeta,
  getCmsSectionsMap
} from "@/lib/cms";

const ALLOWED = ["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"] as const;

const patchSchema = z.object({
  sectionKey: z.enum(["hero", "about", "legalitas", "visi_misi", "contact", "transparency_banner", "footer"]),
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
      throw new AppError("Section CMS tidak ditemukan.", 404);
    }

    if (input.sectionKey === "contact" && input.content) {
      for (const mapKey of ["mapsSearchUrl", "branchMapsSearchUrl", "mapsEmbedUrl"] as const) {
        const val = input.content[mapKey]?.trim();
        if (val && !isTrustedGoogleMapsUrl(val)) {
          throw new AppError("URL Google Maps harus menggunakan HTTPS dan domain resmi Google Maps.", 400);
        }
      }
      for (const digitsKey of ["whatsappDigits", "backupWhatsappDigits"] as const) {
        const waDigits = input.content[digitsKey]?.trim();
        if (waDigits && !/^\d{8,16}$/.test(waDigits)) {
          throw new AppError("Format nomor WhatsApp (wa.me) hanya boleh berisi 8-16 digit angka.", 400);
        }
      }
      for (const emailKey of ["officialEmail", "backupEmail"] as const) {
        const emailVal = input.content[emailKey]?.trim();
        if (emailVal && !z.string().email().safeParse(emailVal).success) {
          throw new AppError("Format email resmi yayasan tidak valid.", 400);
        }
      }
      const socialChecks: [string, "instagram" | "tiktok" | "youtube"][] = [
        ["instagramUrl", "instagram"],
        ["tiktokUrl", "tiktok"],
        ["youtubeUrl", "youtube"]
      ];
      for (const [key, platform] of socialChecks) {
        const socialVal = input.content[key]?.trim();
        if (socialVal && !isTrustedSocialUrl(socialVal, platform)) {
          throw new AppError(`URL ${platform} harus menggunakan HTTPS dan domain resmi platform terkait.`, 400);
        }
      }
    }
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
