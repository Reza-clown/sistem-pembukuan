import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Lock,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

function formatPctDisplay(value, lang = 'ID') {
  const absVal = Math.abs(Number(value) || 0);
  const formatted = new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US', {
    minimumFractionDigits: absVal % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(absVal);
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${formatted}%`;
}

function formatSurplusCurrency(value) {
  const numeric = Math.round(Number(value) || 0);
  if (numeric < 0) {
    return `-${formatRupiah(Math.abs(numeric), true)}`;
  }
  return formatRupiah(numeric, true);
}

export default function TransactionSummaryCards({
  kpis,
  periodShortLabel,
  comparisonLabel,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const countDelta = kpis.countChangePct;
  const incomeDelta = kpis.incomeChangePct;
  const expenseDelta = kpis.expenseChangePct;

  const formattedMargin = new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(kpis.incomeTotal > 0 ? kpis.marginPercent : 0);

  const surplusHealth =
    kpis.netSurplus < 0
      ? {
          label: isId ? 'Defisit' : 'Deficit',
          color: 'text-[var(--app-danger-text)]',
          Icon: AlertTriangle,
        }
      : kpis.incomeTotal === 0
        ? {
            label: isId ? 'Netral' : 'Neutral',
            color: 'text-[var(--app-text-secondary)]',
            Icon: CheckCircle2,
          }
        : kpis.marginPercent < 20
          ? {
              label: isId ? 'Perlu Pantau' : 'Watch Margin',
              color: 'text-[var(--app-warning-text)]',
              Icon: AlertTriangle,
            }
          : {
              label: isId ? 'Aman' : 'Healthy',
              color: 'text-[var(--app-success-text)]',
              Icon: CheckCircle2,
            };

  const SurplusIcon = surplusHealth.Icon;

  return (
    <section
      aria-label={isId ? 'Ringkasan Finansial Transaksi' : 'Transaction Financial Summary'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Total Transactions */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiTotalTitle}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <BookOpen className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
            {kpis.totalCount} {copy.transactionsUnit}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            {countDelta !== null ? (
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  countDelta >= 0
                    ? 'text-[var(--app-success-text)]'
                    : 'text-[var(--app-danger-text)]'
                }`}
              >
                {countDelta >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="tabular-nums">
                  {formatPctDisplay(countDelta, lang)}
                </span>
                <span className="font-medium text-[var(--app-text-secondary)]">
                  vs {comparisonLabel}
                </span>
              </span>
            ) : (
              <span className="font-medium text-[var(--app-text-muted)]">
                {isId ? 'Periode baru' : 'New period'}
              </span>
            )}
          </div>
        </div>
      </article>

      {/* 2. Cash Inflow */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiIncomeTitle}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
          >
            <ArrowDown className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
            <span className="text-[var(--app-success-text)]">+</span>
            {formatRupiah(kpis.incomeTotal, true)}
          </p>

          <p className="mt-2 flex items-center gap-1.5 text-xs">
            {incomeDelta !== null ? (
              <>
                {incomeDelta >= 0 ? (
                  <TrendingUp
                    className="h-3.5 w-3.5 shrink-0 text-[var(--app-success-text)]"
                    aria-hidden="true"
                  />
                ) : (
                  <TrendingDown
                    className="h-3.5 w-3.5 shrink-0 text-[var(--app-danger-text)]"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`font-semibold tabular-nums ${
                    incomeDelta >= 0
                      ? 'text-[var(--app-success-text)]'
                      : 'text-[var(--app-danger-text)]'
                  }`}
                >
                  {formatPctDisplay(incomeDelta, lang)}
                </span>
                <span className="font-medium text-[var(--app-text-secondary)]">
                  vs {comparisonLabel}
                </span>
              </>
            ) : (
              <span className="font-medium text-[var(--app-text-muted)]">
                {periodShortLabel}
              </span>
            )}
          </p>
        </div>
      </article>

      {/* 3. Cash Outflow */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiExpenseTitle}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]"
          >
            <ArrowUp className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
            <span className="text-[var(--app-danger-text)]">-</span>
            {formatRupiah(kpis.expenseTotal, true)}
          </p>

          <p className="mt-2 flex items-center gap-1.5 text-xs">
            {expenseDelta !== null ? (
              <>
                {expenseDelta > 0 ? (
                  <TrendingUp
                    className="h-3.5 w-3.5 shrink-0 text-[var(--app-danger-text)]"
                    aria-hidden="true"
                  />
                ) : (
                  <TrendingDown
                    className="h-3.5 w-3.5 shrink-0 text-[var(--app-success-text)]"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`font-semibold tabular-nums ${
                    expenseDelta > 0
                      ? 'text-[var(--app-danger-text)]'
                      : 'text-[var(--app-success-text)]'
                  }`}
                >
                  {formatPctDisplay(expenseDelta, lang)}
                </span>
                <span className="font-medium text-[var(--app-text-secondary)]">
                  vs {comparisonLabel}
                </span>
              </>
            ) : (
              <span className="font-medium text-[var(--app-text-muted)]">
                {periodShortLabel}
              </span>
            )}
          </p>
        </div>
      </article>

      {/* 4. Net Cash Surplus */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiSurplusTitle}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Lock className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p
            className={`text-2xl font-extrabold tracking-tight tabular-nums ${
              kpis.netSurplus < 0
                ? 'text-[var(--app-danger-text)]'
                : 'text-[var(--app-text-primary)]'
            }`}
          >
            {formatSurplusCurrency(kpis.netSurplus)}
          </p>

          <p className="mt-2 flex items-center gap-1.5 text-xs">
            <SurplusIcon
              className={`h-3.5 w-3.5 shrink-0 ${surplusHealth.color}`}
              aria-hidden="true"
            />
            <span className={`font-semibold ${surplusHealth.color}`}>
              {surplusHealth.label}
            </span>
            <span className="text-[var(--app-text-muted)]" aria-hidden="true">
              •
            </span>
            <span className="font-medium text-[var(--app-text-secondary)] tabular-nums">
              margin {formattedMargin}%
            </span>
          </p>
        </div>
      </article>
    </section>
  );
}
