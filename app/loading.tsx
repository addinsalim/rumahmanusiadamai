export default function Loading() {
  return (
    <div className="min-h-[60vh] bg-slate-50/40">
      {/* Bar indikator navigasi instan di bagian atas */}
      <div className="h-1 w-full overflow-hidden bg-emerald-100">
        <div className="h-full w-1/2 animate-pulse bg-brand-green" />
      </div>

      <div className="container-page py-12 space-y-6 animate-pulse">
        <div className="h-4 w-32 rounded-full bg-slate-200" />
        <div className="h-9 w-2/3 max-w-md rounded-2xl bg-slate-200" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-40 rounded-3xl bg-slate-200/80" />
          <div className="h-40 rounded-3xl bg-slate-200/80" />
          <div className="h-40 rounded-3xl bg-slate-200/80 hidden lg:block" />
        </div>
      </div>
    </div>
  );
}
