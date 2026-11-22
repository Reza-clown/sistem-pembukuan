import React from 'react';
import { Award } from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

export default function PerformanceMarginCard({
  summary,
  periodShortLabel,
  onInspectProfitLoss,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const fmtPct = (num, dec = 1) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(Number(num) || 0);

  const weeklyTargetPct = summary?.weeklyTargetPct ?? 88;
  const grossMargin = summary?.grossMarginPct ?? 48.5;
  const netMargin = summary?.netProfitMarginPct ?? 22.65;
  const grossProfit = summary?.grossProfit ?? 119070000;
  const netProfit = summary?.netProfitAfterTax ?? 55595000;

  return (
    <section
      aria-labelledby="performance-margin-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Award className="h-4 w-4" />
          </div>
          <h2
            id="performance-margin-heading"
            className="truncate text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {copy.performanceTitle}
          </h2>
        </div>

        <span className="shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {periodShortLabel}
        </span>
      </div>

      {/* Rank 1 & Rank 2 Financial Margin Leaders */}
      <ul className="space-y-2.5">
        <li>
          <button
            type="button"
            onClick={onInspectProfitLoss}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-200/70 bg-amber-50/50 p-3 text-left transition-colors hover:border-orange-300 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-amber-900/40 dark:bg-amber-950/20 dark:hover:bg-amber-950/40"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[11px] font-extrabold text-amber-800 tabular-nums dark:bg-amber-950/80 dark:text-amber-300">
                #1
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId ? 'Laba Kotor Gerai' : 'Outlet Gross Profit'}
                </p>
                <p className="truncate text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  Gross Margin {fmtPct(grossMargin, 1)}%
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xs font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
              +{formatRupiah(grossProfit, true)}
            </span>
          </button>
        </li>

        <li>
          <button
            type="button"
            onClick={onInspectProfitLoss}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-left transition-colors hover:border-orange-200 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-orange-500/30 dark:hover:bg-slate-800/70"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[11px] font-extrabold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                #2
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId ? 'Laba Bersih Akhir' : 'Final Net Profit'}
                </p>
                <p className="truncate text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  Net Margin {fmtPct(netMargin, 2)}%
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xs font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
              +{formatRupiah(netProfit, true)}
            </span>
          </button>
        </li>
      </ul>

      {/* Weekly Target Progress */}
      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            {isId ? 'Target Omzet Tim Mingguan' : 'Weekly Team Revenue Target'}
          </span>
          <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
            {weeklyTargetPct}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={weeklyTargetPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={
            isId ? 'Progress target omzet tim mingguan' : 'Weekly team revenue target progress'
          }
          className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-[#C24615] transition-all dark:bg-[#D9531E]"
            style={{ width: `${Math.min(100, Math.max(0, weeklyTargetPct))}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
          {isId
            ? `Operating Margin: ${fmtPct(summary?.operatingMarginPct ?? 32.65, 2)}% • Perbandingan vs periode sebelumnya`
            : `Operating Margin: ${fmtPct(summary?.operatingMarginPct ?? 32.65, 2)}% • Compared to prior period`}
        </p>
      </div>
    </section>
  );
}
