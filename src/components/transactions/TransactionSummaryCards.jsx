import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

function formatNumber(value, lang = 'ID') {
  return new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US').format(
    Math.round(Number(value) || 0),
  );
}

function formatPercent(value, lang = 'ID') {
  return new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Number(value) || 0);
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
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const activeCount = Number(kpis.activeCount ?? kpis.totalCount ?? 0) || 0;
  const incomeCount = Number(kpis.incomeCount ?? 0) || 0;
  const expenseCount = Number(kpis.expenseCount ?? 0) || 0;
  const incomeTotal = Number(kpis.incomeTotal ?? kpis.totalIncome ?? 0) || 0;
  const expenseTotal = Number(kpis.expenseTotal ?? kpis.totalExpense ?? 0) || 0;
  const netSurplus = Number(kpis.netSurplus ?? kpis.netCashFlow ?? incomeTotal - expenseTotal) || 0;
  const avgIncome =
    kpis.avgIncome != null
      ? Math.round(Number(kpis.avgIncome) || 0)
      : incomeCount > 0
        ? Math.round(incomeTotal / incomeCount)
        : 0;
  const expenseRatioPct =
    kpis.expenseRatioPct != null
      ? Number(kpis.expenseRatioPct) || 0
      : incomeTotal > 0
        ? Math.round((expenseTotal / incomeTotal) * 1000) / 10
        : 0;
  const marginPercent =
    kpis.marginPercent != null
      ? Number(kpis.marginPercent) || 0
      : incomeTotal > 0
        ? Math.round((netSurplus / incomeTotal) * 1000) / 10
        : 0;

  const formattedMargin = formatPercent(incomeTotal > 0 ? marginPercent : 0, lang);
  const formattedExpenseRatio = formatPercent(incomeTotal > 0 ? expenseRatioPct : 0, lang);

  const surplusHealth =
    netSurplus < 0
      ? {
          label: isId ? 'Defisit' : 'Deficit',
          color: 'text-[var(--app-danger-text)]',
          Icon: AlertTriangle,
        }
      : incomeTotal === 0
        ? {
            label: isId ? 'Netral' : 'Neutral',
            color: 'text-[var(--app-text-secondary)]',
            Icon: CheckCircle2,
          }
        : marginPercent < 20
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
            {formatNumber(activeCount, lang)} {copy.transactionsUnit}
          </p>

          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${formatNumber(incomeCount, lang)} pemasukan • ${formatNumber(expenseCount, lang)} pengeluaran`
              : `${formatNumber(incomeCount, lang)} income • ${formatNumber(expenseCount, lang)} expense`}
          </p>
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
            {formatRupiah(incomeTotal, true)}
          </p>

          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `Rata-rata ${formatRupiah(avgIncome, true)}/nota`
              : `Avg ${formatRupiah(avgIncome, true)}/order`}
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
            {formatRupiah(expenseTotal, true)}
          </p>

          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${formattedExpenseRatio}% dari arus masuk`
              : `${formattedExpenseRatio}% of cash inflow`}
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
              netSurplus < 0
                ? 'text-[var(--app-danger-text)]'
                : 'text-[var(--app-text-primary)]'
            }`}
          >
            {formatSurplusCurrency(netSurplus)}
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
              Margin {formattedMargin}%
            </span>
          </p>
        </div>
      </article>
    </section>
  );
}
