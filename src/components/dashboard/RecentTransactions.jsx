import React from 'react';
import { ArrowRight, Plus, Receipt } from 'lucide-react';
import { ProductThumbnail } from './CulinaryIcons';
import { formatRupiah } from '../../services/dashboardService';

const STATUS_BADGE_MAP = {
  pending: {
    container:
      'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
    dot: 'bg-[var(--app-warning)]',
  },
  cancelled: {
    container:
      'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
    dot: 'bg-[var(--app-danger)]',
  },
  completed: {
    container:
      'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
    dot: 'bg-[var(--app-success)]',
  },
};

export default function RecentTransactions({
  lang,
  copy,
  transactions,
  onOpenFullHistory,
  onRecordTransaction,
  onResetFilters,
  onInspectTransaction,
}) {
  const isId = lang === 'ID';

  const renderStatusBadge = (trx) => {
    if (trx.type === 'expense') {
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-danger-text)]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[var(--app-danger)]"
          />
          <span>{isId ? 'Pengeluaran' : 'Expense'}</span>
        </span>
      );
    }
    const style = STATUS_BADGE_MAP[trx.status] || STATUS_BADGE_MAP.pending;
    const label = copy.statusLabels[trx.status] || trx.status;
    return (
      <span
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.container}`}
      >
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
        <span>{label}</span>
      </span>
    );
  };

  return (
    <section
      aria-labelledby="recent-transactions-heading"
      className="surface-card flex h-full flex-col rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2
          id="recent-transactions-heading"
          className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
        >
          {isId ? 'Transaksi Terbaru' : 'Recent Transactions'}
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {onRecordTransaction && (
            <button
              type="button"
              onClick={onRecordTransaction}
              className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Catat Transaksi' : 'Record Sale'}</span>
            </button>
          )}

          {onOpenFullHistory && (
            <button
              type="button"
              onClick={onOpenFullHistory}
              className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <span>{isId ? 'Lihat Semua' : 'View All'}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {transactions.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--app-border)] px-4 py-10 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]">
            <Receipt className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-bold text-[var(--app-text-primary)]">
            {copy.emptyTransactionsTitle}
          </p>
          <p className="mt-1 max-w-xs text-xs text-[var(--app-text-secondary)]">
            {copy.emptyTransactionsSub}
          </p>
          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="btn-press mt-4 min-h-[38px] rounded-xl bg-[var(--app-primary)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
            >
              {copy.resetFiltersBtn}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] text-xs font-semibold text-[var(--app-text-secondary)]">
                  <th scope="col" className="pb-3 pr-4">
                    {copy.colMenu}
                  </th>
                  <th scope="col" className="px-3 pb-3">
                    {copy.colTime}
                  </th>
                  <th scope="col" className="px-3 pb-3 text-right">
                    {isId ? 'Nominal' : 'Amount'}
                  </th>
                  <th scope="col" className="pb-3 pl-3 text-right">
                    {copy.colStatus}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-divider)]">
                {transactions.slice(0, 5).map((trx) => {
                  const isExpense = trx.type === 'expense';
                  return (
                    <tr
                      key={trx.id}
                      className="group transition-colors hover:bg-[var(--app-surface-secondary)]/65"
                    >
                      <td className="py-3.5 pr-4">
                        <button
                          type="button"
                          onClick={() => onInspectTransaction(trx)}
                          className="flex items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          <ProductThumbnail
                            name={trx.product?.name || trx.menu}
                            tone={isExpense ? 'expense' : 'income'}
                            product={trx.product || null}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)]">
                              {trx.menu}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)]">
                              {trx.paymentMethod}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-[var(--app-text-secondary)] tabular-nums">
                        {trx.time}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-3.5 text-right text-sm font-bold tabular-nums ${
                          isExpense
                            ? 'text-[var(--app-danger-text)]'
                            : 'text-[var(--app-success-text)]'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatRupiah(trx.amount, true)}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectTransaction(trx)}
                          aria-label={`${trx.menu} (${
                            isExpense
                              ? isId
                                ? 'Pengeluaran'
                                : 'Expense'
                              : copy.statusLabels[trx.status]
                          })`}
                          className="inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          {renderStatusBadge(trx)}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2.5 sm:hidden">
            {transactions.slice(0, 5).map((trx) => {
              const isExpense = trx.type === 'expense';
              return (
                <li key={trx.id}>
                  <button
                    type="button"
                    onClick={() => onInspectTransaction(trx)}
                    className="flex w-full flex-col gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-left transition-colors hover:border-[var(--app-primary-border)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ProductThumbnail
                          name={trx.product?.name || trx.menu}
                          tone={isExpense ? 'expense' : 'income'}
                          product={trx.product || null}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                            {trx.menu}
                          </p>
                          <p className="truncate text-[11px] text-[var(--app-text-secondary)]">
                            {trx.paymentMethod} • {trx.time}
                          </p>
                        </div>
                      </div>
                      {renderStatusBadge(trx)}
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--app-divider)] pt-2 text-xs tabular-nums">
                      <span className="text-[var(--app-text-muted)]">{trx.id}</span>
                      <span
                        className={`font-bold ${
                          isExpense
                            ? 'text-[var(--app-danger-text)]'
                            : 'text-[var(--app-success-text)]'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatRupiah(trx.amount, true)}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
