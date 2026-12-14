import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logSecurityEvent } from "@/lib/security-log";

/** Error domain eksplisit yang aman ditampilkan pesan ringkasnya ke klien. */
export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

const KNOWN_CODES: Record<string, { status: number; message: string }> = {
  UNAUTHENTICATED: { status: 401, message: "Autentikasi diperlukan untuk mengakses layanan ini." },
  FORBIDDEN: { status: 403, message: "Anda tidak memiliki izin akses untuk tindakan ini." },
  NOT_FOUND: { status: 404, message: "Data yang diminta tidak ditemukan." },
  CONFLICT: { status: 409, message: "Permintaan berbenturan dengan status data saat ini." },
  RATE_LIMITED: { status: 429, message: "Terlalu banyak percobaan. Silakan tunggu beberapa saat." }
};

/**
 * Penanganan exception API terpusat (OWASP A10:2025):
 * tidak pernah membocorkan pesan error internal database/runtime ke klien.
 */
export function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues?.[0]?.message || "Format data masukan tidak valid." },
      { status: 400 }
    );
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json(
      { error: "Format JSON permintaan tidak valid." },
      { status: 400 }
    );
  }

  if (error instanceof Error && KNOWN_CODES[error.message]) {
    const mapped = KNOWN_CODES[error.message];
    if (mapped.status === 401 || mapped.status === 403) {
      logSecurityEvent({
        event: mapped.status === 401 ? "ACCESS_UNAUTHENTICATED" : "ACCESS_FORBIDDEN",
        severity: "WARN",
        detail: error.message
      });
    }
    return NextResponse.json({ error: mapped.message }, { status: mapped.status });
  }

  // Error tak terduga (Prisma, jaringan, runtime): catat di server saja
  console.error("[INTERNAL API ERROR]:", error);
  return NextResponse.json(
    { error: "Terjadi kesalahan sistem internal. Silakan coba beberapa saat lagi." },
    { status: 500 }
  );
}
