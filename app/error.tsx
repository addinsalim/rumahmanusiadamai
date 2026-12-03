"use client";

import Link from "next/link";

export default function GlobalError({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="container-page grid min-h-[65vh] place-items-center py-16">
      <div className="max-w-md text-center space-y-4 rounded-3xl border border-rose-200 bg-white p-8 shadow-sm">
        <span className="inline-block rounded-full bg-rose-50 px-4 py-1 text-xs font-bold uppercase tracking-widest text-rose-700">
          Terjadi Kendala Sementara
        </span>
        <h1 className="text-2xl font-black text-slate-900">Gagal Memuat Halaman</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Mohon maaf atas ketidaknyamanannya. Silakan muat ulang halaman atau kembali ke beranda.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button type="button" onClick={() => reset()} className="btn-primary">
            Coba Lagi
          </button>
          <Link href="/" className="btn-secondary">
            Ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
