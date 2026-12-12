import React, { useState } from 'react';
import {
  Info,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import KpiCard from '../ui/KpiCard';
import { formatRupiah } from '../../utils/currency';

function FinancialSummaryCards({
  summary,
  expenseAccounts = [],
  periodShortLabel,
  lang,
}) {
  const isId = lang === 'ID';
  const [showCostBreakdown, setShowCostBreakdown] = useState(false);
  const [showProfitNote, setShowProfitNote] = useState(false);

  const fmtPct = (num, decimals = 1) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Number.isFinite(Number(num)) ? Number(num) : 0);

  const fmtCount = (num) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(
      Math.max(0, Math.round(Number(num) || 0)),
    );

  const netRevenue = Number(summary.netRevenue) || 0;
  const totalExpense = Number(summary.totalOpex ?? 0) || 0;
  const profit = netRevenue - totalExpense;
  const expenseRatio =
    netRevenue > 0 ? Math.round((totalExpense / netRevenue) * 1000) / 10 : 0;
  const profitMarginPct =
    netRevenue > 0 ? Math.round((profit / netRevenue) * 1000) / 10 : 0;

  const revDelta = summary.revenueDeltaPct;
  const hasRevDelta =
    revDelta !== null &&
    revDelta !== undefined &&
    Number.isFinite(Number(revDelta));
  const isRevUp = !hasRevDelta || Number(revDelta) >= 0;
  const isProfitPositive = profit >= 0;

  return (
    <section
      aria-label={isId ? 'Ringkasan Keuangan' : 'Financial Summary'}
      className="space-y-4"
    >
      {/* 3 Core KPI Cards: Total Pendapatan, Pengeluaran, Profit */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          label={isId ? 'Total Pendapatan' : 'Total Revenue'}
          icon={Wallet}
          iconTone="primary"
          value={formatRupiah(netRevenue)}
          badgeText={
            hasRevDelta
              ? `${Number(revDelta) >= 0 ? '+' : ''}${fmtPct(revDelta, 1)}%`
              : null
          }
          badgeTone={hasRevDelta ? (isRevUp ? 'positive' : 'negative') : 'neutral'}
          badgeTrend={hasRevDelta ? (isRevUp ? 'up' : 'down') : null}
          footerText={
            isId
              ? `${fmtCount(summary.completedOrdersCount || 0)} transaksi • ${periodShortLabel}`
              : `${fmtCount(summary.completedOrdersCount || 0)} transactions • ${periodShortLabel}`
          }
          tooltip={
            isId
              ? 'Total penjualan berstatus selesai pada periode aktif (tidak termasuk draft dan dibatalkan).'
              : 'Total revenue from completed sales in the active period (excludes drafts and cancelled orders).'
          }
        />

        <KpiCard
          label={isId ? 'Pengeluaran' : 'Expenses'}
          icon={ReceiptText}
          iconTone="muted"
          value={formatRupiah(totalExpense)}
          footerAction={{
            label: `${fmtPct(expenseRatio, 1)}% ${isId ? 'dari pendapatan' : 'of revenue'}`,
            onClick: () => setShowCostBreakdown((p) => !p),
            tone: expenseRatio >= 80 ? 'warning' : 'neutral',
            expanded: showCostBreakdown,
            showChevron: expenseAccounts.length > 0,
            disabled: expenseAccounts.length === 0,
          }}
          tooltip={
            isId
              ? 'Total seluruh pengeluaran tercatat pada periode aktif (sesuai daftar Pos Pengeluaran).'
              : 'Total recorded expenses in the active period.'
          }
        />

        <KpiCard
          label="Profit"
          icon={TrendingUp}
          iconTone={isProfitPositive ? 'positive' : 'negative'}
          value={
            profit < 0
              ? `-${formatRupiah(Math.abs(profit))}`
              : formatRupiah(profit)
          }
          valueTone={isProfitPositive ? 'positive' : 'negative'}
          footerAction={{
            label: `Margin ${fmtPct(profitMarginPct, 1)}%`,
            onClick: () => setShowProfitNote((p) => !p),
            tone: isProfitPositive ? 'positive' : 'negative',
            expanded: showProfitNote,
            showChevron: true,
          }}
          tooltip={
            isId
              ? 'Profit otomatis dihitung dari Total Pendapatan dikurangi Pengeluaran.'
              : 'Automatically calculated as Total Revenue minus Expenses.'
          }
        />
      </div>

      {/* Expandable Profit Formula Note */}
      {showProfitNote && (
        <div className="flex flex-col gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-3 text-xs text-[var(--app-text-primary)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-primary-accent)]"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-bold text-[var(--app-text-primary)]">
                {isId ? 'Perhitungan Profit Otomatis:' : 'Automatic Profit Formula:'}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--app-text-secondary)] tabular-nums">
                {isId
                  ? `Total Pendapatan ${formatRupiah(netRevenue)} - Pengeluaran ${formatRupiah(totalExpense)} = Profit ${profit < 0 ? `-${formatRupiah(Math.abs(profit))}` : formatRupiah(profit)} (Margin ${fmtPct(profitMarginPct, 1)}%).`
                  : `Total Revenue ${formatRupiah(netRevenue)} - Expenses ${formatRupiah(totalExpense)} = Profit ${profit < 0 ? `-${formatRupiah(Math.abs(profit))}` : formatRupiah(profit)} (Margin ${fmtPct(profitMarginPct, 1)}%).`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowProfitNote(false)}
            className="shrink-0 self-end rounded-lg px-2.5 py-1 text-[11px] font-bold text-[var(--app-primary-accent)] hover:opacity-80 sm:self-center"
          >
            {isId ? 'Tutup' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Expandable Real Expense Breakdown */}
      {showCostBreakdown && expenseAccounts.length > 0 && (
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId ? 'Rincian Pos Pengeluaran' : 'Expense Breakdown'}
              </h3>
              <p className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                {isId
                  ? `Total pengeluaran tercatat: ${formatRupiah(totalExpense)}`
                  : `Total recorded expenses: ${formatRupiah(totalExpense)}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCostBreakdown(false)}
              className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-[var(--app-primary-accent)] hover:opacity-80"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {expenseAccounts.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2.5"
              >
                <p className="truncate text-[11px] font-medium text-[var(--app-text-secondary)]">
                  {isId ? item.nameId : item.nameEn}
                </p>
                <p className="mt-1 text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(item.amount)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default React.memo(FinancialSummaryCards);
