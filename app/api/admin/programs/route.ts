import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAnyRole } from "@/lib/rbac";
import { errorResponse } from "@/lib/http";

const createDocSchema = z.object({
  pillarId: z.string().uuid("Pilih pilar program yang valid"),
  title: z.string().trim().min(4, "Judul kegiatan minimal 4 karakter").max(200),
  activityDate: z.string().trim().min(3, "Tanggal/periode kegiatan wajib diisi").max(60),
  location: z.string().trim().min(3, "Lokasi kegiatan wajib diisi").max(180),
  summary: z.string().trim().min(10, "Ringkasan kegiatan minimal 10 karakter").max(3000),
  metric: z.string().trim().min(2, "Capaian/metrik wajib diisi").max(120),
  tag: z.string().trim().min(2, "Kategori/tag wajib diisi").max(80),
  imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
  isPublished: z.boolean().default(true)
});

const patchPillarSchema = z.object({
  id: z.string().uuid("ID pilar tidak valid"),
  name: z.string().trim().min(3, "Nama pilar minimal 3 karakter").max(150),
  description: z.string().trim().max(2000).optional().nullable(),
  isActive: z.boolean()
});

export async function GET() {
  try {
    await requireAnyRole(["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "FINANCE_ADMIN", "SUPER_ADMIN"]);
    const [pillars, docs] = await Promise.all([
      prisma.pillar.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.programDocumentation.findMany({
        include: { pillar: { select: { name: true, slug: true } } },
        orderBy: { createdAt: "desc" }
      })
    ]);

    return NextResponse.json({
      pillars,
      documentations: docs.map((d) => ({
        ...d,
        pillarName: d.pillar.name,
        pillarSlug: d.pillar.slug,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString()
      }))
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAnyRole([
      "CONTENT_ADMIN",
      "CAMPAIGN_ADMIN",
      "FINANCE_ADMIN",
      "SUPER_ADMIN"
    ]);
    const body = await request.json();
    const parsed = createDocSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data dokumentasi kegiatan tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const pillar = await prisma.pillar.findUnique({ where: { id: input.pillarId } });
    if (!pillar) {
      return NextResponse.json({ error: "Pilar program tidak ditemukan." }, { status: 404 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const doc = await tx.programDocumentation.create({
        data: {
          pillarId: input.pillarId,
          title: input.title,
          activityDate: input.activityDate,
          location: input.location,
          summary: input.summary,
          metric: input.metric,
          tag: input.tag,
          imageUrl: input.imageUrl || null,
          isPublished: input.isPublished,
          createdBy: actor.id
        }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "PROGRAM_DOC_CREATED",
          entityType: "ProgramDocumentation",
          entityId: doc.id,
          newValues: {
            pillarSlug: pillar.slug,
            title: doc.title,
            metric: doc.metric,
            isPublished: doc.isPublished
          }
        }
      });

      return doc;
    });

    return NextResponse.json(
      { message: "Capaian & dokumentasi kegiatan berhasil disimpan.", id: created.id },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireAnyRole(["CONTENT_ADMIN", "CAMPAIGN_ADMIN", "SUPER_ADMIN"]);
    const body = await request.json();
    const parsed = patchPillarSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data pilar tidak valid." },
        { status: 400 }
      );
    }

    const { id, name, description, isActive } = parsed.data;
    const existing = await prisma.pillar.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Pilar tidak ditemukan." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.pillar.update({
        where: { id },
        data: { name, description: description || null, isActive }
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: "PILLAR_UPDATED",
          entityType: "Pillar",
          entityId: id,
          oldValues: { name: existing.name, isActive: existing.isActive },
          newValues: { name, isActive }
        }
      });
    });

    return NextResponse.json({ message: "Pengaturan pilar program berhasil diperbarui." });
  } catch (error) {
    return errorResponse(error);
  }
}
