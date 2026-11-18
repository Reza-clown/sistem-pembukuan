import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { formatKpiValue } from '../../services/dashboardService';

const TONE_CLASSES = {
  orange:
    'bg-[#FFF8F2] border-[#FDE2CE] dark:bg-[#191B24] dark:border-orange-500/25',
  emerald:
    'bg-[#F4FCF7] border-[#D3F3DF] dark:bg-[#141E1D] dark:border-emerald-500/25',
  sky:
    'bg-[#F4F9FF] border-[#D6E8FE] dark:bg-[#141B27] dark:border-sky-500/25',
  amber:
    'bg-[#FEFDF2] border-[#F6EDBD] dark:bg-[#1D1C17] dark:border-amber-500/25',
  rose:
    'bg-[#FFF6F6] border-[#FADADA] dark:bg-[#1E171D] dark:border-rose-500/25',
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
        <h2 className="text-xs font-semibold leading-snug text-slate-600 dark:text-slate-300">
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
            className="flex h-7 w-7 -mr-1 -mt-1 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-black/5 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {tooltipOpen && (
            <div
              role="tooltip"
              className="absolute right-0 top-[calc(100%+6px)] z-30 w-56 rounded-xl border border-slate-200 bg-slate-900 p-2.5 text-[11px] leading-relaxed text-slate-100 shadow-lg dark:border-slate-700 dark:bg-slate-800"
            >
              {tooltipText}
            </div>
          )}
        </div>
      </div>

      {/* Main Value */}
      <div className="my-3">
        <p className="text-xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white xl:text-[22px]">
          {formattedValue}
        </p>
      </div>

      {/* Bottom row: Trend Badge + Context Comparison */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-bold tabular-nums ${
            kpi.isPositive
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
          }`}
        >
          {kpi.isPositive ? (
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{changeText}</span>
        </span>
        <span className="font-medium text-slate-600 dark:text-slate-400">
          {secondaryText}
        </span>
      </div>
    </article>
  );
}
