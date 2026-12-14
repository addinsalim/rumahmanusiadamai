import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { errorResponse } from "@/lib/http";

const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

function isValidAvatarValue(val: string): boolean {
  if (val.startsWith("/")) return true;
  if (DATA_IMAGE_RE.test(val)) return val.length <= 1_800_000;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const schema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(150),
  phone: z.string().trim().max(30).optional().nullable(),
  image: z.string().trim().max(1_800_000).optional().nullable()
});

export async function PATCH(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Silakan masuk ke akun Anda terlebih dahulu." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues?.[0]?.message || "Data profil tidak valid." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const { name, phone, image } = parsed.data;
    const rawPhone = (phone || "").trim();
    const cleanPhone = rawPhone ? rawPhone.replace(/[^0-9+]/g, "") : null;

    if (cleanPhone && cleanPhone.length < 8) {
      return NextResponse.json(
        { error: "Nomor telepon minimal 8 digit angka." },
        { status: 400 }
      );
    }

    if (cleanPhone) {
      const duplicatePhone = await prisma.user.findFirst({
        where: { phone: cleanPhone, id: { not: user.id } }
      });
      if (duplicatePhone) {
        return NextResponse.json(
          { error: "Nomor telepon tersebut sudah digunakan oleh akun lain." },
          { status: 409 }
        );
      }
    }

    let cleanImage: string | null = null;
    if (image && image.length > 0) {
      if (!isValidAvatarValue(image)) {
        return NextResponse.json(
          { error: "Format foto profil tidak didukung. Gunakan JPG, PNG, atau WebP." },
          { status: 400 }
        );
      }
      cleanImage = image;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name,
        phone: cleanPhone,
        image: cleanImage
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true
      }
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: user.id,
        action: "DONOR_PROFILE_UPDATED",
        entityType: "User",
        entityId: user.id,
        newValues: {
          name,
          phone: cleanPhone,
          photoUpdated: cleanImage !== user.image
        }
      }
    });

    revalidatePath("/dashboard");
    revalidatePath("/", "layout");

    return NextResponse.json({
      message: "Profil akun Anda berhasil diperbarui.",
      user: updated
    });
  } catch (error) {
    return errorResponse(error);
  }
}
