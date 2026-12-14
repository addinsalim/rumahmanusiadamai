export default function GlobalLoading() {
  return (
    <main aria-busy="true" aria-label="Memuat halaman" className="min-h-[75vh] bg-gradient-to-b from-brand-mint/35 via-white to-white">
      {/* Header sambutan elegan sambil menunggu konten dimuat */}
      <section className="container-page pt-10 pb-8">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-50" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-green" />
          </span>
          <span className="text-xs font-semibold tracking-wide text-brand-green/80">
            Menyiapkan halaman Rumah Manusia Damai...
          </span>
        </div>

        {/* Kerangka Hero / Banner Utama */}
        <div className="grid items-center gap-8 rounded-[2rem] border border-emerald-100/80 bg-white/90 p-6 shadow-xs sm:p-10 md:grid-cols-[1.1fr_.9fr]">
          <div className="space-y-4">
            <div className="skeleton-shimmer-mint h-7 w-44 rounded-full" />
            <div className="skeleton-shimmer h-10 w-5/6 rounded-2xl" />
            <div className="skeleton-shimmer h-5 w-4/5 rounded-xl" />
            <div className="flex flex-wrap gap-3 pt-2">
              <div className="skeleton-shimmer-mint h-11 w-40 rounded-full" />
              <div className="skeleton-shimmer h-11 w-32 rounded-full" />
            </div>
          </div>
          <div className="skeleton-shimmer-mint h-56 w-full rounded-[1.75rem]" />
        </div>
      </section>

      {/* Kerangka Kartu Program / Campaign */}
      <section className="container-page pb-14">
        <div className="mb-5 flex items-center justify-between">
          <div className="skeleton-shimmer h-6 w-48 rounded-xl" />
          <div className="skeleton-shimmer h-5 w-24 rounded-full" />
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="rounded-3xl border border-slate-200/80 bg-white p-6 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div className="skeleton-shimmer-mint h-11 w-11 rounded-2xl" />
                <div className="skeleton-shimmer h-5 w-20 rounded-full" />
              </div>
              <div className="skeleton-shimmer h-5 w-3/4 rounded-xl" />
              <div className="space-y-2">
                <div className="skeleton-shimmer h-3.5 w-full rounded-lg" />
                <div className="skeleton-shimmer h-3.5 w-5/6 rounded-lg" />
              </div>
              <div className="skeleton-shimmer-mint h-2 w-full rounded-full" />
              <div className="skeleton-shimmer h-10 w-full rounded-full" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
