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
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 shadow-xs transition-colors sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* A. Search Transactions */}
        <div className="relative flex-1 min-w-0 xl:max-w-md">
          <label htmlFor="history-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
          />
          <input
            id="history-search-input"
            type="search"
            value={searchQuery}
            onChange={(event) => onChangeSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-10 pr-9 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15 sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label={isId ? 'Kosongkan kata kunci' : 'Clear search query'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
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
            className="flex h-11 items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
          >
            {typeSegments.map((seg) => {
              const active = typeFilter === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => onChangeTypeFilter(seg.id)}
                  aria-pressed={active}
                  className={`h-9 rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    active
                      ? seg.id === 'income'
                        ? 'bg-[var(--app-success-solid)] text-white shadow-xs'
                        : seg.id === 'expense'
                          ? 'bg-[var(--app-danger-solid)] text-white shadow-xs'
                          : 'bg-[var(--app-card-bg)] text-[var(--app-text-primary)] shadow-xs'
                      : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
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
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="history-period-select"
              value={period}
              onChange={(event) => onChangePeriod(event.target.value)}
              className="h-11 w-full min-w-[185px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="history-payment-select"
              value={paymentFilter}
              onChange={(event) => onChangePaymentFilter(event.target.value)}
              className="h-11 w-full min-w-[155px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="history-sort-select"
              value={sortBy}
              onChange={(event) => onChangeSortBy(event.target.value)}
              className="h-11 w-full min-w-[155px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              hasActiveFilters
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Custom Date Range Picker Row */}
      {period === 'custom' && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-3 sm:flex-row sm:items-end">
          <div className="flex-1 sm:max-w-[220px]">
            <label
              htmlFor="custom-start-date"
              className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
            >
              {copy.customStartLabel} (WIB)
            </label>
            <input
              id="custom-start-date"
              type="date"
              value={customStartDate}
              onChange={(event) => onChangeCustomStartDate(event.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <div className="flex-1 sm:max-w-[220px]">
            <label
              htmlFor="custom-end-date"
              className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
            >
              {copy.customEndLabel} (WIB)
            </label>
            <input
              id="custom-end-date"
              type="date"
              value={customEndDate}
              onChange={(event) => onChangeCustomEndDate(event.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>

          <p className="text-[11px] font-medium text-[var(--app-text-muted)]">
            {isId
              ? 'Zona waktu Asia/Jakarta (WIB). KPI membandingkan rentang hari yang setara.'
              : 'Asia/Jakarta timezone (WIB). KPIs compare against an equal prior day span.'}
          </p>
        </div>
      )}
    </section>
  );
}
