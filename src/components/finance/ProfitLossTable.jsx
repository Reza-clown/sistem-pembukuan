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
  amber: 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  emerald: 'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  sky: 'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  rose: 'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
  indigo: 'border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]',
  slate: 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
};

const TAG_STYLES = {
  revenue: 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  cogs: 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
  opex: 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  tax_shu: 'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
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
          <h3 className="text-sm font-extrabold text-[var(--app-text-primary)]">
            {isId ? 'Laporan Laba Rugi Terstruktur (Profit & Loss)' : 'Structured Profit & Loss Statement'}
          </h3>
          <p className="text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Dihitung dari pendapatan terverifikasi, pemakaian aktual bahan resep (HPP), dan beban operasional.'
              : 'Computed from verified revenue, actual recipe COGS consumption, and operating expenses.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReturnToLedger}
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
        >
          {isId ? 'Kembali ke Tabel 18 Akun' : 'Back to 18 Accounts Table'}
        </button>
      </div>

      <div className="divide-y divide-[var(--app-divider)] rounded-2xl border border-[var(--app-border)]">
        {lines.map((row) => (
          <div
            key={row.step}
            className={`flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
              row.isHighlight
                ? 'bg-[var(--app-success-bg)]'
                : row.isSubtotal
                  ? 'bg-[var(--app-surface-secondary)]'
                  : ''
            }`}
          >
            <div>
              <p
                className={`text-xs ${
                  row.isHighlight || row.isSubtotal
                    ? 'font-extrabold text-[var(--app-text-primary)]'
                    : 'font-semibold text-[var(--app-text-primary)]'
                }`}
              >
                {row.step}. {row.label}
              </p>
              <p className="text-[11px] text-[var(--app-text-secondary)]">{row.note}</p>
            </div>
            <span
              className={`text-sm font-extrabold tabular-nums ${
                row.value < 0
                  ? 'text-[var(--app-danger-text)]'
                  : row.isHighlight
                    ? 'text-[var(--app-success-text)]'
                    : 'text-[var(--app-text-primary)]'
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
      <div className="rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-4 py-3 text-xs">
        <p className="font-bold text-[var(--app-text-primary)]">
          {isId ? 'Pembagian Hasil Usaha (SHU) Setelah Pajak:' : 'Post-Tax SHU Appropriation:'}{' '}
          <span className="tabular-nums">{formatRupiah(summary.shuAllocationsTotal, true)}</span>
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)] tabular-nums">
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
          <h3 className="text-sm font-extrabold text-[var(--app-text-primary)]">
            {isId ? 'Laporan Arus Kas (Cash Flow Statement)' : 'Cash Flow Statement'}
          </h3>
          <p className="text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Terpisah dari laba akrual: menunjukkan pergerakan kas nyata di laci kasir, rekening bank, dan QRIS.'
              : 'Separated from accrual profit: tracks real cash movement across drawer, bank accounts, and QRIS.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReturnToLedger}
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
        >
          {isId ? 'Kembali ke Tabel 18 Akun' : 'Back to 18 Accounts Table'}
        </button>
      </div>

      {/* Top Cash Summary Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
          <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
            {isId ? 'Saldo Kas Awal' : 'Opening Cash'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(cf.openingCashBalance, true)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
          <p className="text-[10px] font-bold uppercase text-[var(--app-success-text)]">
            {isId ? 'Total Kas Masuk' : 'Total Inflow'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-[var(--app-success-text)] tabular-nums">
            +{formatRupiah(cf.totalCashInflow, true)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3">
          <p className="text-[10px] font-bold uppercase text-[var(--app-danger-text)]">
            {isId ? 'Total Kas Keluar' : 'Total Outflow'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-[var(--app-danger-text)] tabular-nums">
            -{formatRupiah(cf.totalCashOutflow, true)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-3">
          <p className="text-[10px] font-bold uppercase text-[var(--app-primary-accent)]">
            {isId ? 'Saldo Kas Akhir' : 'Closing Cash'}
          </p>
          <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(cf.closingCashBalance, true)}
          </p>
        </div>
      </div>

      {/* 3 Activity Sections */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-[var(--app-border)] p-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? 'A. Arus Kas Operasional' : 'A. Operating Cash Flow'}
          </h4>
          <dl className="mt-2.5 space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Penerimaan Penjualan' : 'Sales Received'}</dt>
              <dd className="font-bold text-[var(--app-success-text)]">
                +{formatRupiah(cf.operating.salesCashReceived, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Pembelian Bahan Baku' : 'Materials Paid'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.operating.rawMaterialPayments, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Gaji & Insentif' : 'Payroll'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.operating.payrollPayments, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Biaya Operasional' : 'OPEX Paid'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.operating.opexPayments, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Pembayaran Pajak' : 'Tax Paid'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.operating.taxPaymentsOutflow, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-[var(--app-divider)] pt-1.5 font-extrabold">
              <dt className="text-[var(--app-text-primary)]">{isId ? 'Kas Bersih Operasi' : 'Net Operating'}</dt>
              <dd className="text-[var(--app-success-text)]">
                +{formatRupiah(cf.operating.netOperatingCashFlow, true)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[var(--app-border)] p-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? 'B. Arus Kas Investasi' : 'B. Investing Cash Flow'}
          </h4>
          <dl className="mt-2.5 space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Pembelian Peralatan' : 'Equipment CapEx'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.investing.equipmentPurchases, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Renovasi Gerai' : 'Store Renovation'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.investing.outletRenovation, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-[var(--app-divider)] pt-1.5 font-extrabold">
              <dt className="text-[var(--app-text-primary)]">{isId ? 'Kas Bersih Investasi' : 'Net Investing'}</dt>
              <dd className="text-[var(--app-danger-text)]">
                -{formatRupiah(Math.abs(cf.investing.netInvestingCashFlow), true)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[var(--app-border)] p-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? 'C. Arus Kas Pendanaan' : 'C. Financing Cash Flow'}
          </h4>
          <dl className="mt-2.5 space-y-1.5 text-[11px] tabular-nums">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Tambahan Modal Owner' : 'Owner Capital'}</dt>
              <dd className="font-bold text-[var(--app-success-text)]">
                +{formatRupiah(cf.financing.ownerCapitalInjection, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Pengembalian Pinjaman' : 'Loan Repayment'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.financing.loanRepayment, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">{isId ? 'Penarikan Prive Owner' : 'Owner Drawings'}</dt>
              <dd className="font-bold text-[var(--app-danger-text)]">
                -{formatRupiah(cf.financing.ownerDrawings, true)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-[var(--app-divider)] pt-1.5 font-extrabold">
              <dt className="text-[var(--app-text-primary)]">{isId ? 'Kas Bersih Pendanaan' : 'Net Financing'}</dt>
              <dd
                className={
                  cf.financing.netFinancingCashFlow >= 0
                    ? 'text-[var(--app-success-text)]'
                    : 'text-[var(--app-danger-text)]'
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
        <div className="rounded-2xl border border-[var(--app-border)] p-4">
          <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? 'Pemisahan Saldo per Kanal Kas' : 'Separated Channel Balances'}
          </h4>
          <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
            <div className="rounded-xl bg-[var(--app-surface-secondary)] p-2.5">
              <p className="text-[10px] font-bold text-[var(--app-text-secondary)]">{isId ? 'Kas Fisik Laci' : 'Physical Cash'}</p>
              <p className="mt-1 font-extrabold text-[var(--app-text-primary)]">
                {formatRupiah(cf.channels.physicalDrawerCash, true)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--app-surface-secondary)] p-2.5">
              <p className="text-[10px] font-bold text-[var(--app-text-secondary)]">Rekening Bank BCA</p>
              <p className="mt-1 font-extrabold text-[var(--app-text-primary)]">
                {formatRupiah(cf.channels.bankBca, true)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--app-surface-secondary)] p-2.5">
              <p className="text-[10px] font-bold text-[var(--app-text-secondary)]">Rekening Bank Mandiri</p>
              <p className="mt-1 font-extrabold text-[var(--app-text-primary)]">
                {formatRupiah(cf.channels.bankMandiri, true)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--app-surface-secondary)] p-2.5">
              <p className="text-[10px] font-bold text-[var(--app-text-secondary)]">Settlement QRIS</p>
              <p className="mt-1 font-extrabold text-[var(--app-text-primary)]">
                {formatRupiah(cf.channels.qrisSettlement, true)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--app-border)] p-4">
          <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
            {isId ? 'Visualisasi Arus Kas Mingguan (Masuk vs Keluar)' : 'Weekly Cash Flow (Inflow vs Outflow)'}
          </h4>
          <div className="space-y-2.5">
            {(cf.weeklyTrend || []).map((w) => (
              <div key={w.labelId} className="space-y-1 text-[11px] tabular-nums">
                <div className="flex justify-between font-semibold text-[var(--app-text-secondary)]">
                  <span>{isId ? w.labelId : w.labelEn}</span>
                  <span>
                    +{formatRupiah(w.inflow, false)} / -{formatRupiah(w.outflow, false)}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--app-surface-secondary)]">
                    <div
                      className="h-full rounded-full bg-[var(--chart-profit)]"
                      style={{ width: `${Math.round((w.inflow / maxBar) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--app-surface-secondary)]">
                    <div
                      className="h-full rounded-full bg-[var(--app-danger)]"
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
      className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-xs transition-colors"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-[var(--app-divider)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <h2
            id="financial-table-heading"
            className="text-sm font-extrabold uppercase tracking-wide text-[var(--app-text-primary)]"
          >
            {copy.tableTitle}
          </h2>
          <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-xs font-bold text-[var(--app-text-primary)] tabular-nums">
            {totalEntries} {isId ? 'Total Akun' : 'Total Accounts'}
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-warning-text)]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--app-warning)]" />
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
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <TrendingUp className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Belum Ada Data Keuangan' : 'No Financial Data Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Data laporan akan muncul setelah transaksi dan aktivitas operasional tercatat.'
              : 'Financial reports will appear once transactions and operational activities are recorded.'}
          </p>
          <button
            type="button"
            onClick={onNavigatePos}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)]"
          >
            <span>{isId ? 'Catat Transaksi Sekarang' : 'Record Transaction'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Tidak ditemukan data sesuai filter.' : 'No matching accounts found.'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Ubah kata kunci pencarian, tab kategori, atau status rekonsiliasi.'
              : 'Adjust your search keyword, category tab, or reconciliation status filter.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)]"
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
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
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

              <tbody className="divide-y divide-[var(--app-divider)]">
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
                      className="group transition-colors hover:bg-[var(--app-primary-subtle)]"
                    >
                      {/* Pos Keuangan & Kode */}
                      <td className="py-3.5 pl-5 pr-3 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(acc)}
                          className="flex items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          <div
                            aria-hidden="true"
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                          >
                            {acc.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-extrabold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)]">
                                {isId ? acc.nameId : acc.nameEn}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${tagCls}`}
                              >
                                {isId ? acc.tagId : acc.tagEn}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                              ID #{acc.displayCode} ({acc.code}) •{' '}
                              {isId ? acc.sourceChannelId : acc.sourceChannelEn}
                            </p>
                          </div>
                        </button>
                      </td>

                      {/* Kategori / Akun */}
                      <td className="px-3 py-3.5 align-middle">
                        <p className="text-xs font-bold text-[var(--app-text-primary)]">
                          {isId ? acc.categoryLabelId : acc.categoryLabelEn}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                          {isId ? acc.subCategoryLabelId : acc.subCategoryLabelEn}
                        </p>
                      </td>

                      {/* Rasio / Frekuensi */}
                      <td className="px-3 py-3.5 text-center align-middle">
                        <span className="inline-flex flex-col items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-text-primary)] tabular-nums">
                          <span>{isId ? acc.frequencyLabelId : acc.frequencyLabelEn}</span>
                          <span className="text-[10px] text-[var(--app-text-secondary)]">
                            ({isId ? acc.ratioSuffixId : acc.ratioSuffixEn})
                          </span>
                        </span>
                      </td>

                      {/* Nilai Nominal */}
                      <td className="whitespace-nowrap px-3 py-3.5 text-right align-middle">
                        <span
                          className={`text-xs font-extrabold tabular-nums sm:text-sm ${
                            isIncome
                              ? 'text-[var(--app-success-text)]'
                              : 'text-[var(--app-danger-text)]'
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
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
          <ul className="divide-y divide-[var(--app-divider)] md:hidden">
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
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                      >
                        {acc.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                          {isId ? acc.nameId : acc.nameEn}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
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
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]"
                    >
                      <MoreVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[var(--app-surface-secondary)] px-2 py-1 text-[11px] font-semibold text-[var(--app-text-primary)] tabular-nums">
                      {isId ? acc.frequencyLabelId : acc.frequencyLabelEn} (
                      {isId ? acc.ratioSuffixId : acc.ratioSuffixEn})
                    </span>
                    <span
                      className={`text-sm font-extrabold tabular-nums ${
                        isIncome
                          ? 'text-[var(--app-success-text)]'
                          : 'text-[var(--app-danger-text)]'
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
              className="fixed z-50 w-56 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewDetail(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <Eye className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{isId ? 'Lihat Detail Pos' : 'View Account Detail'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewSourceTransactions(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{isId ? 'Lihat Transaksi Sumber' : 'View Source Transactions'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onViewHistory(menuState.account);
                  setMenuState(null);
                }}
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
              >
                <History className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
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
                  className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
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
                className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-light)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Ekspor Rincian Pos' : 'Export Account Detail'}</span>
              </button>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
              {isId ? 'Menampilkan' : 'Showing'}{' '}
              <span className="font-bold text-[var(--app-text-primary)]">
                {startIndex}-{endIndex}
              </span>{' '}
              {isId ? 'dari' : 'of'}{' '}
              <span className="font-bold text-[var(--app-text-primary)]">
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
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Sebelumnya' : 'Prev'}</span>
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span key={item} className="px-1.5 text-xs font-bold text-[var(--app-text-muted)]">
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
                        ? 'bg-[var(--app-primary)] text-white shadow-xs hover:bg-[var(--app-primary-hover)]'
                        : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]'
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
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:text-[var(--app-text-primary)] disabled:opacity-40"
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
