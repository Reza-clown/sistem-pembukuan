import React from 'react';
import { Award } from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

function PerformanceMarginCard({
  summary,
  periodShortLabel,
  netMarginTargetPct = 32,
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
      className="surface-card rounded-2xl p-5 transition-colors"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Award className="h-4 w-4" />
          </div>
          <h2
            id="performance-margin-heading"
            className="truncate text-sm font-bold text-[var(--app-text-primary)]"
          >
            {copy.performanceTitle}
          </h2>
        </div>

        <span className="shrink-0 text-[11px] font-medium text-[var(--app-text-secondary)]">
          {periodShortLabel}
        </span>
      </div>

      {/* Rank 1 & Rank 2 Financial Margin Leaders */}
      <ul className="space-y-2.5">
        <li>
          <button
            type="button"
            onClick={onInspectProfitLoss}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--app-primary-light)] text-[11px] font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                #1
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                  {isId ? 'Laba Kotor' : 'Gross Profit'}
                </p>
                <p className="truncate text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                  Margin {fmtPct(grossMargin, 1)}%
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xs font-bold text-[var(--app-success-text)] tabular-nums">
              +{formatRupiah(grossProfit, true)}
            </span>
          </button>
        </li>

        <li>
          <button
            type="button"
            onClick={onInspectProfitLoss}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[11px] font-extrabold text-[var(--app-text-secondary)] tabular-nums">
                #2
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                  {isId ? 'Laba Bersih' : 'Net Profit'}
                </p>
                <p className="truncate text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                  Margin {fmtPct(netMargin, 2)}% • {isId ? 'Target' : 'Target'} {fmtPct(netMarginTargetPct, 1)}%{' '}
                  <span
                    className={
                      Number(netMargin) >= Number(netMarginTargetPct)
                        ? 'font-bold text-[var(--app-success-text)]'
                        : 'font-bold text-[var(--app-warning-text)]'
                    }
                  >
                    ({Number(netMargin) >= Number(netMarginTargetPct) ? (isId ? 'Tercapai' : 'Met') : (isId ? 'Di Bawah' : 'Below')})
                  </span>
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xs font-bold text-[var(--app-success-text)] tabular-nums">
              +{formatRupiah(netProfit, true)}
            </span>
          </button>
        </li>
      </ul>

      {/* Weekly Target Progress */}
      <div className="mt-4 border-t border-[var(--app-divider)] pt-3">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--app-text-secondary)]">
            {isId ? 'Target Omzet Mingguan' : 'Weekly Revenue Target'}
          </span>
          <span className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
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
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]"
        >
          <div
            className="h-full rounded-full bg-[var(--app-primary)] transition-all"
            style={{ width: `${Math.min(100, Math.max(0, weeklyTargetPct))}%` }}
          />
        </div>
      </div>
    </section>
  );
}

export default React.memo(PerformanceMarginCard);
