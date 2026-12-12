export default function AdminLoading() {
  return (
    <main className="container-page py-10 space-y-8 animate-pulse">
      <div className="space-y-3">
        <div className="h-4 w-44 rounded-full bg-brand-mint/70" />
        <div className="h-8 w-72 rounded-2xl bg-slate-200" />
        <div className="h-4 w-96 max-w-full rounded-xl bg-slate-100" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3"
          >
            <div className="h-3 w-28 rounded-full bg-slate-200" />
            <div className="h-7 w-32 rounded-xl bg-slate-200" />
            <div className="h-3 w-24 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
        <div className="h-6 w-56 rounded-xl bg-slate-200" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
      </div>
    </main>
  );
}
