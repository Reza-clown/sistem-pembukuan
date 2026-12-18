import React from 'react';
import { BookOpen, ReceiptText, TrendingUp, Wallet } from 'lucide-react';
import KpiCard from '../ui/KpiCard';
import { formatRupiah } from '../../utils/currency';

function formatNumber(value, lang = 'ID') {
  return new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US').format(
    Math.round(Number(value) || 0),
  );
}

export default function TransactionSummaryCards({
  kpis,
  periodShortLabel,
  periodLabel,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const activeCount = Number(kpis.activeCount ?? kpis.totalCount ?? 0) || 0;
  const incomeCount = Number(kpis.incomeCount ?? 0) || 0;
  const incomeTotal = Number(kpis.incomeTotal ?? kpis.totalIncome ?? 0) || 0;
  const productProfit = Math.round(Number(kpis.productProfit ?? 0) || 0);
  const hppTotal = Math.round(Number(kpis.hppTotal ?? 0) || 0);
  const profitMarginPct =
    kpis.productProfitMarginPct != null
      ? Number(kpis.productProfitMarginPct) || 0
      : incomeTotal > 0
        ? Math.round((productProfit / incomeTotal) * 1000) / 10
        : 0;
  const formattedProfitMargin = isId
    ? String(profitMarginPct).replace('.', ',')
    : String(profitMarginPct);
  const avgIncome =
    kpis.avgIncome != null
      ? Math.round(Number(kpis.avgIncome) || 0)
      : incomeCount > 0
        ? Math.round(incomeTotal / incomeCount)
        : 0;

  const activePeriodText =
    periodLabel || periodShortLabel || (isId ? 'Semua' : 'All');

  return (
    <section
      aria-label={isId ? 'Ringkasan Transaksi' : 'Transaction Summary'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <KpiCard
        label={copy.kpiTotalTitle}
        icon={BookOpen}
        iconTone="primary"
        value={formatNumber(activeCount, lang)}
        valueSuffix={copy.transactionsUnit}
        footerText={activePeriodText}
      />

      <KpiCard
        label={copy.kpiIncomeTitle}
        icon={Wallet}
        iconTone="primary"
        value={formatRupiah(incomeTotal)}
        footerText={
          isId
            ? `Rata-rata ${formatRupiah(avgIncome)}/nota`
            : `Avg ${formatRupiah(avgIncome)}/order`
        }
      />

      <KpiCard
        label={copy.kpiProfitTitle || (isId ? 'Total Profit' : 'Total Profit')}
        icon={TrendingUp}
        iconTone={
          productProfit > 0
            ? 'positive'
            : productProfit < 0
              ? 'negative'
              : 'muted'
        }
        value={formatRupiah(productProfit)}
        valueTone={
          productProfit > 0
            ? 'positive'
            : productProfit < 0
              ? 'negative'
              : 'default'
        }
        badgeText={
          incomeTotal > 0 ? `${formattedProfitMargin}%` : undefined
        }
        badgeTone={
          productProfit > 0
            ? 'positive'
            : productProfit < 0
              ? 'negative'
              : 'neutral'
        }
        footerText={
          isId
            ? `Modal ${formatRupiah(hppTotal)}`
            : `Cost ${formatRupiah(hppTotal)}`
        }
      />

      <KpiCard
        label={copy.kpiExpenseTitle || (isId ? 'Total Pengeluaran' : 'Total Expenses')}
        icon={ReceiptText}
        iconTone={hppTotal > 0 ? 'negative' : 'muted'}
        value={formatRupiah(hppTotal)}
        valueTone={hppTotal > 0 ? 'negative' : 'default'}
        footerText={
          isId
            ? `Harga beli produk • ${activePeriodText}`
            : `Product buy price • ${activePeriodText}`
        }
      />
    </section>
  );
}
