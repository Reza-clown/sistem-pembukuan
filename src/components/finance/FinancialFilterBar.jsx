import React from 'react';
import { ArrowUpDown, RotateCcw, Search, X } from 'lucide-react';
import { FINANCIAL_SORT_OPTIONS } from '../../constants/financialData';
import PeriodDropdown from '../common/PeriodDropdown';
import FilterDropdown from '../common/FilterDropdown';

export default function FinancialFilterBar({
  searchQuery,
  onChangeSearch,
  period,
  onChangePeriod,
  periodOptions,
  customStartDate,
  onChangeCustomStartDate,
  customEndDate,
  onChangeCustomEndDate,
  sortBy,
  onChangeSortBy,
  onResetFilters,
  hasActiveFilters,
  dateRangeError,
  lang,
  copy,
}) {
  const isId = lang === 'ID';

  return (
    <section
      aria-label={isId ? 'Toolbar Pencarian & Filter Laporan' : 'Financial Search & Filter Toolbar'}
      className="surface-card rounded-2xl p-3.5 transition-colors sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Search Input */}
        <div className="relative min-w-0 flex-1 xl:max-w-lg">
          <label htmlFor="financial-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
          />
          <input
            id="financial-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-10 pr-9 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15 sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Custom Dropdown */}
          <PeriodDropdown
            buttonId="financial-period-select"
            period={period}
            onChangePeriod={onChangePeriod}
            periodOptions={periodOptions}
            customStartDate={customStartDate}
            onChangeCustomStartDate={onChangeCustomStartDate}
            customEndDate={customEndDate}
            onChangeCustomEndDate={onChangeCustomEndDate}
            dateRangeError={dateRangeError}
            lang={lang}
            className="flex-1 min-w-[148px] sm:flex-initial"
          />

          {/* Sort Custom Dropdown */}
          <FilterDropdown
            buttonId="financial-sort-select"
            value={sortBy}
            onChange={onChangeSortBy}
            options={FINANCIAL_SORT_OPTIONS}
            icon={ArrowUpDown}
            ariaLabel={isId ? 'Urutan pos' : 'Sort items'}
            lang={lang}
            align="right"
            className="flex-1 min-w-[155px] sm:flex-initial"
          />

          {/* Reset Filters */}
          <button
            type="button"
            onClick={onResetFilters}
            aria-label={copy.resetFilter}
            title={copy.resetFilter}
            className={`flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              hasActiveFilters
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] hover:opacity-90'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.resetFilter}</span>
          </button>
        </div>
      </div>

      {period === 'custom' && dateRangeError && (
        <p role="alert" className="mt-2.5 text-xs font-semibold text-[var(--app-danger-text)]">
          {dateRangeError}
        </p>
      )}
    </section>
  );
}
