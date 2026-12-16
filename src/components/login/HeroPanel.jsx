import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrandLogoMark } from '../common/BrandLogo';
import { SLIDES } from '../../constants/slidesData';

const SLIDE_DURATION_MS = 5000;

// Deterministic 22 rising bubbles (stable across renders, varied sizes/speeds/delays).
const BUBBLES = Array.from({ length: 22 }, (_, index) => {
  const seed = (index * 37 + 13) % 100;
  const seed2 = (index * 53 + 29) % 100;
  const seed3 = (index * 71 + 7) % 100;
  const size = 3 + (seed % 70) / 10;
  return {
    id: index,
    left: `${(index * 4.5 + (seed % 5)).toFixed(1)}%`,
    size: `${size.toFixed(1)}px`,
    dx: `${Math.round(((seed2 / 100) - 0.5) * 80)}px`,
    duration: `${(9 + (seed3 / 100) * 12).toFixed(2)}s`,
    delay: `${(-((seed / 100) * 20)).toFixed(2)}s`,
  };
});

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export default function HeroPanel({ lang }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [displaySlide, setDisplaySlide] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);

  const heroRef = useRef(null);
  const glowRef = useRef(null);
  const sceneRef = useRef(null);
  const swapTimerRef = useRef(null);

  const selectSlide = useCallback((nextIndex) => {
    setActiveSlide((prev) => {
      if (nextIndex === prev) return prev;
      return nextIndex;
    });

    if (swapTimerRef.current) {
      window.clearTimeout(swapTimerRef.current);
    }

    if (prefersReducedMotion()) {
      setDisplaySlide(nextIndex);
      setIsLeaving(false);
      return;
    }

    setIsLeaving(true);
    swapTimerRef.current = window.setTimeout(() => {
      setDisplaySlide(nextIndex);
      setIsLeaving(false);
    }, 320);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;

    const timer = window.setTimeout(() => {
      selectSlide((activeSlide + 1) % SLIDES.length);
    }, SLIDE_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [activeSlide, selectSlide]);

  useEffect(() => {
    return () => {
      if (swapTimerRef.current) {
        window.clearTimeout(swapTimerRef.current);
      }
    };
  }, []);

  const handleMouseMove = (event) => {
    if (prefersReducedMotion() || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (glowRef.current) {
      glowRef.current.style.setProperty('--gx', `${x}px`);
      glowRef.current.style.setProperty('--gy', `${y}px`);
    }

    if (sceneRef.current) {
      const normX = x / rect.width - 0.5;
      const normY = y / rect.height - 0.5;
      sceneRef.current.style.transform = `rotateY(${(normX * 14).toFixed(2)}deg) rotateX(${(-normY * 12).toFixed(2)}deg)`;
    }
  };

  const handleMouseLeave = () => {
    if (sceneRef.current) {
      sceneRef.current.style.transform = '';
    }
  };

  const slide = SLIDES[displaySlide] || SLIDES[0];
  const isId = lang === 'ID';

  return (
    <section
      ref={heroRef}
      className="login-hero"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label="Pumpkinutfood Finance showcase"
    >
      {/* Animated Backdrop */}
      <div className="login-hero-bg" aria-hidden="true">
        <div className="login-aurora login-aurora-1" />
        <div className="login-aurora login-aurora-2" />
        <div className="login-aurora login-aurora-3" />

        <div className="login-grid-mask">
          <div className="login-grid-pattern" />
        </div>

        <div ref={glowRef} className="login-cursor-glow" />

        {BUBBLES.map((bubble) => (
          <span
            key={bubble.id}
            className="login-bubble"
            style={{
              left: bubble.left,
              width: bubble.size,
              height: bubble.size,
              '--dx': bubble.dx,
              animationDuration: bubble.duration,
              animationDelay: bubble.delay,
            }}
          />
        ))}

        <svg
          className="login-wave login-wave-2"
          viewBox="0 0 1200 200"
          preserveAspectRatio="none"
        >
          <path d="M0 110 Q150 50 300 110 T600 110 T900 110 T1200 110 V200 H0Z" />
        </svg>
        <svg
          className="login-wave login-wave-1"
          viewBox="0 0 1200 200"
          preserveAspectRatio="none"
        >
          <path d="M0 100 Q150 40 300 100 T600 100 T900 100 T1200 100 V200 H0Z" />
        </svg>
      </div>

      {/* Top-Left Brand */}
      <div className="login-brand">
        <div className="login-brand-logo" aria-hidden="true">
          <BrandLogoMark size="md" animated={false} alt="" />
        </div>
        <span>Pumpkinutfood</span>
        <span className="login-brand-tag">FINANCE</span>
      </div>

      {/* 4 Floating Cards with 3D Mouse Parallax (hidden on <860px) */}
      <div className="login-stage" aria-hidden="true">
        <div ref={sceneRef} className="login-scene">
          {/* Card 1: Menu Card */}
          <div className="login-float-wrap login-card-1">
            <div className="login-float-bob">
              <div className="login-card-1-hd">
                <span className="login-card-pill">KHAS CEPU</span>
                <div>PumpkinutFood</div>
              </div>
              <p className="login-card-1-title">
                <span>Paket Bolu Kukus &amp; Dimsum</span>
                <span className="login-card-rating">★ 4.9</span>
              </p>
              <ul className="login-card-1-list">
                <li>Pumpkin Roll Cake</li>
                <li>Dimsum Ayam Hangat</li>
              </ul>
            </div>
          </div>

          {/* Card 2: Cash Summary Card */}
          <div className="login-float-wrap login-card-2">
            <div className="login-float-bob">
              <div className="login-card-2-head">
                <b>Ringkasan Kas</b>
                <small>PumpkinutFood • Shift Pagi</small>
              </div>
              <div className="login-kpi-box">
                <small>TOTAL OMZET BERSIH</small>
                <strong>{slide.revenue}</strong>
                <svg className="login-sparkline" viewBox="0 0 70 28">
                  <path d="M2 24 C14 22 18 8 30 14 S48 18 68 4" />
                </svg>
              </div>
              <div className="login-kpi-foot">
                <span className="login-kpi-profit">● Profit +14,2%</span>
                <span>28 Transaksi</span>
              </div>
            </div>
          </div>

          {/* Card 3: Active POS Pill */}
          <div className="login-float-wrap login-card-3">
            <div className="login-float-bob">
              <i className="login-pos-ping">▶</i>
              <div>
                <b>POS Kasir Aktif</b>
                <span>Sinkronisasi otomatis</span>
              </div>
            </div>
          </div>

          {/* Card 4: Leaf Badge */}
          <div className="login-float-wrap login-card-4">
            <div className="login-float-bob">🍃</div>
          </div>
        </div>
      </div>

      {/* Bottom 3-Slide Carousel */}
      <div className="login-caption">
        <div
          className={`login-slide-body${isLeaving ? ' is-leaving' : ''}`}
          aria-live="polite"
        >
          <h2>{isId ? slide.title : slide.titleEn}</h2>
          <p>{isId ? slide.subtitle : slide.subtitleEn}</p>
        </div>

        <div
          className="login-dots"
          role="tablist"
          aria-label={isId ? 'Pilih slide fitur' : 'Select feature slide'}
        >
          {SLIDES.map((item, idx) => {
            const isActive = activeSlide === idx;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Slide ${idx + 1}: ${isId ? item.title : item.titleEn}`}
                onClick={() => {
                  if (!isActive) selectSlide(idx);
                }}
                className={`login-dot${isActive ? ' is-active' : ''}`}
              >
                <span
                  key={isActive ? `fill-${activeSlide}` : `idle-${idx}`}
                  className="login-dot-fill"
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
