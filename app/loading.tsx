export default function GlobalLoading() {
  return (
    <main className="container-page py-12 space-y-8 animate-pulse">
      <div className="space-y-3">
        <div className="h-5 w-36 rounded-full bg-brand-mint/70" />
        <div className="h-9 w-2/3 max-w-lg rounded-2xl bg-slate-200" />
        <div className="h-4 w-full max-w-xl rounded-xl bg-slate-100" />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs"
          >
            <div className="h-36 w-full rounded-2xl bg-slate-100" />
            <div className="h-4 w-24 rounded-full bg-brand-mint/60" />
            <div className="h-6 w-4/5 rounded-xl bg-slate-200" />
            <div className="h-4 w-full rounded-xl bg-slate-100" />
            <div className="h-10 w-full rounded-full bg-slate-200" />
          </div>
        ))}
      </div>
    </main>
  );
}
