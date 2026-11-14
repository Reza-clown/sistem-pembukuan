import React, { useState, useEffect } from 'react';
import { Play, Leaf, Star } from 'lucide-react';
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
    <div className="relative lg:w-1/2 bg-gradient-to-br from-[#E25A1C] via-[#C84611] to-[#8C2B06] text-white p-8 lg:p-12 flex flex-col justify-between overflow-hidden min-h-[520px] lg:min-h-screen">
      {/* Dekorasi Partikel Latar Belakang */}
      <div className="absolute top-16 left-10 w-3 h-7 rounded-full bg-amber-300/30 -rotate-45 pointer-events-none" />
      <div className="absolute top-28 right-14 w-3.5 h-7 rounded-full bg-orange-300/25 -rotate-12 pointer-events-none" />
      <div className="absolute top-1/2 left-8 w-3 h-3 rounded-full bg-amber-300/80 pointer-events-none" />
      <div className="absolute top-[55%] right-10 w-3 h-6 rounded-full bg-lime-400/50 -rotate-45 pointer-events-none" />
      <div className="absolute bottom-28 left-12 w-3 h-7 rounded-full bg-amber-300/40 rotate-45 pointer-events-none" />
      <div className="absolute bottom-24 right-16 w-3 h-6 rounded-full bg-orange-200/20 -rotate-12 pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />

      {/* Header Brand */}
      <div className="relative z-10">
        <BrandLogo variant="white" showBadge={true} />
      </div>

      {/* Floating Mockup Cards */}
      <div className="relative z-10 my-10 mx-auto w-full max-w-[400px] h-[290px] flex items-center justify-center">
        {/* Kartu Utama: Paket Menu */}
        <div
          className={`w-[235px] bg-white text-slate-800 rounded-2xl p-3.5 shadow-2xl transition-transform duration-500 -translate-x-8 -translate-y-6 ${
            activeSlide === 0
              ? '-rotate-2 scale-100'
              : activeSlide === 1
              ? 'rotate-0 scale-95'
              : '-rotate-3 scale-100'
          }`}
        >
          <div className="bg-gradient-to-r from-[#F9B256] to-[#FDE2B8] rounded-xl p-3 flex items-center justify-between mb-3">
            <div>
              <span className="inline-block bg-[#D9531E] text-white text-[9px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider mb-1">
                YUMMY!
              </span>
              <p className="text-xs font-bold text-slate-900">Pumpkin Bakery</p>
            </div>
            <span className="text-2xl drop-shadow">🥐</span>
          </div>

          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-bold text-slate-800">
              Paket Bolu Kukus & Dimsum
            </p>
            <span className="flex items-center gap-0.5 bg-emerald-50 text-emerald-600 text-[10px] font-bold px-1.5 py-0.5 rounded">
              <Star className="w-2.5 h-2.5 fill-emerald-500 text-emerald-500" />
              4.9
            </span>
          </div>

          <ul className="space-y-1.5 text-[10px] text-slate-500 border-t border-slate-100 pt-2">
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                Pumpkin Roll Cake
              </span>
              <span className="font-medium text-slate-400">500g</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Dimsum Ayam Hangat
              </span>
              <span className="font-medium text-slate-400">300g</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                Pumpkin Spiced Latte
              </span>
              <span className="font-medium text-slate-400">250ml</span>
            </li>
          </ul>
        </div>

        {/* Floating Badge Daun */}
        <div className="absolute top-6 right-5 w-11 h-11 bg-white rounded-2xl shadow-xl flex items-center justify-center rotate-6">
          <Leaf className="w-5 h-5 text-emerald-500 fill-emerald-500/20" />
        </div>

        {/* Floating Pill: POS Kasir Aktif */}
        <div className="absolute bottom-14 left-0 bg-white text-slate-800 rounded-xl px-3 py-2 shadow-xl flex items-center gap-2.5 -rotate-1">
          <div className="w-6 h-6 rounded-lg bg-orange-100 text-[#D9531E] flex items-center justify-center">
            <Play className="w-3 h-3 fill-current" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-800 leading-tight">
              POS Kasir Aktif
            </p>
            <p className="text-[9px] text-slate-400 leading-tight">
              Sinkronisasi otomatis
            </p>
          </div>
        </div>

        {/* Floating Card: Ringkasan Kas */}
        <div
          className={`absolute bottom-0 right-1 w-[195px] bg-white text-slate-800 rounded-2xl p-3.5 shadow-2xl transition-transform duration-500 ${
            activeSlide === 1 ? 'scale-105 rotate-0' : 'rotate-1'
          }`}
        >
          <div className="flex items-center gap-2 mb-2.5">
            <span className="w-6 h-6 rounded-lg bg-orange-50 text-[#D9531E] font-bold text-[10px] flex items-center justify-center">
              Rp
            </span>
            <div>
              <p className="text-[10px] font-bold text-slate-800 leading-tight">
                Ringkasan Kas
              </p>
              <p className="text-[8px] text-slate-400 leading-tight">
                Hari Ini • Shift Pagi
              </p>
            </div>
          </div>

          <div className="bg-orange-50/70 rounded-xl p-2.5 mb-2">
            <p className="text-[8px] font-semibold text-slate-400 uppercase tracking-wider">
              TOTAL OMZET BERSIH
            </p>
            <p className="text-sm font-extrabold text-[#D9531E]">
              Rp 4.250.000
            </p>
          </div>

          <div className="flex items-center justify-between text-[9px] font-semibold">
            <span className="flex items-center gap-1 text-emerald-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              100% Akurat
            </span>
            <span className="text-slate-400">28 Transaksi</span>
          </div>
        </div>
      </div>

      {/* Teks Slide & Indikator */}
      <div className="relative z-10 text-center max-w-md mx-auto">
        <h2 className="text-xl lg:text-2xl font-bold leading-snug mb-2">
          {lang === 'ID'
            ? SLIDES[activeSlide].title
            : SLIDES[activeSlide].titleEn}
        </h2>
        <p className="text-xs lg:text-sm text-orange-100/90 leading-relaxed mb-6">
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