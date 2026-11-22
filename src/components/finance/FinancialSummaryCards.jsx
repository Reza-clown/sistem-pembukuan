import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Info,
  ReceiptText,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

export default function FinancialSummaryCards({
  summary,
  taxSummary,
  periodShortLabel,
  comparisonLabel,
  onOpenTaxModal,
  lang,
  copy,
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

  const taxHeadline =
    taxSummary.complianceStatus === 'empty'
      ? isId
        ? 'Belum Ada Data'
        : 'No Data Yet'
      : isTaxCompliant
        ? isId
          ? `${taxSummary.compliancePct}% Taat`
          : `${taxSummary.compliancePct}% Compliant`
        : isTaxPartial
          ? isId
            ? `${taxSummary.compliancePct}% Terbayar`
            : `${taxSummary.compliancePct}% Paid`
          : isId
            ? 'Menunggu Setor'
            : 'Pending Payment';

  const taxBadgeLabel = isTaxCompliant
    ? isId
      ? 'Sangat Baik'
      : 'Verified'
    : isTaxPartial
      ? isId
        ? 'Sebagian Disetor'
        : 'Partially Paid'
      : isId
        ? 'Perlu Disetor'
        : 'Due Soon';

  const ob = summary.opexBreakdown || {};
  const otherOpex =
    (ob.maintenance || 0) +
    (ob.marketing || 0) +
    (ob.supplies || 0) +
    (ob.other || 0);

  const costBreakdownRows = [
    {
      label: isId ? 'Harga Pokok Penjualan (HPP)' : 'Cost of Goods Sold (COGS)',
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

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Finansial' : 'Financial KPI Summary'}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Pendapatan / Omzet */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiRevenueTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
            >
              <Wallet className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(summary.netRevenue, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {summary.completedOrdersCount}{' '}
              {isId ? 'Pesanan Selesai Terverifikasi' : 'Verified Completed Orders'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  isRevUp
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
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
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {periodShortLabel}
              </span>
            </div>
          </div>
        </article>

        {/* 2. Laba Operasional Sebelum Pajak */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiOperatingProfitTitle}
            </h2>
            <button
              type="button"
              onClick={() => setShowProfitNote((p) => !p)}
              aria-expanded={showProfitNote}
              aria-label={
                isId
                  ? 'Lihat rincian rumus Laba Operasional & Laba Bersih'
                  : 'View Operating & Net Profit details'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#C24615] transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-orange-950/60 dark:text-orange-300 dark:hover:bg-orange-900/60"
            >
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(summary.operatingProfitBeforeTax, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {isId
                ? 'Laba Operasional Sebelum Pajak Restoran'
                : 'Operating Profit Before Restaurant Tax'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 tabular-nums dark:bg-slate-800 dark:text-slate-200">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#C24615] dark:bg-orange-400"
                />
                <span>
                  Margin {fmtPct(summary.operatingMarginPct, 2)}%
                </span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {summary.operatingMarginPct >= 25
                  ? isId
                    ? 'Target Tercapai'
                    : 'Target Met'
                  : isId
                    ? 'Pantau Margin'
                    : 'Monitor Margin'}
              </span>
            </div>
          </div>
        </article>

        {/* 3. Beban Pokok & Operasional */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiCostTitle}
            </h2>
            <button
              type="button"
              onClick={() => setShowCostBreakdown((p) => !p)}
              aria-expanded={showCostBreakdown}
              aria-label={
                isId
                  ? 'Tampilkan rincian HPP dan beban operasional'
                  : 'Toggle COGS and operating expense breakdown'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <ReceiptText className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(summary.totalCogsAndOpex, true)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {isId
                ? 'HPP Bahan Labu & Beban Toko'
                : 'Pumpkin COGS & Outlet Expenses'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowCostBreakdown((p) => !p)}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 tabular-nums transition-colors hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <span>
                  {fmtPct(summary.costToRevenueRatioPct, 1)}%{' '}
                  {isId ? 'vs Omzet' : 'of Revenue'}
                </span>
                {showCostBreakdown ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {summary.costToRevenueRatioPct <= 70
                  ? isId
                    ? 'Sesuai Budget'
                    : 'On Budget'
                  : isId
                    ? 'Perlu Efisiensi'
                    : 'Over Target'}
              </span>
            </div>
          </div>
        </article>

        {/* 4. Kepatuhan Pajak */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isId
                ? `KEPATUHAN PAJAK ${taxSummary.config?.shortCode || 'PB1'}`
                : `TAX COMPLIANCE (${taxSummary.config?.shortCode || 'PB1'})`}
            </h2>
            <button
              type="button"
              onClick={onOpenTaxModal}
              aria-label={
                isId
                  ? 'Buka rincian dan setoran pajak'
                  : 'Open tax details and payments'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {taxHeadline}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {isId
                ? `Estimasi Setor ${taxSummary.config?.shortCode || 'PB1'} ${fmtPct(taxSummary.ratePct, taxSummary.ratePct % 1 === 0 ? 0 : 1)}% ${
                    isTaxCompliant ? 'Terpenuhi' : 'Periode Aktif'
                  }`
                : `${taxSummary.config?.shortCode || 'PB1'} ${taxSummary.ratePct}% ${
                    isTaxCompliant ? 'Settled' : 'Estimated'
                  }`}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenTaxModal}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                  isTaxCompliant
                    ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : isTaxPartial
                      ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-rose-50 text-rose-800 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                <span>{taxBadgeLabel}</span>
              </button>
              <span className="text-xs font-bold text-slate-700 tabular-nums dark:text-slate-200">
                {formatRupiah(taxSummary.estimatedTax, true)}
              </span>
            </div>
          </div>
        </article>
      </div>

      {/* Expandable Operating Profit & Net Profit Calculation Note */}
      {showProfitNote && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-slate-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-slate-200 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C24615] dark:text-orange-300" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold text-slate-900 dark:text-white">
                {isId
                  ? 'Perincian Laba Operasional vs Laba Bersih Setelah Pajak:'
                  : 'Operating Profit vs Net Profit After Tax Breakdown:'}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-600 tabular-nums dark:text-slate-300">
                {isId
                  ? `Omzet ${formatRupiah(summary.netRevenue, true)} - HPP ${formatRupiah(summary.totalCogs, true)} = Laba Kotor ${formatRupiah(summary.grossProfit, true)} (${fmtPct(summary.grossMarginPct, 1)}%). Dikurangi Beban Operasional ${formatRupiah(summary.totalOpex, true)} = Laba Operasional Sebelum Pajak ${formatRupiah(summary.operatingProfitBeforeTax, true)} (${fmtPct(summary.operatingMarginPct, 2)}%). Setelah Pajak ${formatRupiah(summary.estimatedTaxAmount, true)}, Laba Bersih Setelah Pajak = ${formatRupiah(summary.netProfitAfterTax, true)} (${fmtPct(summary.netProfitMarginPct, 2)}%).`
                  : `Revenue ${formatRupiah(summary.netRevenue, true)} - COGS ${formatRupiah(summary.totalCogs, true)} = Gross Profit ${formatRupiah(summary.grossProfit, true)} (${fmtPct(summary.grossMarginPct, 1)}%). Minus OPEX ${formatRupiah(summary.totalOpex, true)} = Operating Profit ${formatRupiah(summary.operatingProfitBeforeTax, true)} (${fmtPct(summary.operatingMarginPct, 2)}%). Net Profit After Tax = ${formatRupiah(summary.netProfitAfterTax, true)} (${fmtPct(summary.netProfitMarginPct, 2)}%).`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowProfitNote(false)}
            className="shrink-0 self-end rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#C24615] hover:bg-amber-100 dark:text-orange-300 dark:hover:bg-amber-900/50 sm:self-center"
          >
            {isId ? 'Tutup' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Expandable 7-Part Cost & COGS Breakdown Drawer */}
      {showCostBreakdown && (
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                {isId
                  ? 'Rincian Beban Pokok (HPP) & Beban Operasional'
                  : 'COGS & Operating Expense Breakdown'}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {isId
                  ? `HPP hanya menghitung bahan terpakai (${formatRupiah(summary.totalCogs, true)}). Pembelian stok belum terpakai (${formatRupiah(summary.unusedStockValue, true)}) tetap tercatat sebagai persediaan.`
                  : `COGS counts only consumed materials (${formatRupiah(summary.totalCogs, true)}). Unused purchased stock (${formatRupiah(summary.unusedStockValue, true)}) stays as inventory asset.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCostBreakdown(false)}
              className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {costBreakdownRows.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-[#151B28]"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </p>
                <p className="mt-1 text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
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
