import React from 'react';
import { BookOpen, ReceiptText, Wallet } from 'lucide-react';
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
  const expenseCount = Number(kpis.expenseCount ?? 0) || 0;
  const incomeTotal = Number(kpis.incomeTotal ?? kpis.totalIncome ?? 0) || 0;
  const expenseTotal = Number(kpis.expenseTotal ?? kpis.totalExpense ?? 0) || 0;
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
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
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
        label={copy.kpiExpenseTitle || (isId ? 'Total Pengeluaran' : 'Total Expenses')}
        icon={ReceiptText}
        iconTone={expenseTotal > 0 ? 'negative' : 'muted'}
        value={formatRupiah(expenseTotal)}
        valueTone={expenseTotal > 0 ? 'negative' : 'default'}
        footerText={
          isId
            ? `${formatNumber(expenseCount, lang)} transaksi • ${activePeriodText}`
            : `${formatNumber(expenseCount, lang)} transactions • ${activePeriodText}`
        }
      />
    </section>
  );
}
