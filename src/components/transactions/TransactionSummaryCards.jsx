import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Wallet,
} from 'lucide-react';
import KpiCard from '../ui/KpiCard';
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
    return `-${formatRupiah(Math.abs(numeric))}`;
  }
  return formatRupiah(numeric);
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
  const netSurplus =
    Number(kpis.netSurplus ?? kpis.netCashFlow ?? incomeTotal - expenseTotal) || 0;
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
  const formattedExpenseRatio = formatPercent(
    incomeTotal > 0 ? expenseRatioPct : 0,
    lang,
  );

  const surplusBadge =
    netSurplus < 0
      ? { label: isId ? 'Defisit' : 'Deficit', tone: 'negative' }
      : incomeTotal === 0
        ? { label: isId ? 'Netral' : 'Neutral', tone: 'neutral' }
        : marginPercent < 20
          ? { label: isId ? 'Perlu Pantau' : 'Watch Margin', tone: 'warning' }
          : { label: isId ? 'Aman' : 'Healthy', tone: 'positive' };

  return (
    <section
      aria-label={isId ? 'Ringkasan Finansial Transaksi' : 'Transaction Financial Summary'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <KpiCard
        label={copy.kpiTotalTitle}
        icon={BookOpen}
        iconTone="primary"
        value={formatNumber(activeCount, lang)}
        valueSuffix={copy.transactionsUnit}
        footerText={
          isId
            ? `${formatNumber(incomeCount, lang)} pemasukan • ${formatNumber(expenseCount, lang)} pengeluaran`
            : `${formatNumber(incomeCount, lang)} income • ${formatNumber(expenseCount, lang)} expense`
        }
      />

      <KpiCard
        label={copy.kpiIncomeTitle}
        icon={ArrowDownLeft}
        iconTone="positive"
        valuePrefix="+"
        valuePrefixTone="positive"
        value={formatRupiah(incomeTotal)}
        footerText={
          isId
            ? `Rata-rata ${formatRupiah(avgIncome)}/nota`
            : `Avg ${formatRupiah(avgIncome)}/order`
        }
      />

      <KpiCard
        label={copy.kpiExpenseTitle}
        icon={ArrowUpRight}
        iconTone="negative"
        valuePrefix="-"
        valuePrefixTone="negative"
        value={formatRupiah(expenseTotal)}
        badgeText={`${formattedExpenseRatio}%`}
        badgeTone={expenseRatioPct >= 80 ? 'warning' : 'neutral'}
        footerText={isId ? 'dari arus masuk' : 'of cash inflow'}
      />

      <KpiCard
        label={copy.kpiSurplusTitle}
        icon={Wallet}
        iconTone={netSurplus < 0 ? 'negative' : 'primary'}
        value={formatSurplusCurrency(netSurplus)}
        valueTone={netSurplus < 0 ? 'negative' : 'default'}
        badgeText={surplusBadge.label}
        badgeTone={surplusBadge.tone}
        footerText={`Margin ${formattedMargin}%`}
      />
    </section>
  );
}
