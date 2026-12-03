import Link from "next/link";

export default function NotFound() {
  return (
    <main className="container-page grid min-h-[65vh] place-items-center py-16">
      <div className="max-w-md text-center space-y-4 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-block rounded-full bg-brand-mint px-4 py-1 text-xs font-bold uppercase tracking-widest text-brand-green">
          Halaman Tidak Ditemukan (404)
        </span>
        <h1 className="text-3xl font-black text-slate-900">Maaf, Halaman Tidak Tersedia</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Tautan yang Anda tuju mungkin sudah dipindahkan atau alamat URL-nya kurang tepat.
        </p>
        <div className="pt-2">
          <Link href="/" className="btn-primary">
            &larr; Kembali ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
