import React from 'react';
import { Receipt, Search, X } from 'lucide-react';
import { ProductThumbnail } from './CulinaryIcons';
import { formatRupiah } from '../../services/dashboardService';

const STATUS_BADGE_MAP = {
  pending: {
    container:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  cancelled: {
    container:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
  completed: {
    container:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
};

export default function RecentTransactions({
  lang,
  copy,
  transactions,
  totalCount,
  showAll,
  onToggleShowAll,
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

  const renderStatusBadge = (trx) => {
    if (trx.type === 'expense') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 whitespace-nowrap dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          <span>{lang === 'ID' ? 'Beban Toko' : 'Expense'}</span>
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
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-6"
    >
      {/* Header Row */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="recent-transactions-heading"
            className="text-base font-bold text-slate-900 dark:text-white sm:text-lg"
          >
            {copy.recentTransactionsTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {copy.recentTransactionsSub}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleShowAll}
          className="inline-flex min-h-[38px] self-start items-center gap-1.5 rounded-xl bg-orange-50 px-3.5 py-1.5 text-xs font-bold text-[#C24615] transition-colors hover:bg-orange-100 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:bg-orange-950/60 dark:text-orange-300 dark:hover:bg-orange-950"
        >
          <span>
            {showAll
              ? copy.showCompactBtn
              : `${copy.viewAllBtn} (${totalCount})`}
          </span>
        </button>
      </div>

      {/* Inline Search + Status Filter */}
      <div className="mb-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-xs">
          <label htmlFor="trx-table-search" className="sr-only">
            {lang === 'ID' ? 'Filter transaksi kasir' : 'Filter cashier transactions'}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            id="trx-table-search"
            type="search"
            value={localQuery}
            onChange={(event) => onChangeLocalQuery(event.target.value)}
            placeholder={
              lang === 'ID'
                ? 'Cari menu, meja, atau #TRX...'
                : 'Search menu, table, or #TRX...'
            }
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#D9531E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:focus:border-orange-400"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => onChangeLocalQuery('')}
              aria-label={lang === 'ID' ? 'Hapus filter tabel' : 'Clear table filter'}
              className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700"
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
                className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#D9531E] ${
                  isActive
                    ? 'bg-[#121621] text-white dark:bg-[#C24615]'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {transactions.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center dark:border-slate-700">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <Receipt className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {copy.emptyTransactionsTitle}
          </p>
          <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
            {copy.emptyTransactionsSub}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 min-h-[38px] rounded-xl bg-[#C24615] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#D9531E]"
          >
            {copy.resetFiltersBtn}
          </button>
        </div>
      ) : (
        <>
          {/* Tablet & Desktop Table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th scope="col" className="pb-3 pr-3">
                    {copy.colMenu}
                  </th>
                  <th scope="col" className="pb-3 px-3">
                    {copy.colCustomer}
                  </th>
                  <th scope="col" className="pb-3 px-3">
                    {copy.colTrxNo}
                  </th>
                  <th scope="col" className="pb-3 px-3">
                    {copy.colTime}
                  </th>
                  <th scope="col" className="pb-3 px-3 text-right">
                    {lang === 'ID' ? 'NOMINAL' : 'AMOUNT'}
                  </th>
                  <th scope="col" className="pb-3 pl-3 text-right">
                    {copy.colStatus}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {transactions.map((trx) => {
                  const isExpense = trx.type === 'expense';
                  return (
                    <tr
                      key={trx.id}
                      className="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 pr-3">
                        <button
                          type="button"
                          onClick={() => onInspectTransaction(trx)}
                          className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#D9531E] rounded-lg"
                        >
                          <ProductThumbnail iconKey={trx.iconKey} product={trx.product || null} size="sm" />
                          <span className="text-xs font-bold text-slate-900 transition-colors group-hover:text-[#C24615] dark:text-slate-100 dark:group-hover:text-orange-300">
                            {trx.menu}
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-3.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                        {trx.customer}
                      </td>
                      <td className="px-3 py-3.5 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                        {trx.id}
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-500 whitespace-nowrap tabular-nums dark:text-slate-400">
                        {trx.time}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right text-xs font-extrabold whitespace-nowrap tabular-nums ${
                          isExpense
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatRupiah(trx.amount, false)}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectTransaction(trx)}
                          aria-label={`${trx.menu} (${
                            isExpense
                              ? lang === 'ID'
                                ? 'Beban Toko'
                                : 'Expense'
                              : copy.statusLabels[trx.status]
                          })`}
                          className="inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-[#D9531E]"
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

          {/* Mobile Card List (no cramped horizontal scrolling) */}
          <ul className="space-y-2.5 sm:hidden">
            {transactions.map((trx) => {
              const isExpense = trx.type === 'expense';
              return (
                <li key={trx.id}>
                  <button
                    type="button"
                    onClick={() => onInspectTransaction(trx)}
                    className="flex w-full flex-col gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/50 p-3.5 text-left transition-colors hover:border-orange-200 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ProductThumbnail iconKey={trx.iconKey} product={trx.product || null} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                            {trx.menu}
                          </p>
                          <p className="truncate text-[11px] font-medium text-sky-700 dark:text-sky-300">
                            {trx.customer}
                          </p>
                        </div>
                      </div>
                      {renderStatusBadge(trx)}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
                      <span>{trx.id}</span>
                      <span
                        className={`font-extrabold ${
                          isExpense
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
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
