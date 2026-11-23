import React, { useState, useEffect } from 'react';
import { Croissant, Leaf, Play, Star } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { SLIDES } from '../constants/slidesData';

export default function AuthShowcase({ lang }) {
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative flex min-h-[520px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#E25A1C] via-[#C84611] to-[#8C2B06] p-8 text-white lg:min-h-screen lg:w-1/2 lg:p-12">
      {/* Decorative background accents */}
      <div aria-hidden="true" className="pointer-events-none absolute top-16 left-10 h-7 w-3 -rotate-45 rounded-full bg-amber-300/30" />
      <div aria-hidden="true" className="pointer-events-none absolute top-28 right-14 h-7 w-3.5 -rotate-12 rounded-full bg-orange-300/25" />
      <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-8 h-3 w-3 rounded-full bg-amber-300/80" />
      <div aria-hidden="true" className="pointer-events-none absolute top-[55%] right-10 h-6 w-3 -rotate-45 rounded-full bg-lime-400/50" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-28 left-12 h-7 w-3 rotate-45 rounded-full bg-amber-300/40" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-24 right-16 h-6 w-3 -rotate-12 rounded-full bg-orange-200/20" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-amber-500/20 blur-3xl" />

      {/* Header Brand */}
      <div className="relative z-10">
        <BrandLogo variant="white" showBadge={true} />
      </div>

      {/* Floating Mockup Cards */}
      <div className="relative z-10 my-10 mx-auto flex h-[290px] w-full max-w-[400px] items-center justify-center">
        {/* Main Card: Menu Package */}
        <div
          className={`w-[235px] -translate-x-8 -translate-y-6 rounded-2xl bg-white p-3.5 text-slate-800 shadow-2xl transition-transform duration-500 ${
            activeSlide === 0
              ? '-rotate-2 scale-100'
              : activeSlide === 1
                ? 'rotate-0 scale-95'
                : '-rotate-3 scale-100'
          }`}
        >
          <div className="mb-3 flex items-center justify-between rounded-xl bg-gradient-to-r from-[#F9B256] to-[#FDE2B8] p-3">
            <div>
              <span className="mb-1 inline-block rounded bg-[#D9531E] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                YUMMY!
              </span>
              <p className="text-xs font-bold text-slate-900">Pumpkin Bakery</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/75 text-[#C84611] shadow-2xs">
              <Croissant className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-slate-800">
              Paket Bolu Kukus &amp; Dimsum
            </p>
            <span className="flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
              <Star className="h-2.5 w-2.5 fill-emerald-500 text-emerald-500" aria-hidden="true" />
              4.9
            </span>
          </div>

          <ul className="space-y-1.5 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
                Pumpkin Roll Cake
              </span>
              <span className="font-medium text-slate-400">500g</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Dimsum Ayam Hangat
              </span>
              <span className="font-medium text-slate-400">300g</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                Pumpkin Spiced Latte
              </span>
              <span className="font-medium text-slate-400">250ml</span>
            </li>
          </ul>
        </div>

        {/* Floating Leaf Badge */}
        <div className="absolute top-6 right-5 flex h-11 w-11 rotate-6 items-center justify-center rounded-2xl bg-white shadow-xl">
          <Leaf className="h-5 w-5 fill-emerald-500/20 text-emerald-500" aria-hidden="true" />
        </div>

        {/* Floating Pill: Active POS Cashier */}
        <div className="absolute bottom-14 left-0 flex -rotate-1 items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-slate-800 shadow-xl">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-100 text-[#D9531E]">
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[10px] font-bold leading-tight text-slate-800">
              POS Kasir Aktif
            </p>
            <p className="text-[9px] leading-tight text-slate-400">
              Sinkronisasi otomatis
            </p>
          </div>
        </div>

        {/* Floating Card: Cash Summary */}
        <div
          className={`absolute bottom-0 right-1 w-[195px] rounded-2xl bg-white p-3.5 text-slate-800 shadow-2xl transition-transform duration-500 ${
            activeSlide === 1 ? 'scale-105 rotate-0' : 'rotate-1'
          }`}
        >
          <div className="mb-2.5 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-50 text-[10px] font-bold text-[#D9531E]">
              Rp
            </span>
            <div>
              <p className="text-[10px] font-bold leading-tight text-slate-800">
                Ringkasan Kas
              </p>
              <p className="text-[8px] leading-tight text-slate-400">
                Hari Ini • Shift Pagi
              </p>
            </div>
          </div>

          <div className="mb-2 rounded-xl bg-orange-50/70 p-2.5">
            <p className="text-[8px] font-semibold uppercase tracking-wider text-slate-500">
              TOTAL OMZET BERSIH
            </p>
            <p className="text-sm font-extrabold text-[#D9531E] tabular-nums">
              Rp 4.250.000
            </p>
          </div>

          <div className="flex items-center justify-between text-[9px] font-semibold">
            <span className="flex items-center gap-1 text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              100% Akurat
            </span>
            <span className="text-slate-400">28 Transaksi</span>
          </div>
        </div>
      </div>

      {/* Slide Text & Indicators */}
      <div className="relative z-10 mx-auto max-w-md text-center">
        <h2 className="mb-2 text-xl font-bold leading-snug text-white lg:text-2xl">
          {lang === 'ID'
            ? SLIDES[activeSlide].title
            : SLIDES[activeSlide].titleEn}
        </h2>
        <p className="mb-6 text-xs leading-relaxed text-orange-100/95 lg:text-sm">
          {lang === 'ID'
            ? SLIDES[activeSlide].subtitle
            : SLIDES[activeSlide].subtitleEn}
        </p>

        <div className="flex items-center justify-center gap-2">
          {SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setActiveSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                activeSlide === idx
                  ? 'w-6 bg-white'
                  : 'w-1.5 bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}