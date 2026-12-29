"use client";

import { useEffect, useState } from "react";

const HERO_SLIDES = [
  {
    src: "/hero-bg/hero-slide-1.jpg",
    alt: "Pembelajaran Wudhu & Baca Al-Qur'an Santri TPA Surau Bungo"
  },
  {
    src: "/hero-bg/hero-slide-2.jpg",
    alt: "Kebersamaan Santri & Pengajar TPA Surau Bungo"
  },
  {
    src: "/hero-bg/hero-slide-3.jpg",
    alt: "Kegiatan Apel Didikan Subuh TPA/TPSA Surau Bungo Mandhahiliang"
  },
  {
    src: "/hero-bg/hero-slide-4.jpg",
    alt: "Pawai Semangat Al-Qur'an TPA/TPSA Surau Bungo Mandhahiliang"
  }
];

const SLIDE_INTERVAL_MS = 30_000;

/** Renders an auto-rotating 30-second crossfade photo background strictly for the top hero section. */
export function HeroBackgroundSlider() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        data-slide-interval-ms={SLIDE_INTERVAL_MS}
        aria-hidden="true"
      >
        {HERO_SLIDES.map((slide, idx) => {
          const isActive = idx === activeIdx;
          return (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              loading={idx === 0 ? "eager" : "lazy"}
              decoding="async"
              className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-1000 ease-in-out ${
                isActive ? "opacity-100 scale-100" : "opacity-0 scale-105"
              }`}
            />
          );
        })}
        {/* Lapisan gradasi lembut agar foto latar tetap tampak jelas namun teks Hero tetap tajam & nyaman dibaca */}
        <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/72 to-brand-mint/45" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-white/75" />
      </div>

      {/* Indikator slide halus di bagian bawah hero */}
      <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 shadow-xs backdrop-blur-xs">
        {HERO_SLIDES.map((slide, idx) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => setActiveIdx(idx)}
            aria-label={`Tampilkan latar hero ${idx + 1}`}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === activeIdx
                ? "w-5 bg-brand-green"
                : "w-1.5 bg-slate-300 hover:bg-brand-green/60"
            }`}
          />
        ))}
      </div>
    </>
  );
}
