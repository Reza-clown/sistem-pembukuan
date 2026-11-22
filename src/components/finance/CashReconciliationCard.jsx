import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Store,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { formatWibTime } from '../../utils/dateFormatter';

export default function CashReconciliationCard({
  cashierShift,
  canAuditShift,
  onOpenZReportModal,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const isOpened = Boolean(cashierShift?.isShiftOpened);
  const latestOpname = cashierShift?.latestOpname;
  const diff = latestOpname ? Number(latestOpname.difference) || 0 : 0;
  const isBalanced = diff === 0;

  const reconciliationLabel = !isOpened
    ? isId
      ? 'Shift Belum Dibuka'
      : 'Shift Closed'
    : diff === 0
      ? isId
        ? 'Rp 0 (Seimbang)'
        : 'Rp 0 (Balanced)'
      : diff > 0
        ? `+${formatRupiah(diff, true)} (${isId ? 'Selisih Lebih' : 'Surplus'})`
        : `-${formatRupiah(Math.abs(diff), true)} (${isId ? 'Selisih Kurang' : 'Deficit'})`;

  return (
    <section
      aria-labelledby="cash-reconciliation-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Store className="h-4 w-4" />
          </div>
          <h2
            id="cash-reconciliation-heading"
            className="truncate text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {copy.cashReconciliationTitle}
          </h2>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            isOpened
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              isOpened ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span>{cashierShift?.drawerCode || 'Laci #01'}</span>
        </span>
      </div>

      {/* Key Reconciliation Metrics */}
      <dl className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'Kasir Bertugas' : 'Active Cashier'}
          </dt>
          <dd className="font-extrabold text-slate-900 dark:text-white">
            {cashierShift?.cashierName || 'Siti Aminah'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'Saldo Awal Laci' : 'Opening Balance'}
          </dt>
          <dd className="font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {isOpened
              ? formatRupiah(cashierShift?.openingCashBalance || 0, true)
              : '-'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'Kas Masuk Berjalan' : 'Cash Inflow'}
          </dt>
          <dd className="font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
            +{formatRupiah(cashierShift?.cashIncomeTotal || 0, true)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'Kas Keluar (Tunai)' : 'Cash Outflow'}
          </dt>
          <dd className="font-bold text-rose-700 tabular-nums dark:text-rose-400">
            -{formatRupiah(cashierShift?.cashExpenseTotal || 0, true)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
          <dt className="font-semibold text-slate-700 dark:text-slate-200">
            {isId ? 'Saldo Sistem Laci' : 'System Drawer Cash'}
          </dt>
          <dd className="font-extrabold text-slate-900 tabular-nums dark:text-white">
            {isOpened
              ? formatRupiah(cashierShift?.physicalCashBalance || 0, true)
              : '-'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'Jumlah Transaksi' : 'Total Transactions'}
          </dt>
          <dd className="font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {cashierShift?.totalTransactionCount || 0}{' '}
            {isId ? 'Nota Terbit' : 'Receipts'}
          </dd>
        </div>
      </dl>

      <p className="mt-2.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
        {isId ? 'Non-tunai QRIS & Transfer:' : 'Non-cash QRIS & Transfer:'}{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          {formatRupiah(cashierShift?.nonCashIncomeTotal || 0, true)}
        </span>{' '}
        ({isId ? 'terpisah dari laci fisik' : 'excluded from physical cash'})
      </p>

      {/* Reconciliation Status Box */}
      <div
        className={`mt-3.5 flex items-center justify-between gap-2 rounded-2xl border p-3 ${
          isBalanced && isOpened
            ? 'border-emerald-200/80 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30'
            : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/30'
        }`}
      >
        <div>
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {isId ? 'Status Rekonsiliasi Kas' : 'Cash Reconciliation Status'}
          </p>
          <p
            className={`mt-0.5 text-xs font-extrabold tabular-nums ${
              isBalanced && isOpened
                ? 'text-emerald-800 dark:text-emerald-300'
                : 'text-amber-800 dark:text-amber-300'
            }`}
          >
            {reconciliationLabel}
          </p>
          {latestOpname?.recordedAt && (
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
              {isId ? 'Audit terakhir:' : 'Last audit:'}{' '}
              {formatWibTime(latestOpname.recordedAt)}
            </p>
          )}
        </div>
        {isBalanced && isOpened ? (
          <CheckCircle2
            className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Z-Report Audit Button (High contrast in Light & Dark modes) */}
      <button
        type="button"
        onClick={onOpenZReportModal}
        disabled={!canAuditShift}
        className="mt-3.5 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 transition-colors hover:border-[#F3C5A8] hover:bg-[#FFF8F2] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-orange-500/40 dark:hover:bg-orange-950/30 dark:hover:text-orange-300"
      >
        <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {isId
            ? 'Buka Audit Tutup Buku (Z-Report)'
            : 'Open Closing Audit (Z-Report)'}
        </span>
      </button>
    </section>
  );
}
