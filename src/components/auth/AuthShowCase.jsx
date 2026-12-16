import React, { useState, useEffect } from 'react';
import { Croissant, Leaf, Pause, Play, Star } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import { SLIDES } from '../../constants/slidesData';

export default function AuthShowcase({ lang }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(() =>
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  );

  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isPaused]);

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
          setIsPaused(false);
        }
      }}
      className="relative flex min-h-[480px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#FF7B29] via-[#F25C10] to-[#DA4506] p-5 text-white dark:bg-[#0F0F12] dark:bg-none sm:p-7 lg:min-h-screen lg:w-1/2 lg:p-8"
    >
      {/* Header Brand */}
      <div className="relative z-20 px-1 pt-0.5">
        <BrandLogo variant="white" showBadge={true} />
      </div>

      {/* Framed Luminous Showcase Container */}
      <div className="relative z-10 mt-5 flex flex-1 flex-col justify-between overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-white/14 via-white/5 to-black/10 px-6 py-7 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28)] dark:border-[#F25C10]/35 dark:from-[#1B120C] dark:via-[#121010] dark:to-[#0C0C0F] dark:shadow-[0_0_40px_-14px_rgba(242,92,16,0.22),inset_0_1px_1px_rgba(255,140,66,0.12)] sm:px-8 sm:py-9">
        {/* Soft glowing radial accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -top-16 h-72 w-72 rounded-full bg-[#FFB46B]/30 blur-3xl dark:left-1/2 dark:top-[38%] dark:h-80 dark:w-80 dark:-translate-x-1/2 dark:-translate-y-1/2 dark:bg-[#F25C10]/30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-[#FF9347]/20 blur-3xl dark:bg-[#C2410C]/18"
        />

        {/* Subtle corner dot-matrix accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-5 top-5 h-28 w-28 opacity-25 [background-image:radial-gradient(rgba(255,255,255,0.85)_1.3px,transparent_1.3px)] [background-size:12px_12px] dark:opacity-15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 left-5 h-28 w-28 opacity-25 [background-image:radial-gradient(rgba(255,255,255,0.85)_1.3px,transparent_1.3px)] [background-size:12px_12px] dark:opacity-15"
        />

        {/* Floating Product & Cash Summary Preview Cards */}
        <div className="relative z-10 mx-auto my-auto flex h-[288px] w-full max-w-[400px] items-center justify-center">
          <div
            className={`w-[242px] -translate-x-7 -translate-y-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 text-[var(--app-text-primary)] shadow-2xl transition-transform duration-300 dark:border-[#F25C10]/30 ${
              activeSlide === 0
                ? '-rotate-2 scale-100'
                : activeSlide === 1
                  ? 'rotate-0 scale-95'
                  : '-rotate-2 scale-100'
            }`}
          >
            <div className="mb-3 flex items-center justify-between rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-3">
              <div>
                <span className="mb-1 inline-block rounded-md bg-[var(--app-primary)] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                  KHAS CEPU
                </span>
                <p className="text-xs font-bold text-[var(--app-text-primary)]">
                  Pumpkin Bakery
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--app-card-bg)] text-[var(--app-primary)] shadow-2xs">
                <Croissant className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>

            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--app-text-primary)]">
                Paket Bolu Kukus &amp; Dimsum
              </p>
              <span className="flex items-center gap-0.5 rounded-md border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-success-text)]">
                <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                4.9
              </span>
            </div>

            <ul className="space-y-1.5 border-t border-[var(--app-divider)] pt-2 text-[10px] text-[var(--app-text-secondary)]">
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-primary)]" />
                  Pumpkin Roll Cake
                </span>
                <span className="font-medium text-[var(--app-text-muted)]">500g</span>
              </li>
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-warning)]" />
                  Dimsum Ayam Hangat
                </span>
                <span className="font-medium text-[var(--app-text-muted)]">300g</span>
              </li>
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-success)]" />
                  Pumpkin Spiced Latte
                </span>
                <span className="font-medium text-[var(--app-text-muted)]">250ml</span>
              </li>
            </ul>
          </div>

          <div className="absolute right-4 top-5 flex h-11 w-11 rotate-6 items-center justify-center rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-xl">
            <Leaf
              className="h-5 w-5 text-[var(--app-success-text)]"
              aria-hidden="true"
            />
          </div>

          <div className="absolute bottom-14 left-0 flex -rotate-1 items-center gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-[var(--app-text-primary)] shadow-xl">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--app-success-bg)] text-[var(--app-success)]">
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[10px] font-bold leading-tight text-[var(--app-text-primary)]">
                POS Kasir Aktif
              </p>
              <p className="text-[9px] leading-tight text-[var(--app-text-muted)]">
                Sinkronisasi otomatis
              </p>
            </div>
          </div>

          <div
            className={`absolute bottom-0 right-1 w-[212px] rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 text-[var(--app-text-primary)] shadow-2xl transition-transform duration-300 dark:border-[#F25C10]/30 ${
              activeSlide === 1 ? 'rotate-0 scale-105' : 'rotate-1'
            }`}
          >
            <div className="mb-2.5 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--app-primary-light)] text-[10px] font-bold text-[var(--app-primary-accent)]">
                Rp
              </span>
              <div>
                <p className="text-[10px] font-bold leading-tight text-[var(--app-text-primary)]">
                  Ringkasan Kas
                </p>
                <p className="text-[9px] leading-tight text-[var(--app-text-muted)]">
                  Pumpkin Bakery • Shift Pagi
                </p>
              </div>
            </div>

            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-2">
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-wider text-[var(--app-text-secondary)]">
                  TOTAL OMZET BERSIH
                </p>
                <p className="text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  Rp 4.250.000
                </p>
              </div>
              <svg
                viewBox="0 0 56 24"
                className="h-6 w-12 shrink-0 overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M2 20 C 12 18, 16 12, 24 14 C 31 15, 35 6, 43 8 C 48 9, 51 3, 54 2"
                  fill="none"
                  stroke="var(--app-success)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="flex items-center justify-between text-[9px] font-semibold">
              <span className="flex items-center gap-1 text-[var(--app-success-text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-success)]" />
                Profit +14,2%
              </span>
              <span className="text-[var(--app-text-muted)]">28 Transaksi</span>
            </div>
          </div>
        </div>

        {/* Slide Text & Indicators */}
        <div className="relative z-10 mx-auto max-w-md pt-4 text-center">
          <h2 className="mb-2 text-xl font-bold leading-snug text-white lg:text-2xl">
            {lang === 'ID'
              ? SLIDES[activeSlide].title
              : SLIDES[activeSlide].titleEn}
          </h2>
          <p className="mb-5 text-xs leading-relaxed text-white/90 lg:text-sm">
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
                aria-pressed={activeSlide === idx}
                className={`h-2 rounded-full transition-all duration-200 ${
                  activeSlide === idx
                    ? 'w-6 bg-white'
                    : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-pressed={isPaused}
              aria-label={
                isPaused
                  ? lang === 'ID'
                    ? 'Putar slide otomatis'
                    : 'Play slides'
                  : lang === 'ID'
                    ? 'Jeda slide otomatis'
                    : 'Pause slides'
              }
              className="ml-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
            >
              {isPaused ? (
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              ) : (
                <Pause className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
