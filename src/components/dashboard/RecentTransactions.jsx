import React from 'react';
import { Receipt, Search, X } from 'lucide-react';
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
  totalCount,
  showAll,
  onToggleShowAll,
  onOpenFullHistory,
  localQuery,
  onChangeLocalQuery,
  statusFilter,
  onChangeStatusFilter,
  onResetFilters,
  onInspectTransaction,
}) {
  const statusFilters = [
    { id: 'all', label: copy.filterStatusAll },
    { id: 'pending', label: copy.statusLabels.pending },
    { id: 'completed', label: copy.statusLabels.completed },
    { id: 'expense', label: lang === 'ID' ? 'Pengeluaran' : 'Expenses' },
    { id: 'cancelled', label: copy.statusLabels.cancelled },
  ];

  const showFilterBar =
    showAll || Boolean(localQuery) || statusFilter !== 'all';

  const renderStatusBadge = (trx) => {
    if (trx.type === 'expense') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-danger-text)] whitespace-nowrap">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--app-danger)]" />
          <span>{lang === 'ID' ? 'Pengeluaran' : 'Expense'}</span>
        </span>
      );
    }
    const style = STATUS_BADGE_MAP[trx.status] || STATUS_BADGE_MAP.pending;
    const label = copy.statusLabels[trx.status] || trx.status;
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${style.container}`}
      >
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
        <span>{label}</span>
      </span>
    );
  };

  return (
    <section
      aria-labelledby="recent-transactions-heading"
      className="flex h-full flex-col rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-6 shadow-2xs transition-colors"
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="recent-transactions-heading"
            className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
          >
            {copy.recentTransactionsTitle}
          </h2>
          <p className="mt-1 text-xs text-[var(--app-text-secondary)]">
            {copy.recentTransactionsSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={onToggleShowAll}
            className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3.5 py-1.5 text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <span>
              {showAll
                ? copy.showCompactBtn
                : `${copy.viewAllBtn} (${totalCount})`}
            </span>
          </button>

          {onOpenFullHistory && (
            <button
              type="button"
              onClick={onOpenFullHistory}
              className="btn-press inline-flex min-h-[38px] items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              {lang === 'ID' ? 'Buku Kas Lengkap' : 'Full Ledger'}
            </button>
          )}
        </div>
      </div>

      {showFilterBar && (
        <div className="anim-pop-in mb-5 flex flex-col gap-2.5 rounded-xl border border-[var(--app-divider)] bg-[var(--app-surface-secondary)] p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-xs">
            <label htmlFor="trx-table-search" className="sr-only">
              {lang === 'ID' ? 'Filter transaksi kasir' : 'Filter cashier transactions'}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <input
              id="trx-table-search"
              type="search"
              value={localQuery}
              onChange={(event) => onChangeLocalQuery(event.target.value)}
              placeholder={
                lang === 'ID'
                  ? 'Cari menu, meja, atau nomor struk...'
                  : 'Search menu, table, or receipt...'
              }
              className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-8 pr-8 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            {localQuery && (
              <button
                type="button"
                onClick={() => onChangeLocalQuery('')}
                aria-label={lang === 'ID' ? 'Hapus filter tabel' : 'Clear table filter'}
                className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label={lang === 'ID' ? 'Filter status pesanan' : 'Filter order status'}
            className="flex flex-wrap items-center gap-1.5"
          >
            {statusFilters.map((filter) => {
              const isActive = statusFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => onChangeStatusFilter(filter.id)}
                  aria-pressed={isActive}
                  className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    isActive
                      ? 'bg-[var(--app-primary)] text-white'
                      : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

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
          <button
            type="button"
            onClick={onResetFilters}
            className="btn-press mt-4 min-h-[38px] rounded-xl bg-[var(--app-primary)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
          >
            {copy.resetFiltersBtn}
          </button>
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
                  <th scope="col" className="pb-3 px-3">
                    {copy.colTime}
                  </th>
                  <th scope="col" className="pb-3 px-3 text-right">
                    {lang === 'ID' ? 'Nominal' : 'Amount'}
                  </th>
                  <th scope="col" className="pb-3 pl-3 text-right">
                    {copy.colStatus}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-divider)]">
                {transactions.map((trx) => {
                  const isExpense = trx.type === 'expense';
                  return (
                    <tr
                      key={trx.id}
                      className="group transition-colors hover:bg-[var(--app-primary-subtle)]"
                    >
                      <td className="py-4 pr-4">
                        <button
                          type="button"
                          onClick={() => onInspectTransaction(trx)}
                          className="flex items-center gap-3.5 text-left rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          <ProductThumbnail iconKey={trx.iconKey} product={trx.product || null} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)]">
                              {trx.menu}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)]">
                              {trx.customer} • {trx.paymentMethod}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-4 text-xs text-[var(--app-text-secondary)] whitespace-nowrap tabular-nums">
                        {trx.time}
                      </td>
                      <td
                        className={`px-3 py-4 text-right text-sm font-extrabold whitespace-nowrap tabular-nums ${
                          isExpense
                            ? 'text-[var(--app-danger-text)]'
                            : 'text-[var(--app-success-text)]'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatRupiah(trx.amount, false)}
                      </td>
                      <td className="py-4 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectTransaction(trx)}
                          aria-label={`${trx.menu} (${
                            isExpense
                              ? lang === 'ID'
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

          <ul className="space-y-3 sm:hidden">
            {transactions.map((trx) => {
              const isExpense = trx.type === 'expense';
              return (
                <li key={trx.id}>
                  <button
                    type="button"
                    onClick={() => onInspectTransaction(trx)}
                    className="flex w-full flex-col gap-2.5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-left transition-colors hover:border-[var(--app-primary-border)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ProductThumbnail iconKey={trx.iconKey} product={trx.product || null} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[var(--app-text-primary)]">
                            {trx.menu}
                          </p>
                          <p className="truncate text-[11px] font-medium text-[var(--app-text-secondary)]">
                            {trx.customer}
                          </p>
                        </div>
                      </div>
                      {renderStatusBadge(trx)}
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--app-divider)] pt-2 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                      <span>{trx.paymentMethod}</span>
                      <span
                        className={`font-extrabold ${
                          isExpense
                            ? 'text-[var(--app-danger-text)]'
                            : 'text-[var(--app-success-text)]'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatRupiah(trx.amount, false)}
                      </span>
                      <span>{trx.time}</span>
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
