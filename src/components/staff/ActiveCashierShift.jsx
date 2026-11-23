import React from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { formatWibTime } from '../../utils/dateFormatter';

export default function ActiveCashierShift({
  cashierShift,
  canManageShift,
  onOpenStartShiftModal,
  onOpenReconcileModal,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const isOpened = Boolean(cashierShift?.isShiftOpened);
  const latestOpname = cashierShift?.latestOpname;
  const diff = latestOpname ? Number(latestOpname.difference) || 0 : 0;

  const reconciliationLabel = !isOpened
    ? isId
      ? 'Menunggu Pembukaan Shift'
      : 'Awaiting Shift Open'
    : diff === 0
      ? isId
        ? 'Rp 0 (Seimbang)'
        : 'Rp 0 (Balanced)'
      : diff > 0
        ? `+${formatRupiah(diff, true)} (${isId ? 'Selisih Lebih' : 'Surplus'})`
        : `-${formatRupiah(Math.abs(diff), true)} (${isId ? 'Selisih Kurang' : 'Deficit'})`;

  const isBalanced = diff === 0;

  return (
    <section
      aria-labelledby="running-cashier-shift-heading"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Wallet className="h-4 w-4" />
          </div>
          <h2
            id="running-cashier-shift-heading"
            className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            {copy.cashierShiftTitle}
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
          <span>
            {isOpened
              ? cashierShift.drawerCode || 'Laci #01'
              : isId
                ? 'Shift Belum Dibuka'
                : 'Shift Closed'}
          </span>
        </span>
      </div>

      {!isOpened ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-warning-text)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-bold text-[var(--app-warning-text)]">
                  {isId ? 'Shift Belum Dibuka' : 'No Active Cashier Shift'}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--app-warning-text)] opacity-90">
                  {isId
                    ? 'Buka shift kasir untuk menetapkan kasir bertugas, saldo awal uang receh laci, dan pelacakan transaksi tunai.'
                    : 'Open a cashier shift to assign an active cashier, opening cash float, and physical drawer tracking.'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!canManageShift}
            onClick={onOpenStartShiftModal}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Open Shift Kasir' : 'Open Cashier Shift'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Kasir Bertugas' : 'Active Cashier'}
              </dt>
              <dd className="font-extrabold text-[var(--app-text-primary)]">
                {cashierShift.cashierName || 'Siti Aminah'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Saldo Awal Laci' : 'Opening Drawer Cash'}
              </dt>
              <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                {formatRupiah(cashierShift.openingCashBalance, true)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Kas Masuk Berjalan (Tunai)' : 'Cash Inflow (Drawer)'}
              </dt>
              <dd className="font-extrabold text-[var(--app-success-text)] tabular-nums">
                +{formatRupiah(cashierShift.cashIncomeTotal, true)}
              </dd>
            </div>

            {cashierShift.cashExpenseTotal > 0 && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--app-text-secondary)]">
                  {isId ? 'Kas Keluar (Tunai)' : 'Cash Outflow'}
                </dt>
                <dd className="font-bold text-[var(--app-danger-text)] tabular-nums">
                  -{formatRupiah(cashierShift.cashExpenseTotal, true)}
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Saldo Kas Sistem' : 'System Cash Balance'}
              </dt>
              <dd className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {formatRupiah(cashierShift.physicalCashBalance, true)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Jumlah Transaksi' : 'Total Transactions'}
              </dt>
              <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                {cashierShift.totalTransactionCount}{' '}
                {isId ? 'Nota Terbit' : 'Receipts'}
              </dd>
            </div>
          </dl>

          <p className="flex items-center gap-1.5 text-[11px] text-[var(--app-text-secondary)] tabular-nums">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isId ? 'Dibuka:' : 'Opened:'}{' '}
              {cashierShift.openedAt ? formatWibTime(cashierShift.openedAt) : '08:00 WIB'}{' '}
              • QRIS/Transfer ({formatRupiah(cashierShift.nonCashIncomeTotal, true)}) {isId ? 'terpisah' : 'separate'}
            </span>
          </p>

          {/* Cash Reconciliation Status Box */}
          <div
            className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${
              isBalanced
                ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)]'
                : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)]'
            }`}
          >
            <div>
              <p className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Status Rekonsiliasi Kas' : 'Cash Reconciliation'}
              </p>
              <p
                className={`mt-0.5 text-xs font-extrabold tabular-nums ${
                  isBalanced
                    ? 'text-[var(--app-success-text)]'
                    : 'text-[var(--app-warning-text)]'
                }`}
              >
                {reconciliationLabel}
              </p>
            </div>
            {isBalanced ? (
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

          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
            <button
              type="button"
              disabled={!canManageShift}
              onClick={() => onOpenReconcileModal('handover')}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-3 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Oper Shift Kasir' : 'Handover Shift'}</span>
            </button>

            <button
              type="button"
              disabled={!canManageShift}
              onClick={() => onOpenReconcileModal('close')}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Tutup Shift' : 'Close Shift'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
