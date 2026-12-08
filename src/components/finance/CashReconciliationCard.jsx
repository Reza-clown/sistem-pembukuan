import React from 'react';
import { Store } from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

function CashReconciliationCard({ cashierShift, lang, copy }) {
  const isId = lang === 'ID';
  const isOpened = Boolean(cashierShift?.isShiftOpened);
  const fmtInt = (val) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(
      Math.max(0, Math.round(Number(val) || 0)),
    );

  const transferIncome = Math.round(
    Number(
      cashierShift?.transferIncomeTotal ??
        cashierShift?.nonCashIncomeTotal ??
        0,
    ),
  );
  const shopeeIncome = Math.round(Number(cashierShift?.shopeeIncomeTotal ?? 0));

  return (
    <section
      aria-labelledby="cash-reconciliation-heading"
      className="surface-card rounded-2xl p-5 transition-colors"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Store className="h-4 w-4" />
          </div>
          <h2
            id="cash-reconciliation-heading"
            className="truncate text-sm font-bold text-[var(--app-text-primary)]"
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
          <span>
            {isOpened
              ? isId
                ? 'Laci Aktif'
                : 'Drawer Open'
              : isId
                ? 'Belum Buka'
                : 'Closed'}
          </span>
        </span>
      </div>

      {/* Key Cash & Bank Metrics (100% from Full Period Database Aggregation) */}
      <dl className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Kas Awal Laci' : 'Opening Cash'}
          </dt>
          <dd className="font-semibold text-[var(--app-text-primary)] tabular-nums">
            {isOpened
              ? formatRupiah(cashierShift?.openingCashBalance || 0, true)
              : '-'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Kas Masuk Tunai' : 'Cash Inflow'}
          </dt>
          <dd className="font-bold text-[var(--app-success-text)] tabular-nums">
            +{formatRupiah(cashierShift?.cashIncomeTotal || 0, true)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Kas Keluar Tunai' : 'Cash Outflow'}
          </dt>
          <dd className="font-bold text-[var(--app-danger-text)] tabular-nums">
            -{formatRupiah(cashierShift?.cashExpenseTotal || 0, true)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-2">
          <dt className="font-semibold text-[var(--app-text-primary)]">
            {isId ? 'Saldo Kas Fisik' : 'Physical Cash Balance'}
          </dt>
          <dd className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(cashierShift?.physicalCashBalance || 0, true)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Transaksi Aktif' : 'Active Transactions'}
          </dt>
          <dd className="font-semibold text-[var(--app-text-primary)] tabular-nums">
            {fmtInt(cashierShift?.totalTransactionCount || 0)}{' '}
            {isId ? 'nota' : 'receipts'}
          </dd>
        </div>
      </dl>

      <div className="mt-3 space-y-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[var(--app-text-secondary)]">
            {isId ? 'Masuk Transfer Bank' : 'Bank Transfer Inflow'}
          </span>
          <span className="font-extrabold text-[var(--app-primary-accent)] tabular-nums">
            {formatRupiah(transferIncome, true)}
          </span>
        </div>

        {shopeeIncome > 0 && (
          <div className="flex items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-2">
            <span className="font-medium text-[var(--app-text-secondary)]">
              ShopeePay / Transfer Shopee
            </span>
            <span className="font-extrabold text-[var(--app-info-text)] tabular-nums">
              {formatRupiah(shopeeIncome, true)}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

export default React.memo(CashReconciliationCard);
