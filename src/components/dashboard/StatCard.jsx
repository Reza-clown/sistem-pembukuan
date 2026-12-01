import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { useCountUp } from '../../hooks/useCountUp';
import { formatKpiValue } from '../../services/dashboardService';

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
  countTriggerKey,
  isLoading = false,
  className = '',
}) {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const wrapRef = useRef(null);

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
  const animatedVal = useCountUp(rawTarget, {
    duration: 1100,
    triggerKey: countTriggerKey,
    enabled: !isLoading,
  });

  const formattedValue = formatNumericValue
    ? formatNumericValue(animatedVal)
    : overrideValue ||
      (kpi ? formatKpiValue({ ...kpi, value: animatedVal }, lang) : '');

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

  if (isLoading) {
    return (
      <article
        aria-busy="true"
        className={`bo-kpi-card relative flex min-h-[144px] flex-col justify-between rounded-2xl p-5 sm:p-6 ${
          isHero
            ? 'border-[var(--app-primary-border)] bg-gradient-to-br from-[var(--app-card-bg)] via-[var(--app-card-bg)] to-[var(--app-primary-subtle)]'
            : ''
        } ${className}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-24 animate-pulse rounded-md bg-[var(--app-surface-secondary)]" />
          <div className="h-5 w-5 animate-pulse rounded-lg bg-[var(--app-surface-secondary)]" />
        </div>
        <div className="my-3.5">
          <div className="h-8 w-40 animate-pulse rounded-lg bg-[var(--app-surface-secondary)]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-5 w-16 animate-pulse rounded-lg bg-[var(--app-surface-secondary)]" />
          <div className="h-3.5 w-24 animate-pulse rounded-md bg-[var(--app-surface-secondary)]" />
        </div>
      </article>
    );
  }

  return (
    <article
      className={`bo-kpi-card anim-fade-in relative flex flex-col justify-between rounded-2xl p-5 sm:p-6 ${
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
