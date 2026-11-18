import React from 'react';
import {
  ArrowUpDown,
  Calendar,
  CreditCard,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';

export default function TransactionFilterBar({
  searchQuery,
  onChangeSearch,
  typeFilter,
  onChangeTypeFilter,
  period,
  onChangePeriod,
  periodOptions,
  customStartDate,
  onChangeCustomStartDate,
  customEndDate,
  onChangeCustomEndDate,
  paymentFilter,
  onChangePaymentFilter,
  sortBy,
  onChangeSortBy,
  onResetFilters,
  hasActiveFilters,
  lang,
  copy,
}) {
  const isId = lang === 'ID';

  const typeSegments = [
    { id: 'all', label: copy.typeAll },
    { id: 'income', label: copy.typeIncome },
    { id: 'expense', label: copy.typeExpense },
  ];

  const paymentOptions = [
    { id: 'all', label: copy.paymentAll },
    { id: 'cash', label: copy.paymentCash },
    { id: 'transfer', label: copy.paymentTransfer },
    { id: 'qris', label: copy.paymentQris },
  ];

  const sortOptions = [
    { id: 'newest', label: copy.sortNewest },
    { id: 'oldest', label: copy.sortOldest },
    { id: 'highest', label: copy.sortHighest },
    { id: 'lowest', label: copy.sortLowest },
  ];

  return (
    <section
      aria-label={isId ? 'Toolbar Filter Transaksi' : 'Transaction Filter Toolbar'}
      className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* A. Search Transactions */}
        <div className="relative flex-1 min-w-0 xl:max-w-md">
          <label htmlFor="history-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            id="history-search-input"
            type="search"
            value={searchQuery}
            onChange={(event) => onChangeSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-9 text-xs font-medium text-slate-800 placeholder:text-slate-400 transition-colors focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-orange-400 dark:focus:bg-slate-900 sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label={isId ? 'Kosongkan kata kunci' : 'Clear search query'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* B, C, D, Sort & Reset Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* B. Transaction Type Segmented Control */}
          <div
            role="group"
            aria-label={isId ? 'Filter jenis transaksi' : 'Filter transaction type'}
            className="flex h-11 items-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 dark:border-slate-700 dark:bg-slate-900/70"
          >
            {typeSegments.map((seg) => {
              const active = typeFilter === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => onChangeTypeFilter(seg.id)}
                  aria-pressed={active}
                  className={`h-9 rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                    active
                      ? seg.id === 'income'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : seg.id === 'expense'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {seg.label}
                </button>
              );
            })}
          </div>

          {/* C. Period Filter */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="history-period-select" className="sr-only">
              {isId ? 'Filter periode tanggal' : 'Filter date period'}
            </label>
            <Calendar
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            />
            <select
              id="history-period-select"
              value={period}
              onChange={(event) => onChangePeriod(event.target.value)}
              className="h-11 w-full min-w-[185px] rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              {periodOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* D. Payment Method Filter */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="history-payment-select" className="sr-only">
              {isId ? 'Filter metode pembayaran' : 'Filter payment method'}
            </label>
            <CreditCard
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            />
            <select
              id="history-payment-select"
              value={paymentFilter}
              onChange={(event) => onChangePaymentFilter(event.target.value)}
              className="h-11 w-full min-w-[155px] rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              {paymentOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Order */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="history-sort-select" className="sr-only">
              {copy.sortLabel}
            </label>
            <ArrowUpDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            />
            <select
              id="history-sort-select"
              value={sortBy}
              onChange={(event) => onChangeSortBy(event.target.value)}
              className="h-11 w-full min-w-[155px] rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              {sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* E. Reset Filter Button */}
          <button
            type="button"
            onClick={onResetFilters}
            aria-label={copy.resetFilterLabel}
            title={copy.resetFilterLabel}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
              hasActiveFilters
                ? 'border-[#F3C5A8] bg-[#FFF8F2] text-[#C24615] hover:bg-[#FFEFE5] dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Custom Date Range Picker Row */}
      {period === 'custom' && (
        <div className="mt-3 flex flex-col gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:flex-row sm:items-end">
          <div className="flex-1 sm:max-w-[220px]">
            <label
              htmlFor="custom-start-date"
              className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300"
            >
              {copy.customStartLabel} (WIB)
            </label>
            <input
              id="custom-start-date"
              type="date"
              value={customStartDate}
              onChange={(event) => onChangeCustomStartDate(event.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-800 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
            />
          </div>

          <div className="flex-1 sm:max-w-[220px]">
            <label
              htmlFor="custom-end-date"
              className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300"
            >
              {copy.customEndLabel} (WIB)
            </label>
            <input
              id="custom-end-date"
              type="date"
              value={customEndDate}
              onChange={(event) => onChangeCustomEndDate(event.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-800 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
            />
          </div>

          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isId
              ? 'Zona waktu Asia/Jakarta (WIB). KPI membandingkan rentang hari yang setara.'
              : 'Asia/Jakarta timezone (WIB). KPIs compare against an equal prior day span.'}
          </p>
        </div>
      )}
    </section>
  );
}
