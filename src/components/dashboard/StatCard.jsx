import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { formatKpiValue } from '../../services/dashboardService';

const TONE_CLASSES = {
  orange:
    'bg-[var(--app-kpi-primary-bg)] border-[var(--app-primary-border)]',
  emerald:
    'bg-[var(--app-kpi-success-bg)] border-[var(--app-success-border)]',
  sky:
    'bg-[var(--app-kpi-info-bg)] border-[var(--app-info-border)]',
  amber:
    'bg-[var(--app-kpi-warning-bg)] border-[var(--app-warning-border)]',
  rose:
    'bg-[var(--app-kpi-danger-bg)] border-[var(--app-danger-border)]',
};

export default function StatCard({ kpi, lang }) {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const wrapRef = useRef(null);

  const title = lang === 'ID' ? kpi.titleId : kpi.titleEn;
  const tooltipText = lang === 'ID' ? kpi.tooltipId : kpi.tooltipEn;
  const secondaryText = lang === 'ID' ? kpi.secondaryId : kpi.secondaryEn;
  const changeText = lang === 'ID' ? kpi.change : kpi.changeEn;
  const formattedValue = formatKpiValue(kpi, lang);
  const toneClass = TONE_CLASSES[kpi.tone] || TONE_CLASSES.orange;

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
      className={`relative flex flex-col justify-between rounded-2xl border p-4 shadow-2xs transition-colors ${toneClass}`}
    >
      {/* Top row: Label + Info Tooltip */}
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-xs font-semibold leading-snug text-[var(--app-text-secondary)]">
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
                ? `Penjelasan metrik ${title}`
                : `Metric info for ${title}`
            }
            className="flex h-7 w-7 -mr-1 -mt-1 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {tooltipOpen && (
            <div
              role="tooltip"
              className="absolute right-0 top-[calc(100%+6px)] z-30 w-56 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-2.5 text-[11px] leading-relaxed text-[var(--app-text-primary)] shadow-lg"
            >
              {tooltipText}
            </div>
          )}
        </div>
      </div>

      {/* Main Value */}
      <div className="my-3">
        <p className="text-xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums xl:text-[22px]">
          {formattedValue}
        </p>
      </div>

      {/* Bottom row: Trend Badge + Context Comparison */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 font-bold tabular-nums ${
            kpi.isPositive
              ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
          }`}
        >
          {kpi.isPositive ? (
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{changeText}</span>
        </span>
        <span className="font-medium text-[var(--app-text-secondary)]">
          {secondaryText}
        </span>
      </div>
    </article>
  );
}
