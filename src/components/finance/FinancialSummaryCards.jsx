import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  ReceiptText,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

function TermTooltip({ label, explanation }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        aria-label={label}
        className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="tooltip"
          className="anim-tooltip-in absolute right-0 top-7 z-30 w-60 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-3 text-xs leading-relaxed font-medium text-[var(--app-text-secondary)] shadow-lg"
        >
          {explanation}
        </div>
      )}
    </div>
  );
}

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
  const hasRevDelta = revDelta !== null && revDelta !== undefined && Number.isFinite(Number(revDelta));
  const isRevUp = !hasRevDelta || Number(revDelta) >= 0;

  return (
    <section
      aria-label={isId ? 'Ringkasan Laporan Keuangan' : 'Financial Summary'}
      className="space-y-4"
    >
      {/* 4 Core KPI Cards: Total Pendapatan, Total Beban, Laba Bersih, Laba Kotor */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Pendapatan */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
              >
                <Wallet className="h-3.5 w-3.5" />
              </div>
              <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Total Pendapatan' : 'Total Revenue'}
              </h2>
            </div>
            <TermTooltip
              label={isId ? 'Penjelasan Total Pendapatan' : 'About Total Revenue'}
              explanation={
                isId
                  ? 'Total pemasukan dari seluruh transaksi aktif (tidak dibatalkan) pada periode terpilih.'
                  : 'Total revenue from all active (non-cancelled) sales transactions in the selected period.'
              }
            />
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(summary.netRevenue, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {fmtCount(summary.completedOrdersCount)}{' '}
              {isId ? 'transaksi' : 'orders'} • {periodShortLabel}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              {hasRevDelta ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                    isRevUp
                      ? 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                      : 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                  }`}
                >
                  {isRevUp ? (
                    <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>
                    {`${Number(revDelta) >= 0 ? '+' : ''}${fmtPct(revDelta, 1)}% ${comparisonLabel}`}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)] tabular-nums">
                  {isId
                    ? `${fmtCount(summary.totalActiveCount || summary.completedOrdersCount)} transaksi aktif`
                    : `${fmtCount(summary.totalActiveCount || summary.completedOrdersCount)} active entries`}
                </span>
              )}
            </div>
          </div>
        </article>

        {/* 2. Total Beban */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]"
              >
                <ReceiptText className="h-3.5 w-3.5" />
              </div>
              <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Total Beban' : 'Total Expenses'}
              </h2>
            </div>
            <TermTooltip
              label={isId ? 'Penjelasan Total Beban' : 'About Total Expenses'}
              explanation={
                isId
                  ? 'Seluruh pengeluaran tercatat meliputi bahan baku & kemasan (HPP) serta biaya operasional toko.'
                  : 'All recorded expenses including raw materials & packaging (COGS) and operating expenses.'
              }
            />
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(summary.totalCogsAndOpex, true)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `Bahan ${formatRupiah(summary.totalCogs, false)} • Ops ${formatRupiah(summary.totalOpex, false)}`
                : `COGS ${formatRupiah(summary.totalCogs, false)} • OPEX ${formatRupiah(summary.totalOpex, false)}`}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCostBreakdown((p) => !p)}
                aria-expanded={showCostBreakdown}
                disabled={expenseAccounts.length === 0}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-text-primary)] tabular-nums transition-colors hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] disabled:opacity-60"
              >
                <span>
                  {fmtPct(summary.costToRevenueRatioPct, 1)}%{' '}
                  {isId ? 'dari omzet' : 'of revenue'}
                </span>
                {expenseAccounts.length > 0 &&
                  (showCostBreakdown ? (
                    <ChevronUp className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  ))}
              </button>
            </div>
          </div>
        </article>

        {/* 3. Laba Bersih */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
              >
                <TrendingUp className="h-3.5 w-3.5" />
              </div>
              <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Laba Bersih' : 'Net Profit'}
              </h2>
            </div>
            <TermTooltip
              label={isId ? 'Penjelasan Laba Bersih' : 'About Net Profit'}
              explanation={
                isId
                  ? 'Total pendapatan dikurangi seluruh beban (bahan baku, kemasan, dan operasional) pada periode terpilih.'
                  : 'Total revenue minus all recorded expenses (materials, packaging, and operations) in the selected period.'
              }
            />
          </div>

          <div className="mt-3">
            <p
              className={`text-2xl font-extrabold tracking-tight tabular-nums ${
                summary.netProfitAfterTax < 0
                  ? 'text-[var(--app-danger-text)]'
                  : 'text-[var(--app-success-text)]'
              }`}
            >
              {summary.netProfitAfterTax < 0
                ? `-${formatRupiah(Math.abs(summary.netProfitAfterTax), true)}`
                : formatRupiah(summary.netProfitAfterTax, true)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `Laba Kotor: ${formatRupiah(summary.grossProfit, true)}`
                : `Gross Profit: ${formatRupiah(summary.grossProfit, true)}`}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowProfitNote((p) => !p)}
                aria-expanded={showProfitNote}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)] tabular-nums transition-opacity hover:opacity-90"
              >
                <span>Margin {fmtPct(summary.netProfitMarginPct, 1)}%</span>
                {showProfitNote ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </article>

        {/* 4. Laba Kotor */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]"
              >
                <Wallet className="h-3.5 w-3.5" />
              </div>
              <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Laba Kotor' : 'Gross Profit'}
              </h2>
            </div>
            <TermTooltip
              label={isId ? 'Penjelasan Laba Kotor' : 'About Gross Profit'}
              explanation={
                isId
                  ? 'Total pendapatan dikurangi pengeluaran bahan baku & kemasan sebelum biaya operasional lainnya.'
                  : 'Total revenue minus raw materials & packaging expenses before other operating costs.'
              }
            />
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(summary.grossProfit, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `Bahan & Kemasan: ${formatRupiah(summary.totalCogs, true)}`
                : `Materials & Pack: ${formatRupiah(summary.totalCogs, true)}`}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)] tabular-nums">
                <span>Gross Margin {fmtPct(summary.grossMarginPct, 1)}%</span>
              </span>
            </div>
          </div>
        </article>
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
                  ? `Pendapatan ${formatRupiah(summary.netRevenue, true)} dikurangi Bahan & Kemasan ${formatRupiah(summary.totalCogs, true)} = Laba Kotor ${formatRupiah(summary.grossProfit, true)} (${fmtPct(summary.grossMarginPct, 1)}%). Dikurangi Beban Operasional ${formatRupiah(summary.totalOpex, true)} = Laba Bersih ${formatRupiah(summary.netProfitAfterTax, true)} (${fmtPct(summary.netProfitMarginPct, 2)}%).`
                  : `Revenue ${formatRupiah(summary.netRevenue, true)} minus Materials ${formatRupiah(summary.totalCogs, true)} = Gross Profit ${formatRupiah(summary.grossProfit, true)}. Minus OPEX ${formatRupiah(summary.totalOpex, true)} = Net Profit ${formatRupiah(summary.netProfitAfterTax, true)}.`}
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
              <p className="text-[11px] text-[var(--app-text-secondary)]">
                {isId
                  ? `Total ${formatRupiah(summary.totalCogsAndOpex, true)} dari ${expenseAccounts.length} kategori pengeluaran tercatat.`
                  : `Total ${formatRupiah(summary.totalCogsAndOpex, true)} across ${expenseAccounts.length} recorded expense categories.`}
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
                  {formatRupiah(item.amount, true)}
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
