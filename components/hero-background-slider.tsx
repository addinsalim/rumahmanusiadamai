"use client";

import { useEffect, useState } from "react";

const HERO_SLIDES = [
  {
    src: "/hero-bg/hero-slide-2.jpg",
    alt: "Kebersamaan Santri & Pengajar TPA Surau Bungo",
    mobileObjectPos: "object-[center_45%]"
  },
  {
    src: "/hero-bg/hero-slide-1.jpg",
    alt: "Pembelajaran Wudhu & Baca Al-Qur'an Santri TPA Surau Bungo",
    mobileObjectPos: "object-[center_65%]"
  },
  {
    src: "/hero-bg/hero-slide-3.jpg",
    alt: "Kegiatan Apel Didikan Subuh TPA/TPSA Surau Bungo Mandhahiliang",
    mobileObjectPos: "object-[center_58%]"
  },
  {
    src: "/hero-bg/hero-slide-4.jpg",
    alt: "Pawai Semangat Al-Qur'an TPA/TPSA Surau Bungo Mandhahiliang",
    mobileObjectPos: "object-[center_55%]"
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
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] sm:h-[480px] md:inset-0 md:h-full overflow-hidden select-none"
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
              className={`absolute inset-0 h-full w-full object-cover ${slide.mobileObjectPos} md:object-center transition-all duration-1000 ease-in-out ${
                isActive ? "opacity-100 scale-100" : "opacity-0 scale-105"
              }`}
            />
          );
        })}
        {/* Mobile: biarkan foto tampil penuh di belakang kartu hero transparan lalu memudar lembut ke putih di bawahnya */}
        <div className="md:hidden absolute inset-0 bg-gradient-to-b from-emerald-950/20 via-transparent to-white/95" />
        {/* Desktop: lapisan gradasi lembut samping & vertikal agar teks Hero tetap tajam */}
        <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-white/90 via-white/72 to-brand-mint/45" />
        <div className="hidden md:block absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-white/75" />
      </div>

      {/* Label halus & indikator slide di sudut atas mobile, serta titik indikator bawah di desktop */}
      <div className="absolute top-3 left-3 z-20 md:hidden rounded-full bg-slate-900/55 px-3 py-1 text-[10px] font-semibold text-white backdrop-blur-xs">
        Dokumentasi Yayasan · {activeIdx + 1}/{HERO_SLIDES.length}
      </div>

      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 shadow-xs backdrop-blur-xs md:top-auto md:right-auto md:bottom-3 md:left-1/2 md:-translate-x-1/2">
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
