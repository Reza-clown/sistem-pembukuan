import React, { useState } from 'react';
import {
  Info,
  Layers,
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
  comparisonLabel,
  lang,
}) {
  const isId = lang === 'ID';
  const [showCostBreakdown, setShowCostBreakdown] = useState(false);
  const [showProfitNote, setShowProfitNote] = useState(false);

  const fmtPct = (num, decimals = 1) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Number(num) || 0);

  const fmtCount = (num) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(
      Math.max(0, Math.round(Number(num) || 0)),
    );

  const revDelta = summary.revenueDeltaPct;
  const hasRevDelta =
    revDelta !== null &&
    revDelta !== undefined &&
    Number.isFinite(Number(revDelta));
  const isRevUp = !hasRevDelta || Number(revDelta) >= 0;

  const costRatio = Number(summary.costToRevenueRatioPct) || 0;
  const netProfit = Number(summary.netProfitAfterTax) || 0;
  const grossMargin = Number(summary.grossMarginPct) || 0;

  return (
    <section
      aria-label={isId ? 'Ringkasan Laporan Keuangan' : 'Financial Summary'}
      className="space-y-4"
    >
      {/* 4 Unified Core KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={isId ? 'Total Pendapatan' : 'Total Revenue'}
          icon={Wallet}
          iconTone="primary"
          value={formatRupiah(summary.netRevenue)}
          badgeText={
            hasRevDelta
              ? `${Number(revDelta) >= 0 ? '+' : ''}${fmtPct(revDelta, 1)}%`
              : null
          }
          badgeTone={hasRevDelta ? (isRevUp ? 'positive' : 'negative') : 'neutral'}
          badgeTrend={hasRevDelta ? (isRevUp ? 'up' : 'down') : null}
          footerText={
            hasRevDelta
              ? comparisonLabel
              : isId
                ? `${fmtCount(summary.totalActiveCount || summary.completedOrdersCount)} transaksi aktif • ${periodShortLabel}`
                : `${fmtCount(summary.totalActiveCount || summary.completedOrdersCount)} active entries • ${periodShortLabel}`
          }
          tooltip={
            isId
              ? 'Total pemasukan dari seluruh transaksi aktif (tidak dibatalkan) pada periode terpilih.'
              : 'Total revenue from all active (non-cancelled) sales transactions in the selected period.'
          }
        />

        <KpiCard
          label={isId ? 'Total Beban' : 'Total Expenses'}
          icon={ReceiptText}
          iconTone="muted"
          value={formatRupiah(summary.totalCogsAndOpex)}
          footerAction={{
            label: `${fmtPct(costRatio, 1)}% ${isId ? 'dari omzet' : 'of revenue'}`,
            onClick: () => setShowCostBreakdown((p) => !p),
            tone: costRatio >= 80 ? 'warning' : 'neutral',
            expanded: showCostBreakdown,
            showChevron: expenseAccounts.length > 0,
            disabled: expenseAccounts.length === 0,
          }}
          tooltip={
            isId
              ? 'Seluruh pengeluaran tercatat meliputi bahan baku, kemasan, dan biaya operasional toko.'
              : 'All recorded expenses including raw materials, packaging, and operating costs.'
          }
        />

        <KpiCard
          label={isId ? 'Laba Bersih' : 'Net Profit'}
          icon={TrendingUp}
          iconTone={netProfit < 0 ? 'negative' : 'positive'}
          value={
            netProfit < 0
              ? `-${formatRupiah(Math.abs(netProfit))}`
              : formatRupiah(netProfit)
          }
          valueTone={netProfit < 0 ? 'negative' : netProfit > 0 ? 'positive' : 'default'}
          footerAction={{
            label: `Margin ${fmtPct(summary.netProfitMarginPct, 1)}%`,
            onClick: () => setShowProfitNote((p) => !p),
            tone: netProfit < 0 ? 'negative' : netProfit > 0 ? 'positive' : 'neutral',
            expanded: showProfitNote,
            showChevron: true,
          }}
          tooltip={
            isId
              ? 'Total pendapatan dikurangi seluruh beban (bahan baku, kemasan, dan operasional) pada periode terpilih.'
              : 'Total revenue minus all recorded expenses (materials, packaging, and operations) in the selected period.'
          }
        />

        <KpiCard
          label={isId ? 'Laba Kotor' : 'Gross Profit'}
          icon={Layers}
          iconTone="muted"
          value={formatRupiah(summary.grossProfit)}
          valueTone={summary.grossProfit < 0 ? 'negative' : 'default'}
          badgeText={`Gross Margin ${fmtPct(grossMargin, 1)}%`}
          badgeTone={
            grossMargin < 0
              ? 'negative'
              : grossMargin >= 40
                ? 'positive'
                : grossMargin > 0
                  ? 'warning'
                  : 'neutral'
          }
          tooltip={
            isId
              ? 'Total pendapatan dikurangi pengeluaran bahan baku & kemasan sebelum biaya operasional lainnya.'
              : 'Total revenue minus raw materials & packaging expenses before other operating costs.'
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
                {isId ? 'Ringkasan Perhitungan Laba:' : 'Profit Calculation Summary:'}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--app-text-secondary)] tabular-nums">
                {isId
                  ? `Pendapatan ${formatRupiah(summary.netRevenue)} dikurangi Bahan & Kemasan ${formatRupiah(summary.totalCogs)} = Laba Kotor ${formatRupiah(summary.grossProfit)} (${fmtPct(summary.grossMarginPct, 1)}%). Dikurangi Beban Operasional ${formatRupiah(summary.totalOpex)} = Laba Bersih ${formatRupiah(summary.netProfitAfterTax)} (${fmtPct(summary.netProfitMarginPct, 2)}%).`
                  : `Revenue ${formatRupiah(summary.netRevenue)} minus Materials ${formatRupiah(summary.totalCogs)} = Gross Profit ${formatRupiah(summary.grossProfit)}. Minus OPEX ${formatRupiah(summary.totalOpex)} = Net Profit ${formatRupiah(summary.netProfitAfterTax)}.`}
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

      {/* Expandable Real Expense Category Breakdown */}
      {showCostBreakdown && expenseAccounts.length > 0 && (
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId ? 'Rincian Beban per Kategori Riil' : 'Actual Expense Breakdown'}
              </h3>
              <p className="text-[11px] text-[var(--app-text-secondary)] tabular-nums">
                {isId
                  ? `Total ${formatRupiah(summary.totalCogsAndOpex)} dari ${expenseAccounts.length} kategori pengeluaran tercatat.`
                  : `Total ${formatRupiah(summary.totalCogsAndOpex)} across ${expenseAccounts.length} recorded expense categories.`}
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
