import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { formatKpiValue } from '../../services/dashboardService';

let hasPlayedInitialKpiCountUp = false;

function useInitialCountUp(targetNumber, shouldAnimate) {
  const canAnimate =
    shouldAnimate &&
    Number.isFinite(targetNumber) &&
    typeof window !== 'undefined' &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [animatedNumber, setAnimatedNumber] = useState(0);
  const [animFinished, setAnimFinished] = useState(false);

  useEffect(() => {
    if (!canAnimate) return undefined;

    let rafId = null;
    const durationMs = 520;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setAnimatedNumber(Math.round(targetNumber * eased));
      if (elapsed < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setAnimatedNumber(targetNumber);
        setAnimFinished(true);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [targetNumber, canAnimate]);

  if (!canAnimate || animFinished) {
    return targetNumber;
  }
  return animatedNumber;
}

export default function StatCard({
  kpi,
  lang,
  variant = 'standard',
  numericValue,
  formatNumericValue,
  overrideTitle,
  overrideValue,
  overrideBadgeText,
  overrideBadgePositive,
  overrideSecondary,
  overrideTooltip,
  className = '',
}) {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [animateOnMount] = useState(() => !hasPlayedInitialKpiCountUp);
  const wrapRef = useRef(null);

  useEffect(() => {
    hasPlayedInitialKpiCountUp = true;
  }, []);

  const isHero = variant === 'hero';
  const title = overrideTitle || (lang === 'ID' ? kpi?.titleId : kpi?.titleEn);
  const tooltipText =
    overrideTooltip || (lang === 'ID' ? kpi?.tooltipId : kpi?.tooltipEn);
  const secondaryText =
    overrideSecondary ?? (lang === 'ID' ? kpi?.secondaryId : kpi?.secondaryEn);
  const badgeText =
    overrideBadgeText ?? (lang === 'ID' ? kpi?.change : kpi?.changeEn);
  const isPositive =
    overrideBadgePositive !== undefined
      ? overrideBadgePositive
      : Boolean(kpi?.isPositive);

  const rawTarget =
    typeof numericValue === 'number' ? numericValue : Number(kpi?.value ?? 0);
  const animatedVal = useInitialCountUp(
    rawTarget,
    animateOnMount && (typeof numericValue === 'number' || Boolean(kpi)),
  );

  const formattedValue = formatNumericValue
    ? formatNumericValue(animateOnMount ? animatedVal : rawTarget)
    : overrideValue ||
      (animateOnMount && kpi
        ? formatKpiValue({ ...kpi, value: animatedVal }, lang)
        : formatKpiValue(kpi, lang));

  useEffect(() => {
    if (!tooltipOpen) return undefined;

    const handleOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setTooltipOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setTooltipOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [tooltipOpen]);

  return (
    <article
      className={`surface-card-interactive relative flex flex-col justify-between rounded-2xl p-5 sm:p-6 ${
        isHero
          ? 'border-[var(--app-primary-border)] bg-gradient-to-br from-[var(--app-card-bg)] via-[var(--app-card-bg)] to-[var(--app-primary-subtle)]'
          : ''
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-xs font-semibold text-[var(--app-text-secondary)] sm:text-[13px]">
          {title}
        </h2>

        {tooltipText && (
          <div ref={wrapRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setTooltipOpen((prev) => !prev)}
              onMouseEnter={() => setTooltipOpen(true)}
              onMouseLeave={() => setTooltipOpen(false)}
              onFocus={() => setTooltipOpen(true)}
              onBlur={() => setTooltipOpen(false)}
              aria-expanded={tooltipOpen}
              aria-label={
                lang === 'ID' ? `Penjelasan ${title}` : `Info for ${title}`
              }
              className="flex h-7 w-7 -mr-1 -mt-1 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {tooltipOpen && (
              <div
                role="tooltip"
                style={{ boxShadow: 'var(--app-shadow-popover)' }}
                className="anim-pop-in pointer-events-none absolute right-0 top-[calc(100%+6px)] z-30 w-60 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-3 text-xs leading-relaxed text-[var(--app-text-primary)]"
              >
                {tooltipText}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="my-3.5">
        <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums sm:text-[26px]">
          {formattedValue}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {badgeText && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              isPositive
                ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
            }`}
          >
            {isPositive ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{badgeText}</span>
          </span>
        )}
        {secondaryText && (
          <span className="text-[11px] font-medium text-[var(--app-text-secondary)]">
            {secondaryText}
          </span>
        )}
      </div>
    </article>
  );
}
