import React from 'react';
import {
  ArrowUpDown,
  Calendar,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  FINANCIAL_SORT_OPTIONS,
  FINANCIAL_STATUS_OPTIONS,
} from '../../constants/financialData';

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
  statusFilter,
  onChangeStatusFilter,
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
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 shadow-xs transition-colors sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0 xl:max-w-lg">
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
              aria-label={isId ? 'Hapus pencarian akun' : 'Clear account search'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Filter */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="financial-period-select" className="sr-only">
              {isId ? 'Filter periode laporan' : 'Filter report period'}
            </label>
            <Calendar
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="financial-period-select"
              value={period}
              onChange={(e) => onChangePeriod(e.target.value)}
              className="h-11 w-full min-w-[175px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              {periodOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="financial-status-select" className="sr-only">
              {isId ? 'Filter status rekonsiliasi' : 'Filter reconciliation status'}
            </label>
            <Filter
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="financial-status-select"
              value={statusFilter}
              onChange={(e) => onChangeStatusFilter(e.target.value)}
              className="h-11 w-full min-w-[175px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              {FINANCIAL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isId ? opt.labelId : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Filter */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="financial-sort-select" className="sr-only">
              {isId ? 'Urutan pos keuangan' : 'Sort financial accounts'}
            </label>
            <ArrowUpDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="financial-sort-select"
              value={sortBy}
              onChange={(e) => onChangeSortBy(e.target.value)}
              className="h-11 w-full min-w-[175px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              {FINANCIAL_SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isId ? opt.labelId : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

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

      {/* Custom Date Range Picker (Asia/Jakarta WIB) */}
      {period === 'custom' && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[var(--app-divider)] pt-3 sm:flex-row sm:items-end">
          <div className="flex-1 sm:max-w-[200px]">
            <label
              htmlFor="financial-custom-start"
              className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Tanggal Mulai (WIB)' : 'Start Date (WIB)'}
            </label>
            <input
              id="financial-custom-start"
              type="date"
              value={customStartDate}
              onChange={(e) => onChangeCustomStartDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
          <div className="flex-1 sm:max-w-[200px]">
            <label
              htmlFor="financial-custom-end"
              className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Tanggal Selesai (WIB)' : 'End Date (WIB)'}
            </label>
            <input
              id="financial-custom-end"
              type="date"
              value={customEndDate}
              onChange={(e) => onChangeCustomEndDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
          {dateRangeError && (
            <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
              {dateRangeError}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
