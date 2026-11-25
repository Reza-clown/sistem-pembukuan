import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { formatKpiValue } from '../../services/dashboardService';

export default function StatCard({
  kpi,
  lang,
  variant = 'standard',
  overrideTitle,
  overrideValue,
  overrideBadgeText,
  overrideBadgePositive,
  overrideSecondary,
  overrideTooltip,
  className = '',
}) {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const wrapRef = useRef(null);

  const isHero = variant === 'hero';
  const title = overrideTitle || (lang === 'ID' ? kpi.titleId : kpi.titleEn);
  const tooltipText = overrideTooltip || (lang === 'ID' ? kpi.tooltipId : kpi.tooltipEn);
  const secondaryText =
    overrideSecondary ?? (lang === 'ID' ? kpi.secondaryId : kpi.secondaryEn);
  const badgeText =
    overrideBadgeText ?? (lang === 'ID' ? kpi.change : kpi.changeEn);
  const isPositive =
    overrideBadgePositive !== undefined ? overrideBadgePositive : kpi.isPositive;
  const formattedValue = overrideValue || formatKpiValue(kpi, lang);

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
      className={`relative flex flex-col justify-between rounded-2xl border p-6 shadow-2xs transition-colors ${
        isHero
          ? 'border-[var(--app-primary-border)] bg-gradient-to-br from-[var(--app-card-bg)] via-[var(--app-card-bg)] to-[var(--app-primary-subtle)]'
          : 'border-[var(--app-border)] bg-[var(--app-card-bg)]'
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h2
          className={`font-semibold leading-snug ${
            isHero
              ? 'text-sm text-[var(--app-text-primary)]'
              : 'text-xs text-[var(--app-text-secondary)]'
          }`}
        >
          {title}
        </h2>

        <div ref={wrapRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setTooltipOpen((prev) => !prev)}
            onMouseEnter={() => setTooltipOpen(true)}
            onMouseLeave={() => setTooltipOpen(false)}
            aria-expanded={tooltipOpen}
            aria-label={
              lang === 'ID'
                ? `Penjelasan ${title}`
                : `Info for ${title}`
            }
            className="flex h-7 w-7 -mr-1 -mt-1 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {tooltipOpen && (
            <div
              role="tooltip"
              className="anim-pop-in absolute right-0 top-[calc(100%+6px)] z-30 w-60 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-3 text-xs leading-relaxed text-[var(--app-text-primary)] shadow-lg"
            >
              {tooltipText}
            </div>
          )}
        </div>
      </div>

      <div className="my-4">
        <p
          className={`font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums ${
            isHero ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
          }`}
        >
          {formattedValue}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {badgeText && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-0.5 font-bold tabular-nums ${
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
          <span className="font-medium text-[var(--app-text-secondary)]">
            {secondaryText}
          </span>
        )}
      </div>
    </article>
  );
}
