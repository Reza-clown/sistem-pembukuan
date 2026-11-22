import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  History,
  MoreVertical,
  RotateCcw,
  SearchX,
  TrendingUp,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

const AVATAR_STYLES = {
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-200',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-200',
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-200',
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-200',
  slate: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
};

const TAG_STYLES = {
  revenue: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200',
  cogs: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200',
  opex: 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-200',
  tax_shu: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200',
};

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 1) return [1];
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push('ellipsis-start');
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (currentPage < totalPages - 2) pages.push('ellipsis-end');
  pages.push(totalPages);
  return pages;
}

function ProfitLossStatementView({ summary, taxSummary, onReturnToLedger, lang }) {
  const isId = lang === 'ID';
  const fmtPct = (n, d = 1) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }).format(Number(n) || 0);

  const lines = [
    {
      step: 'A',
      label: isId ? 'Total Pendapatan Kotor Penjualan' : 'Gross Sales Revenue',
      value: summary.grossRevenue,
      isIncome: true,
      note: isId ? 'Penjualan kasir & online' : 'POS & online orders',
    },
    {
      step: 'B',
      label: isId ? 'Diskon, Retur & Pembatalan (Void)' : 'Discounts, Returns & Voids',
      value: -summary.discountsAndReturns,
      isIncome: false,
      note: `${summary.voidedTransactionsCount} ${isId ? 'transaksi dibatalkan' : 'voided entries'}`,
    },
    {
      step: 'C',
      label: isId ? 'Pendapatan Bersih (Net Sales)' : 'Net Revenue',
      value: summary.netRevenue,
      isSubtotal: true,
      note: `${summary.completedOrdersCount} ${isId ? 'pesanan lunas' : 'completed orders'}`,
    },
    {
      step: 'D',
      label: isId ? 'Harga Pokok Penjualan (HPP Produksi Terpakai)' : 'Cost of Goods Sold (Used COGS)',
      value: -summary.totalCogs,
      isIncome: false,
      note: isId
        ? `Stok belum terpakai (${formatRupiah(summary.unusedStockValue, true)}) tetap di persediaan`
        : `Unused stock (${formatRupiah(summary.unusedStockValue, true)}) stays in inventory`,
    },
    {
      step: 'E',
      label: isId ? 'Laba Kotor (Gross Profit)' : 'Gross Profit',
      value: summary.grossProfit,
      isHighlight: true,
      note: `Gross Margin ${fmtPct(summary.grossMarginPct, 1)}%`,
    },
    {
      step: 'F',
      label: isId ? 'Total Beban Operasional Toko (9 Pos Akun)' : 'Total Operating Expenses (9 Accounts)',
      value: -summary.totalOpex,
      isIncome: false,
      note: isId ? 'Gaji, listrik, sewa, logistik, admin' : 'Payroll, utilities, rent, logistics, admin',
    },
    {
      step: 'G',
      label: isId ? 'Laba Operasional Sebelum Pajak' : 'Operating Profit Before Tax',
      value: summary.operatingProfitBeforeTax,
      isSubtotal: true,
      note: `Operating Margin ${fmtPct(summary.operatingMarginPct, 2)}%`,
    },
    {
      step: 'H',
      label: isId
        ? `Estimasi Pajak (${taxSummary?.config?.shortCode || 'PB1'} ${summary.taxRatePct}%)`
        : `Estimated Tax (${summary.taxRatePct}%)`,
      value: -summary.estimatedTaxAmount,
      isIncome: false,
      note: `DPP ${formatRupiah(summary.taxBaseAmount, true)}`,
    },
    {
      step: 'I',
      label: isId ? 'Laba Bersih Setelah Pajak' : 'Net Profit After Tax',
      value: summary.netProfitAfterTax,
      isHighlight: true,
      note: `Net Profit Margin ${fmtPct(summary.netProfitMarginPct, 2)}%`,
    },
  ];

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {isId ? 'Laporan Laba Rugi Terstruktur (Profit & Loss)' : 'Structured Profit & Loss Statement'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Dihitung dari pendapatan terverifikasi, pemakaian aktual bahan resep (HPP), dan beban operasional.'
              : 'Computed from verified revenue, actual recipe COGS consumption, and operating expenses.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReturnToLedger}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {isId ? 'Kembali ke Tabel 18 Akun' : 'Back to 18 Accounts Table'}
        </button>
      </div>

      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
        {lines.map((row) => (
          <div
            key={row.step}
            className={`flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
              row.isHighlight
                ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                : row.isSubtotal
                  ? 'bg-slate-50/80 dark:bg-slate-900/50'
                  : ''
            }`}
          >
            <div>
              <p
                className={`text-xs ${
                  row.isHighlight || row.isSubtotal
                    ? 'font-extrabold text-slate-900 dark:text-white'
                    : 'font-semibold text-slate-700 dark:text-slate-200'
                }`}
              >
                {row.step}. {row.label}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.note}</p>
            </div>
            <span
              className={`text-sm font-extrabold tabular-nums ${
                row.value < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : row.isHighlight
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-900 dark:text-white'
              }`}
            >
              {row.value < 0
                ? `-${formatRupiah(Math.abs(row.value), true)}`
                : `${row.value > 0 && row.isHighlight ? '+' : ''}${formatRupiah(row.value, true)}`}
            </span>
          </div>
        ))}
      </div>

      {/* Post-tax SHU note separated from expenses */}
      <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-4 py-3 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/20">
        <p className="font-bold text-slate-900 dark:text-white">
          {isId ? 'Pembagian Hasil Usaha (SHU) Setelah Pajak:' : 'Post-Tax SHU Appropriation:'}{' '}
          <span className="tabular-nums">{formatRupiah(summary.shuAllocationsTotal, true)}</span>
        </p>
        <p className="mt-0.5 text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
          {isId
            ? `30% Cadangan Reinvestasi Gerai (${formatRupiah(summary.shuReserveAmount, true)}) • 70% Distribusi Bagi Hasil Owner & Mitra (${formatRupiah(summary.shuDistributionAmount, true)}). Tidak dicampur ke beban operasional.`
            : `30% Expansion Reserve (${formatRupiah(summary.shuReserveAmount, true)}) • 70% Owner & Partner Share (${formatRupiah(summary.shuDistributionAmount, true)}). Separated from OPEX.`}
        </p>
      </div>
    </div>
  );
}

function CashFlowStatementView({ cashFlow, onReturnToLedger, lang }) {
  const isId = lang === 'ID';
  const cf = cashFlow;
  const maxBar = Math.max(
    1,
    ...(cf.weeklyTrend || []).map((w) => Math.max(w.inflow, w.outflow)),
  );

  return (
    <div className="p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {isId ? 'Laporan Arus Kas (Cash Flow Statement)' : 'Cash Flow Statement'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Terpisah dari laba akrual: menunjukkan pergerakan kas nyata di laci kasir, rekening bank, dan QRIS.'
              : 'Separated from accrual profit: tracks real cash movement across drawer, bank accounts, and QRIS.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReturnToLedger}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {isId ? 'Kembali ke Tabel 18 Akun' : 'Back to 18 Accounts Table'}
        </button>
      </div>

      {/* Top Cash Summary Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-[10px] font-bold uppercase text-slate-500">
            {isId ? 'Saldo Kas Awal' : 'Opening Cash'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatRupiah(cf.openingCashBalance, true)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <p className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
            {isId ? 'Total Kas Masuk' : 'Total Inflow'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-emerald-800 tabular-nums dark:text-emerald-300">
            +{formatRupiah(cf.totalCashInflow, true)}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900/50 dark:bg-rose-950/30">
          <p className="text-[10px] font-bold uppercase text-rose-800 dark:text-rose-300">
            {isId ? 'Total Kas Keluar' : 'Total Outflow'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-rose-800 tabular-nums dark:text-rose-300">
            -{formatRupiah(cf.totalCashOutflow, true)}
          </p>
        </div>
        <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3 dark:border-orange-900/50 dark:bg-orange-950/30">
          <p className="text-[10px] font-bold uppercase text-[#C24615] dark:text-orange-300">
            {isId ? 'Saldo Kas Akhir' : 'Closing Cash'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatRupiah(cf.closingCashBalance, true)}
          </p>
        </div>
      </div>

      {/* 3 Activity Sections */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            {isId ? 'A. Arus Kas Operasional' : 'A. Operating Cash Flow'}
          </h4>
          <dl className="mt-2.5 space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Penerimaan Penjualan' : 'Sales Received'}</dt>
              <dd className="font-bold text-emerald-700 dark:text-emerald-400">
                +{formatRupiah(cf.operating.salesCashReceived, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Pembelian Bahan Baku' : 'Materials Paid'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.operating.rawMaterialPayments, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Gaji & Insentif' : 'Payroll'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.operating.payrollPayments, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Biaya Operasional' : 'OPEX Paid'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.operating.opexPayments, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Pembayaran Pajak' : 'Tax Paid'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.operating.taxPaymentsOutflow, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-1.5 font-extrabold dark:border-slate-800">
              <dt className="text-slate-800 dark:text-slate-200">{isId ? 'Kas Bersih Operasi' : 'Net Operating'}</dt>
              <dd className="text-emerald-700 dark:text-emerald-400">
                +{formatRupiah(cf.operating.netOperatingCashFlow, true)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            {isId ? 'B. Arus Kas Investasi' : 'B. Investing Cash Flow'}
          </h4>
          <dl className="mt-2.5 space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Pembelian Peralatan' : 'Equipment CapEx'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.investing.equipmentPurchases, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Renovasi Gerai' : 'Store Renovation'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.investing.outletRenovation, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-1.5 font-extrabold dark:border-slate-800">
              <dt className="text-slate-800 dark:text-slate-200">{isId ? 'Kas Bersih Investasi' : 'Net Investing'}</dt>
              <dd className="text-rose-700 dark:text-rose-400">
                -{formatRupiah(Math.abs(cf.investing.netInvestingCashFlow), true)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            {isId ? 'C. Arus Kas Pendanaan' : 'C. Financing Cash Flow'}
          </h4>
          <dl className="mt-2.5 space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Tambahan Modal Owner' : 'Owner Capital'}</dt>
              <dd className="font-bold text-emerald-700 dark:text-emerald-400">
                +{formatRupiah(cf.financing.ownerCapitalInjection, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Pengembalian Pinjaman' : 'Loan Repayment'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.financing.loanRepayment, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isId ? 'Penarikan Prive Owner' : 'Owner Drawings'}</dt>
              <dd className="font-bold text-rose-700 dark:text-rose-400">
                -{formatRupiah(cf.financing.ownerDrawings, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-1.5 font-extrabold dark:border-slate-800">
              <dt className="text-slate-800 dark:text-slate-200">{isId ? 'Kas Bersih Pendanaan' : 'Net Financing'}</dt>
              <dd
                className={
                  cf.financing.netFinancingCashFlow >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }
              >
                {cf.financing.netFinancingCashFlow >= 0 ? '+' : '-'}
                {formatRupiah(Math.abs(cf.financing.netFinancingCashFlow), true)}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Separated Balances + Weekly Cash Visualization */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            {isId ? 'Pemisahan Saldo per Kanal Kas' : 'Separated Channel Balances'}
          </h4>
          <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <p className="text-[10px] font-bold text-slate-500">{isId ? 'Kas Fisik Laci' : 'Physical Cash'}</p>
              <p className="mt-1 font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(cf.channels.physicalDrawerCash, true)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <p className="text-[10px] font-bold text-slate-500">Rekening Bank BCA</p>
              <p className="mt-1 font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(cf.channels.bankBca, true)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <p className="text-[10px] font-bold text-slate-500">Rekening Bank Mandiri</p>
              <p className="mt-1 font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(cf.channels.bankMandiri, true)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <p className="text-[10px] font-bold text-slate-500">Settlement QRIS</p>
              <p className="mt-1 font-extrabold text-slate-900 dark:text-white">
                {formatRupiah(cf.channels.qrisSettlement, true)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            {isId ? 'Visualisasi Arus Kas Mingguan (Masuk vs Keluar)' : 'Weekly Cash Flow (Inflow vs Outflow)'}
          </h4>
          <div className="space-y-2.5">
            {(cf.weeklyTrend || []).map((w) => (
              <div key={w.labelId} className="space-y-1 text-[11px] tabular-nums">
                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                  <span>{isId ? w.labelId : w.labelEn}</span>
                  <span>
                    +{formatRupiah(w.inflow, false)} / -{formatRupiah(w.outflow, false)}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${Math.round((w.inflow / maxBar) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-rose-500"
                      style={{ width: `${Math.round((w.outflow / maxBar) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProfitLossTable({
  rows,
  allAccountsCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  activeViewMode, // 'ledger' | 'pnl_statement' | 'cash_flow'
  onChangeViewMode,
  summary,
  cashFlowStatement,
  taxSummary,
  onViewDetail,
  onViewSourceTransactions,
  onViewHistory,
  onEditCategory,
  onExportAccountDetail,
  onClearFilters,
  onNavigatePos,
  canAdjust,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [menuState, setMenuState] = useState(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleClickOutside = (e) => {
      if (!e.target.closest('[data-finance-menu-root="true"]')) {
        setMenuState(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuState]);

  const handleToggleMenu = (account, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) => {
      if (prev && prev.account.id === account.id) return null;
      const estimatedHeight = 230;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight - 16 &&
        rect.top > estimatedHeight;
      return {
        account,
        top: openUpward ? Math.max(12, rect.top - estimatedHeight) : rect.bottom + 4,
        right: Math.max(12, window.innerWidth - rect.right),
      };
    });
  };

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <section
      aria-labelledby="financial-table-heading"
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <h2
            id="financial-table-heading"
            className="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-white"
          >
            {copy.tableTitle}
          </h2>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {totalEntries} {isId ? 'Total Akun' : 'Total Accounts'}
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          <span>{copy.tableSyncBadge}</span>
        </div>
      </div>

      {/* Switchable P&L Statement or Cash Flow Statement Views */}
      {activeViewMode === 'pnl_statement' ? (
        <ProfitLossStatementView
          summary={summary}
          taxSummary={taxSummary}
          onReturnToLedger={() => onChangeViewMode('ledger')}
          lang={lang}
        />
      ) : activeViewMode === 'cash_flow' ? (
        <CashFlowStatementView
          cashFlow={cashFlowStatement}
          onReturnToLedger={() => onChangeViewMode('ledger')}
          lang={lang}
        />
      ) : allAccountsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <TrendingUp className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? 'Belum Ada Data Keuangan' : 'No Financial Data Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Data laporan akan muncul setelah transaksi dan aktivitas operasional tercatat.'
              : 'Financial reports will appear once transactions and operational activities are recorded.'}
          </p>
          <button
            type="button"
            onClick={onNavigatePos}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E]"
          >
            <span>{isId ? 'Catat Transaksi Sekarang' : 'Record Transaction'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? 'Tidak ditemukan data sesuai filter.' : 'No matching accounts found.'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Ubah kata kunci pencarian, tab kategori, atau status rekonsiliasi.'
              : 'Adjust your search keyword, category tab, or reconciliation status filter.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilter}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-5 pr-3">
                    {copy.colAccount}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {copy.colCategory}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-center">
                    {copy.colRatio}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5 text-right">
                    {copy.colAmount}
                  </th>
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right">
                    {copy.colAction}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {rows.map((acc) => {
                  const avatarCls = AVATAR_STYLES[acc.avatarTone] || AVATAR_STYLES.slate;
                  const tagCls = TAG_STYLES[acc.categoryGroup] || TAG_STYLES.opex;
                  const isIncome = acc.accountType === 'income';
                  const formattedValue = `${isIncome ? '+ ' : '- '}${formatRupiah(
                    acc.amount,
                    true,
                  )}`;

                  return (
                    <tr
                      key={acc.id}
                      className="group transition-colors hover:bg-orange-50/35 dark:hover:bg-slate-800/40"
                    >
                      {/* Pos Keuangan & Kode */}
                      <td className="py-3.5 pl-5 pr-3 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(acc)}
                          className="flex items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                        >
                          <div
                            aria-hidden="true"
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                          >
                            {acc.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-900 transition-colors group-hover:text-[#C24615] dark:text-white dark:group-hover:text-orange-300">
                                {isId ? acc.nameId : acc.nameEn}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${tagCls}`}
                              >
                                {isId ? acc.tagId : acc.tagEn}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                              ID #{acc.displayCode} ({acc.code}) •{' '}
                              {isId ? acc.sourceChannelId : acc.sourceChannelEn}
                            </p>
                          </div>
                        </button>
                      </td>

                      {/* Kategori / Akun */}
                      <td className="px-3 py-3.5 align-middle">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {isId ? acc.categoryLabelId : acc.categoryLabelEn}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {isId ? acc.subCategoryLabelId : acc.subCategoryLabelEn}
                        </p>
                      </td>

                      {/* Rasio / Frekuensi */}
                      <td className="px-3 py-3.5 text-center align-middle">
                        <span className="inline-flex flex-col items-center rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                          <span>{isId ? acc.frequencyLabelId : acc.frequencyLabelEn}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            ({isId ? acc.ratioSuffixId : acc.ratioSuffixEn})
                          </span>
                        </span>
                      </td>

                      {/* Nilai Nominal */}
                      <td className="whitespace-nowrap px-3 py-3.5 text-right align-middle">
                        <span
                          className={`text-xs font-extrabold tabular-nums sm:text-sm ${
                            isIncome
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {formattedValue}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right align-middle">
                        <button
                          type="button"
                          data-finance-menu-root="true"
                          onClick={(e) => handleToggleMenu(acc, e)}
                          aria-expanded={menuState?.account.id === acc.id}
                          aria-haspopup="menu"
                          aria-label={`${isId ? 'Aksi pos' : 'Account actions'}: ${
                            isId ? acc.nameId : acc.nameEn
                          }`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <MoreVertical className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
            {rows.map((acc) => {
              const avatarCls = AVATAR_STYLES[acc.avatarTone] || AVATAR_STYLES.slate;
              const isIncome = acc.accountType === 'income';
              const formattedValue = `${isIncome ? '+ ' : '- '}${formatRupiah(
                acc.amount,
                true,
              )}`;

              return (
                <li key={acc.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onViewDetail(acc)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                      >
                        {acc.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {isId ? acc.nameId : acc.nameEn}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          {acc.displayCode} • {isId ? acc.categoryLabelId : acc.categoryLabelEn}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-finance-menu-root="true"
                      onClick={(e) => handleToggleMenu(acc, e)}
                      aria-label={`${isId ? 'Aksi pos' : 'Account actions'}: ${
                        isId ? acc.nameId : acc.nameEn
                      }`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <MoreVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                      {isId ? acc.frequencyLabelId : acc.frequencyLabelEn} (
                      {isId ? acc.ratioSuffixId : acc.ratioSuffixEn})
                    </span>
                    <span
                      className={`text-sm font-extrabold tabular-nums ${
                        isIncome
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {formattedValue}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Floating Row Action Menu */}
          {menuState && (
            <div
              data-finance-menu-root="true"
              role="menu"
              aria-label={isId ? 'Menu aksi pos keuangan' : 'Account actions menu'}
              style={{ top: `${menuState.top}px`, right: `${menuState.right}px` }}
              className="fixed z-50 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewDetail(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{isId ? 'Lihat Detail Pos' : 'View Account Detail'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewSourceTransactions(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{isId ? 'Lihat Transaksi Sumber' : 'View Source Transactions'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewHistory(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <History className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{isId ? 'Lihat Riwayat & Audit' : 'View Audit History'}</span>
              </button>
              {canAdjust && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onEditCategory(menuState.account);
                    setMenuState(null);
                  }}
                  className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Edit3 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>{isId ? 'Edit Kategori / Koreksi' : 'Edit Category / Adjust'}</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportAccountDetail(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#C24615] hover:bg-orange-50 dark:text-orange-300 dark:hover:bg-orange-950/40"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Ekspor Rincian Pos' : 'Export Account Detail'}</span>
              </button>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-600 tabular-nums dark:text-slate-300">
              {isId ? 'Menampilkan' : 'Showing'}{' '}
              <span className="font-bold text-slate-900 dark:text-white">
                {startIndex}-{endIndex}
              </span>{' '}
              {isId ? 'dari' : 'of'}{' '}
              <span className="font-bold text-slate-900 dark:text-white">
                {totalEntries}
              </span>{' '}
              {isId ? 'pos akun' : 'accounts'}
            </p>

            <nav
              aria-label={isId ? 'Navigasi halaman daftar akun' : 'Financial accounts pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(page - 1)}
                disabled={page <= 1}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Sebelumnya' : 'Prev'}</span>
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span key={item} className="px-1.5 text-xs font-bold text-slate-400">
                      ...
                    </span>
                  );
                }
                const isActivePage = item === page;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onChangePage(item)}
                    aria-current={isActivePage ? 'page' : undefined}
                    className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2.5 text-xs font-bold tabular-nums transition-colors ${
                      isActivePage
                        ? 'bg-[#C24615] text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onChangePage(page + 1)}
                disabled={page >= totalPages}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <span>{isId ? 'Berikutnya' : 'Next'}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
