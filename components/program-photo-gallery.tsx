"use client";

import { useEffect, useState } from "react";

export interface ProgramPhotoItem {
  src: string;
  caption: string;
}

export interface ProgramPhotoGalleryItem {
  id: string;
  title: string;
  location: string;
  tag: string;
  description: string;
  photos: ProgramPhotoItem[];
}

export function ProgramPhotoGallery({
  galleries
}: {
  galleries: ProgramPhotoGalleryItem[];
}) {
  const [active, setActive] = useState<{
    gallery: ProgramPhotoGalleryItem;
    index: number;
  } | null>(null);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActive(null);
      } else if (e.key === "ArrowRight") {
        setActive((prev) =>
          prev
            ? {
                ...prev,
                index: (prev.index + 1) % prev.gallery.photos.length
              }
            : null
        );
      } else if (e.key === "ArrowLeft") {
        setActive((prev) =>
          prev
            ? {
                ...prev,
                index:
                  (prev.index - 1 + prev.gallery.photos.length) %
                  prev.gallery.photos.length
              }
            : null
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active]);

  if (!galleries.length) return null;

  return (
    <div className="mt-10 space-y-8">
      {galleries.map((gallery) => (
        <div
          key={gallery.id}
          className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-mint px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-green">
                  {gallery.tag}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                  {gallery.photos.length} Foto Kegiatan
                </span>
              </div>
              <h3 className="mt-3 text-xl md:text-2xl font-extrabold text-slate-900">
                {gallery.title}
              </h3>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs md:text-sm font-semibold text-brand-green">
                <span>📍</span>
                <span>{gallery.location}</span>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {gallery.description}
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.photos.map((photo, idx) => (
              <button
                key={photo.src}
                type="button"
                onClick={() => setActive({ gallery, index: idx })}
                className={`group overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-left shadow-xs transition hover:border-brand-green/60 hover:shadow-md ${
                  idx === 0 ? "sm:col-span-2 lg:col-span-2" : ""
                }`}
              >
                <div
                  className={`relative w-full overflow-hidden bg-slate-100 ${
                    idx === 0 ? "aspect-[16/9]" : "aspect-[4/3]"
                  }`}
                >
                  <img
                    src={photo.src}
                    alt={photo.caption}
                    loading={idx < 3 ? "eager" : "lazy"}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute right-3 bottom-3 rounded-full bg-slate-900/70 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs group-hover:bg-brand-green transition">
                    Lihat Foto {idx + 1}/{gallery.photos.length}
                  </span>
                </div>
                <div className="bg-white p-3.5 border-t border-slate-100">
                  <p className="text-xs font-medium leading-relaxed text-slate-700 group-hover:text-slate-900">
                    {photo.caption}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.gallery.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActive(null);
          }}
        >
          <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-green">
                  {active.gallery.tag} • Foto {active.index + 1} dari{" "}
                  {active.gallery.photos.length}
                </p>
                <h4 className="text-sm font-extrabold text-slate-900">
                  {active.gallery.title}
                </h4>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  📍 {active.gallery.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="shrink-0 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Tutup ✕
              </button>
            </div>

            <div className="relative flex-1 overflow-auto bg-slate-950 flex items-center justify-center p-2">
              <img
                src={active.gallery.photos[active.index].src}
                alt={active.gallery.photos[active.index].caption}
                className="max-h-[65vh] w-auto rounded-xl object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-5 py-3.5">
              <p className="flex-1 text-xs font-medium text-slate-700">
                {active.gallery.photos[active.index].caption}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setActive((prev) =>
                      prev
                        ? {
                            ...prev,
                            index:
                              (prev.index - 1 + prev.gallery.photos.length) %
                              prev.gallery.photos.length
                          }
                        : null
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-brand-green hover:text-brand-green"
                >
                  ← Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActive((prev) =>
                      prev
                        ? {
                            ...prev,
                            index:
                              (prev.index + 1) % prev.gallery.photos.length
                          }
                        : null
                    )
                  }
                  className="rounded-xl bg-brand-green px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Berikutnya →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
