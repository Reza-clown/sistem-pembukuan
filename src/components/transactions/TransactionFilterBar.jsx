import React from 'react';
import {
  ArrowUpDown,
  CreditCard,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import PeriodDropdown from '../common/PeriodDropdown';
import FilterDropdown from '../common/FilterDropdown';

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
  ];

  const paymentOptions = [
    { id: 'all', label: copy.paymentAll },
    { id: 'qris', label: copy.paymentQris || 'QRIS' },
    { id: 'cash', label: copy.paymentCash },
    { id: 'transfer', label: copy.paymentTransfer },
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
      className="surface-card rounded-2xl p-3.5 transition-colors sm:p-4"
    >
      <div className="flex flex-col gap-3">
        {/* Row 1: Generous Search Input + Type Segmented Control */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* A. Search Transactions */}
          <div className="relative min-w-0 flex-1">
            <label htmlFor="history-search-input" className="sr-only">
              {copy.searchPlaceholder}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <input
              id="history-search-input"
              type="text"
              role="searchbox"
              enterKeyHint="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(event) => onChangeSearch(event.target.value)}
              placeholder={copy.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-10 pr-10 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15 sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* B. Transaction Type Segmented Control */}
          <div
            role="group"
            aria-label={isId ? 'Jenis transaksi' : 'Transaction type'}
            className="grid h-11 shrink-0 grid-cols-2 items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1 sm:inline-flex"
          >
            {typeSegments.map((seg) => {
              const active = typeFilter === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => onChangeTypeFilter(seg.id)}
                  aria-pressed={active}
                  className={`h-9 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    active
                      ? 'bg-[var(--app-primary)] text-white shadow-2xs'
                      : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {seg.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Period, Payment, Sort & Reset Controls */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--app-divider)] pt-3">
          {/* C. Period Custom Dropdown */}
          <PeriodDropdown
            buttonId="history-period-select"
            period={period}
            onChangePeriod={onChangePeriod}
            periodOptions={periodOptions}
            customStartDate={customStartDate}
            onChangeCustomStartDate={onChangeCustomStartDate}
            customEndDate={customEndDate}
            onChangeCustomEndDate={onChangeCustomEndDate}
            lang={lang}
            className="min-w-[155px] flex-1 sm:flex-initial"
          />

          {/* D. Payment Method Custom Dropdown */}
          <FilterDropdown
            buttonId="history-payment-select"
            value={paymentFilter}
            onChange={onChangePaymentFilter}
            options={paymentOptions}
            icon={CreditCard}
            ariaLabel={isId ? 'Metode bayar' : 'Payment method'}
            lang={lang}
            className="min-w-[148px] flex-1 sm:flex-initial"
          />

          {/* Sort Order Custom Dropdown */}
          <FilterDropdown
            buttonId="history-sort-select"
            value={sortBy}
            onChange={onChangeSortBy}
            options={sortOptions}
            icon={ArrowUpDown}
            ariaLabel={copy.sortLabel}
            lang={lang}
            align="right"
            className="min-w-[152px] flex-1 sm:flex-initial"
          />

          {/* E. Reset Filter Button */}
          <button
            type="button"
            onClick={onResetFilters}
            aria-label={copy.resetFilterLabel}
            title={copy.resetFilterLabel}
            className={`ml-auto flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              hasActiveFilters
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilterLabel}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
