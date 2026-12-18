import React from 'react';
import {
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import KpiCard from '../ui/KpiCard';
import { formatRupiah } from '../../utils/currency';

function FinancialSummaryCards({
  summary,
  periodShortLabel,
  lang,
}) {
  const isId = lang === 'ID';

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
      {/* 3 Core KPI Cards: Total Pendapatan, Pengeluaran (Modal Harga Beli), Profit */}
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
          badgeText={`${fmtPct(expenseRatio, 1)}% ${isId ? 'dari pendapatan' : 'of revenue'}`}
          badgeTone={expenseRatio >= 80 ? 'warning' : 'neutral'}
          footerText={isId ? 'Modal harga beli produk' : 'Product buy price cost'}
          tooltip={
            isId
              ? 'Total pengeluaran modal otomatis berdasarkan Harga Beli produk yang terjual pada periode aktif.'
              : 'Total automatic cost of goods based on the Buy Price of sold products in the active period.'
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
          badgeText={`Margin ${fmtPct(profitMarginPct, 1)}%`}
          badgeTone={isProfitPositive ? 'positive' : 'negative'}
          footerText={isId ? 'Selisih Harga Jual & Beli' : 'Selling vs Buy Price margin'}
          tooltip={
            isId
              ? 'Profit otomatis dihitung dari Total Pendapatan dikurangi Pengeluaran (Harga Beli produk terjual).'
              : 'Automatically calculated as Total Revenue minus Expenses (Buy Price of sold products).'
          }
        />
      </div>
    </section>
  );
}

export default React.memo(FinancialSummaryCards);
