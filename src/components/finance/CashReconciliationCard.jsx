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
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Store className="h-4 w-4" />
          </div>
          <h2
            id="cash-reconciliation-heading"
            className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            {copy.cashReconciliationTitle}
          </h2>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            isOpened
              ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              isOpened ? 'bg-[var(--app-success)]' : 'bg-[var(--app-warning)]'
            }`}
          />
          <span>{cashierShift?.drawerCode || 'Laci #01'}</span>
        </span>
      </div>

      {/* Key Reconciliation Metrics */}
      <dl className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Kasir Bertugas' : 'Active Cashier'}
          </dt>
          <dd className="font-extrabold text-[var(--app-text-primary)]">
            {cashierShift?.cashierName || 'Siti Aminah'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Saldo Awal Laci' : 'Opening Balance'}
          </dt>
          <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
            {isOpened
              ? formatRupiah(cashierShift?.openingCashBalance || 0, true)
              : '-'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Kas Masuk Berjalan' : 'Cash Inflow'}
          </dt>
          <dd className="font-extrabold text-[var(--app-success-text)] tabular-nums">
            +{formatRupiah(cashierShift?.cashIncomeTotal || 0, true)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Kas Keluar (Tunai)' : 'Cash Outflow'}
          </dt>
          <dd className="font-bold text-[var(--app-danger-text)] tabular-nums">
            -{formatRupiah(cashierShift?.cashExpenseTotal || 0, true)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-2">
          <dt className="font-semibold text-[var(--app-text-primary)]">
            {isId ? 'Saldo Sistem Laci' : 'System Drawer Cash'}
          </dt>
          <dd className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {isOpened
              ? formatRupiah(cashierShift?.physicalCashBalance || 0, true)
              : '-'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Jumlah Transaksi' : 'Total Transactions'}
          </dt>
          <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
            {cashierShift?.totalTransactionCount || 0}{' '}
            {isId ? 'Nota Terbit' : 'Receipts'}
          </dd>
        </div>
      </dl>

      <p className="mt-2.5 text-[11px] text-[var(--app-text-secondary)] tabular-nums">
        {isId ? 'Non-tunai (Transfer Bank):' : 'Non-cash (Bank Transfer):'}{' '}
        <span className="font-semibold text-[var(--app-text-primary)]">
          {formatRupiah(cashierShift?.nonCashIncomeTotal || 0, true)}
        </span>{' '}
        ({isId ? 'terpisah dari laci fisik' : 'excluded from physical cash'})
      </p>

      {/* Reconciliation Status Box */}
      <div
        className={`mt-3.5 flex items-center justify-between gap-2 rounded-2xl border p-3 ${
          isBalanced && isOpened
            ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)]'
            : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)]'
        }`}
      >
        <div>
          <p className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
            {isId ? 'Status Rekonsiliasi Kas' : 'Cash Reconciliation Status'}
          </p>
          <p
            className={`mt-0.5 text-xs font-extrabold tabular-nums ${
              isBalanced && isOpened
                ? 'text-[var(--app-success-text)]'
                : 'text-[var(--app-warning-text)]'
            }`}
          >
            {reconciliationLabel}
          </p>
          {latestOpname?.recordedAt && (
            <p className="mt-0.5 text-[10px] text-[var(--app-text-muted)]">
              {isId ? 'Audit terakhir:' : 'Last audit:'}{' '}
              {formatWibTime(latestOpname.recordedAt)}
            </p>
          )}
        </div>
        {isBalanced && isOpened ? (
          <CheckCircle2
            className="h-5 w-5 shrink-0 text-[var(--app-success-text)]"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="h-5 w-5 shrink-0 text-[var(--app-warning-text)]"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Z-Report Audit Button (High contrast in Light & Dark modes) */}
      <button
        type="button"
        onClick={onOpenZReportModal}
        disabled={!canAuditShift}
        className="mt-3.5 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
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
