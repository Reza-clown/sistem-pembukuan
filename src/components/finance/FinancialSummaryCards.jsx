import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  Landmark,
  ReceiptText,
  ShieldCheck,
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

export default function FinancialSummaryCards({
  summary,
  taxSummary,
  cashFlowStatement,
  periodShortLabel,
  comparisonLabel,
  onOpenTaxModal,
  onOpenCashFlow,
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

  const revDelta = summary.revenueDeltaPct;
  const isRevUp = revDelta === null || revDelta >= 0;

  const isTaxCompliant = taxSummary.complianceStatus === 'compliant';
  const isTaxPartial = taxSummary.complianceStatus === 'partial';

  const taxBadgeLabel =
    taxSummary.complianceStatus === 'empty'
      ? isId
        ? 'Belum Ada Data'
        : 'No Data'
      : isTaxCompliant
        ? isId
          ? 'Lunas / Taat'
          : 'Settled'
        : isTaxPartial
          ? isId
            ? 'Sebagian Disetor'
            : 'Partially Paid'
          : isId
            ? 'Menunggu Setor'
            : 'Pending';

  const ob = summary.opexBreakdown || {};
  const otherOpex =
    (ob.maintenance || 0) +
    (ob.marketing || 0) +
    (ob.supplies || 0) +
    (ob.other || 0);

  const costBreakdownRows = [
    {
      label: isId ? 'Harga Pokok Bahan (HPP Terpakai)' : 'Cost of Goods Sold (COGS)',
      value: summary.totalCogs,
    },
    {
      label: isId ? 'Gaji dan Insentif Tim' : 'Payroll & Incentives',
      value: ob.payroll || 0,
    },
    {
      label: isId ? 'Listrik, Air & Gas Oven' : 'Utilities & Gas',
      value: ob.utilities || 0,
    },
    {
      label: isId ? 'Sewa Tempat Gerai' : 'Outlet Rent',
      value: ob.rent || 0,
    },
    {
      label: isId ? 'Transportasi & Kurir' : 'Transport & Logistics',
      value: ob.transport || 0,
    },
    {
      label: isId ? 'Biaya Administrasi & Bank' : 'Bank & Admin Fees',
      value: ob.admin || 0,
    },
    {
      label: isId ? 'Pemeliharaan, Promosi & Lainnya' : 'Maintenance, Promo & Other',
      value: otherOpex,
    },
  ];

  const cf = cashFlowStatement || null;
  const totalInflow = cf?.totalCashInflow ?? summary.netRevenue ?? 0;
  const totalOutflow = cf?.totalCashOutflow ?? summary.totalCogsAndOpex ?? 0;
  const physicalCash = cf?.channels?.physicalDrawerCash ?? 0;
  const bankTransferTotal =
    (cf?.channels?.bankBca ?? 0) + (cf?.channels?.bankMandiri ?? 0);
  const flowSum = Math.max(1, totalInflow + totalOutflow);
  const inflowSharePct = Math.round((totalInflow / flowSum) * 100);

  return (
    <section
      aria-label={isId ? 'Ringkasan Laporan Keuangan' : 'Financial Summary'}
      className="space-y-4"
    >
      {/* Hierarchy 1-4: Pendapatan, Total Beban, Laba Bersih, Pajak */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Pendapatan (Uang Masuk Penjualan) */}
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
                  ? 'Uang masuk penjualan bersih dari kasir toko dan pesanan online setelah diskon atau batal.'
                  : 'Net sales inflow from POS and online orders after discounts and voids.'
              }
            />
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(summary.netRevenue, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {summary.completedOrdersCount}{' '}
              {isId ? 'transaksi' : 'orders'} • {periodShortLabel}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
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
                  {revDelta === null
                    ? isId
                      ? 'Periode Baru'
                      : 'New Period'
                    : `${revDelta >= 0 ? '+' : ''}${fmtPct(revDelta, 1)}% ${comparisonLabel}`}
                </span>
              </span>
            </div>
          </div>
        </article>

        {/* 2. Total Beban (HPP + Beban Operasional) */}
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
              label={isId ? 'Penjelasan HPP & Beban Operasional' : 'About COGS & OPEX'}
              explanation={
                isId
                  ? 'Gabungan modal bahan baku terpakai (HPP) dan biaya operasional harian toko (gaji, listrik, gas, sewa).'
                  : 'Combined cost of ingredients consumed (COGS) plus store operating expenses (payroll, utilities, rent).'
              }
            />
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(summary.totalCogsAndOpex, true)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `HPP ${formatRupiah(summary.totalCogs, false)} • Ops ${formatRupiah(summary.totalOpex, false)}`
                : `COGS ${formatRupiah(summary.totalCogs, false)} • OPEX ${formatRupiah(summary.totalOpex, false)}`}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCostBreakdown((p) => !p)}
                aria-expanded={showCostBreakdown}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-text-primary)] tabular-nums transition-colors hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)]"
              >
                <span>
                  {fmtPct(summary.costToRevenueRatioPct, 1)}%{' '}
                  {isId ? 'dari omzet' : 'of revenue'}
                </span>
                {showCostBreakdown ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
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
                  ? 'Keuntungan bersih akhir milik gerai setelah pendapatan dikurangi modal bahan (HPP), beban operasional, dan pajak.'
                  : 'Final bottom-line profit after subtracting COGS, operating expenses, and tax from net revenue.'
              }
            />
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-success-text)] tabular-nums">
              {formatRupiah(summary.netProfitAfterTax, true)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `Sebelum pajak: ${formatRupiah(summary.operatingProfitBeforeTax, true)}`
                : `Pre-tax: ${formatRupiah(summary.operatingProfitBeforeTax, true)}`}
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

        {/* 4. Pajak */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <div
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
              </div>
              <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
                {isId
                  ? `Pajak (${taxSummary.config?.shortCode || 'PB1'})`
                  : `Tax (${taxSummary.config?.shortCode || 'PB1'})`}
              </h2>
            </div>
            <TermTooltip
              label={isId ? 'Penjelasan Pajak Usaha' : 'About Outlet Tax'}
              explanation={
                isId
                  ? 'Estimasi kewajiban Pajak Restoran Daerah (PB1) atau PPh Final UMKM sesuai tarif di Pengaturan Gerai.'
                  : 'Estimated local restaurant tax (PB1) or SME final tax based on your configured outlet rate.'
              }
            />
          </div>

          <div className="mt-3">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(taxSummary.estimatedTax, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `Tarif ${fmtPct(taxSummary.ratePct, taxSummary.ratePct % 1 === 0 ? 0 : 1)}% • ${taxSummary.compliancePct}%`
                : `Rate ${taxSummary.ratePct}% • ${taxSummary.compliancePct}%`}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenTaxModal}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-opacity hover:opacity-90 ${
                  isTaxCompliant
                    ? 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                    : isTaxPartial
                      ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                      : 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                }`}
              >
                <span>{taxBadgeLabel}</span>
              </button>
              <button
                type="button"
                onClick={onOpenTaxModal}
                className="text-[11px] font-bold text-[var(--app-primary-accent)] hover:underline"
              >
                {isId ? 'Kelola' : 'Manage'}
              </button>
            </div>
          </div>
        </article>
      </div>

      {/* Rincian Arus Kas & Kanal Pembayaran Sederhana */}
      {cf && (
        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-[var(--app-text-primary)] sm:text-sm">
                {isId
                  ? 'Arus Kas & Saldo'
                  : 'Cash Flow & Balances'}
              </h3>
              <TermTooltip
                label={isId ? 'Perbedaan Kas Fisik, Transfer & Laba' : 'Cash vs Bank vs Profit'}
                explanation={
                  isId
                    ? 'Memisahkan uang tunai di laci kasir dari saldo rekening bank agar kasir mudah mencocokkan uang fisik saat tutup shift.'
                    : 'Separates physical drawer cash from bank transfers so cashiers can reconcile shift cash accurately.'
                }
              />
            </div>

            {onOpenCashFlow && (
              <button
                type="button"
                onClick={onOpenCashFlow}
                className="inline-flex items-center gap-1 self-start text-xs font-bold text-[var(--app-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] sm:self-auto"
              >
                <span>
                  {isId ? 'Lihat Rincian' : 'View Details'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Simple Visual Proportion Bar: Uang Masuk vs Uang Keluar */}
          <div className="mt-3">
            <div
              aria-hidden="true"
              className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]"
            >
              <div
                className="bg-[var(--chart-profit)] transition-[width]"
                style={{ width: `${inflowSharePct}%` }}
              />
              <div
                className="bg-[var(--app-danger)] transition-[width]"
                style={{ width: `${Math.max(0, 100 - inflowSharePct)}%` }}
              />
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-success-text)]">
                <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Uang Masuk' : 'Cash Inflow'}</span>
              </p>
              <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                +{formatRupiah(totalInflow, true)}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-danger-text)]">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Uang Keluar' : 'Cash Outflow'}</span>
              </p>
              <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                -{formatRupiah(totalOutflow, true)}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-text-secondary)]">
                <Banknote className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                <span>{isId ? 'Kas Fisik' : 'Physical Cash'}</span>
              </p>
              <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {formatRupiah(physicalCash, true)}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--app-info-text)]">
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Transfer Bank' : 'Bank Accounts'}</span>
              </p>
              <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {formatRupiah(bankTransferTotal, true)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Expandable Operating Profit & Net Profit Calculation Note */}
      {showProfitNote && (
        <div className="flex flex-col gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-3 text-xs text-[var(--app-text-primary)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-primary-accent)]" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold text-[var(--app-text-primary)]">
                {isId
                  ? 'Cara Hitung Laba Kotor, Laba Operasional & Laba Bersih:'
                  : 'How Gross, Operating & Net Profit Are Calculated:'}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--app-text-secondary)] tabular-nums">
                {isId
                  ? `Pendapatan Bersih ${formatRupiah(summary.netRevenue, true)} dikurangi Modal Bahan (HPP) ${formatRupiah(summary.totalCogs, true)} = Laba Kotor ${formatRupiah(summary.grossProfit, true)} (${fmtPct(summary.grossMarginPct, 1)}%). Dikurangi Beban Operasional ${formatRupiah(summary.totalOpex, true)} = Laba Operasional ${formatRupiah(summary.operatingProfitBeforeTax, true)}. Dikurangi Pajak ${formatRupiah(summary.estimatedTaxAmount, true)} = Laba Bersih Akhir ${formatRupiah(summary.netProfitAfterTax, true)} (${fmtPct(summary.netProfitMarginPct, 2)}%).`
                  : `Net Revenue ${formatRupiah(summary.netRevenue, true)} minus COGS ${formatRupiah(summary.totalCogs, true)} = Gross Profit ${formatRupiah(summary.grossProfit, true)}. Minus OPEX ${formatRupiah(summary.totalOpex, true)} = Operating Profit ${formatRupiah(summary.operatingProfitBeforeTax, true)}. Minus Tax ${formatRupiah(summary.estimatedTaxAmount, true)} = Net Profit ${formatRupiah(summary.netProfitAfterTax, true)}.`}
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

      {/* Expandable 7-Part Cost & COGS Breakdown Drawer */}
      {showCostBreakdown && (
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId
                  ? 'Rincian Modal Bahan (HPP) & Beban Operasional Toko'
                  : 'COGS & Operating Expense Breakdown'}
              </h3>
              <p className="text-[11px] text-[var(--app-text-secondary)]">
                {isId
                  ? `HPP hanya menghitung bahan terpakai (${formatRupiah(summary.totalCogs, true)}). Stok bahan yang belum dipakai (${formatRupiah(summary.unusedStockValue, true)}) tetap tercatat sebagai persediaan gudang.`
                  : `COGS counts only consumed materials (${formatRupiah(summary.totalCogs, true)}). Unused purchased stock (${formatRupiah(summary.unusedStockValue, true)}) stays as inventory asset.`}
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
            {costBreakdownRows.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2.5"
              >
                <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                  {item.label}
                </p>
                <p className="mt-1 text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(item.value, true)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
