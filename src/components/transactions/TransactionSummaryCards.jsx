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
          color: 'text-rose-700 dark:text-rose-400',
          Icon: AlertTriangle,
        }
      : kpis.incomeTotal === 0
        ? {
            label: isId ? 'Netral' : 'Neutral',
            color: 'text-slate-600 dark:text-slate-300',
            Icon: CheckCircle2,
          }
        : kpis.marginPercent < 20
          ? {
              label: isId ? 'Perlu Pantau' : 'Watch Margin',
              color: 'text-amber-700 dark:text-amber-300',
              Icon: AlertTriangle,
            }
          : {
              label: isId ? 'Aman' : 'Healthy',
              color: 'text-emerald-700 dark:text-emerald-300',
              Icon: CheckCircle2,
            };

  const SurplusIcon = surplusHealth.Icon;

  return (
    <section
      aria-label={isId ? 'Ringkasan Finansial Transaksi' : 'Transaction Financial Summary'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Total Transactions */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiTotalTitle}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <BookOpen className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {kpis.totalCount} {copy.transactionsUnit}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            {countDelta !== null ? (
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  countDelta >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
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
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {isId ? `dibanding ${comparisonLabel}` : `vs ${comparisonLabel}`}
                </span>
              </span>
            ) : (
              <span className="font-medium text-slate-500 dark:text-slate-400">
                {isId
                  ? `Belum ada data pembanding ${comparisonLabel}`
                  : `No prior data for ${comparisonLabel}`}
              </span>
            )}
          </div>
          {kpis.cancelledCount > 0 && (
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isId
                ? `${kpis.cancelledCount} transaksi dibatalkan tidak dihitung`
                : `${kpis.cancelledCount} voided excluded`}
            </p>
          )}
        </div>
      </article>

      {/* 2. Cash Inflow */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiIncomeTitle} ({periodShortLabel})
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            <ArrowDown className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
            <span className="text-emerald-700 dark:text-emerald-400">+</span>
            {formatRupiah(kpis.incomeTotal, true)}
          </p>

          <p className="mt-2 flex items-center gap-1.5 text-xs">
            {incomeDelta !== null ? (
              <>
                {incomeDelta >= 0 ? (
                  <TrendingUp
                    className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <TrendingDown
                    className="h-3.5 w-3.5 shrink-0 text-rose-700 dark:text-rose-400"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`font-semibold tabular-nums ${
                    incomeDelta >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {formatPctDisplay(incomeDelta, lang)}
                </span>
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {isId ? `omzet vs ${comparisonLabel}` : `revenue vs ${comparisonLabel}`}
                </span>
              </>
            ) : (
              <span className="font-medium text-slate-500 dark:text-slate-400">
                {isId
                  ? `Belum ada pemasukan di ${comparisonLabel}`
                  : `No inflow recorded in ${comparisonLabel}`}
              </span>
            )}
          </p>
        </div>
      </article>

      {/* 3. Cash Outflow (Rising expense is treated as cost pressure, never positive) */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiExpenseTitle} ({periodShortLabel})
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
          >
            <ArrowUp className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
            <span className="text-rose-700 dark:text-rose-400">-</span>
            {formatRupiah(kpis.expenseTotal, true)}
          </p>

          <p className="mt-2 flex items-center gap-1.5 text-xs">
            {expenseDelta !== null ? (
              <>
                {expenseDelta > 0 ? (
                  <TrendingUp
                    className="h-3.5 w-3.5 shrink-0 text-rose-700 dark:text-rose-400"
                    aria-hidden="true"
                  />
                ) : (
                  <TrendingDown
                    className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`font-semibold tabular-nums ${
                    expenseDelta > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatPctDisplay(expenseDelta, lang)}
                </span>
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {isId
                    ? expenseDelta > 0
                      ? 'beban bahan baku & operasional'
                      : 'hemat beban operasional'
                    : expenseDelta > 0
                      ? 'materials & operating cost up'
                      : 'operating cost reduced'}
                </span>
              </>
            ) : (
              <span className="font-medium text-slate-500 dark:text-slate-400">
                {isId
                  ? `Belum ada beban di ${comparisonLabel}`
                  : `No outflow recorded in ${comparisonLabel}`}
              </span>
            )}
          </p>
        </div>
      </article>

      {/* 4. Net Cash Surplus */}
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.kpiSurplusTitle}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Lock className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p
            className={`text-2xl font-extrabold tracking-tight tabular-nums ${
              kpis.netSurplus < 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-[#C24615] dark:text-orange-400'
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
            <span className="text-slate-400" aria-hidden="true">
              •
            </span>
            <span className="font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {isId
                ? `margin profit ${formattedMargin}%`
                : `profit margin ${formattedMargin}%`}
            </span>
          </p>
        </div>
      </article>
    </section>
  );
}
