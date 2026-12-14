export default function AdminLoading() {
  return (
    <main aria-busy="true" aria-label="Memuat Portal Admin" className="container-page py-8 sm:py-10 space-y-6">
      {/* Header Judul Halaman & Tombol Aksi */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-green" />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-widest text-brand-green/80">
              Memuat Data Portal Admin...
            </span>
          </div>
          <div className="skeleton-shimmer h-8 w-64 sm:w-80 rounded-2xl" />
          <div className="skeleton-shimmer h-4 w-72 sm:w-96 rounded-xl" />
        </div>
        <div className="skeleton-shimmer-mint h-10 w-44 rounded-full" />
      </div>

      {/* Ringkasan KPI Admin */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="skeleton-shimmer h-3.5 w-24 rounded-full" />
              <div className="skeleton-shimmer-mint h-8 w-8 rounded-xl" />
            </div>
            <div className="skeleton-shimmer h-7 w-28 rounded-xl" />
            <div className="skeleton-shimmer h-3 w-36 rounded-full" />
          </div>
        ))}
      </div>

      {/* Toolbar Filter & Daftar Tabel */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 space-y-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="skeleton-shimmer h-10 w-64 rounded-xl" />
          <div className="flex gap-2">
            <div className="skeleton-shimmer h-9 w-24 rounded-full" />
            <div className="skeleton-shimmer h-9 w-24 rounded-full" />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/50 p-4"
            >
              <div className="flex items-center gap-3 min-w-[200px]">
                <div className="skeleton-shimmer-mint h-10 w-10 rounded-full shrink-0" />
                <div className="space-y-2">
                  <div className="skeleton-shimmer h-4 w-40 rounded-lg" />
                  <div className="skeleton-shimmer h-3 w-28 rounded-lg" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="skeleton-shimmer-mint h-6 w-20 rounded-full" />
                <div className="skeleton-shimmer h-8 w-24 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
