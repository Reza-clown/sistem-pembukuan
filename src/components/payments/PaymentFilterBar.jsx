import React from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import {
  PAYMENT_ACCOUNT_TYPE_OPTIONS,
  PAYMENT_SORT_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from '../../constants/paymentData';

export default function PaymentFilterBar({
  searchQuery,
  onChangeSearch,
  accountTypeFilter,
  onChangeAccountTypeFilter,
  statusFilter,
  onChangeStatusFilter,
  sortBy,
  onChangeSortBy,
  onResetFilters,
  hasActiveFilters,
  lang,
  copy,
}) {
  const isId = lang === 'ID';

  return (
    <section
      aria-label={isId ? 'Pencarian dan filter saluran pembayaran' : 'Search and filter payment channels'}
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 shadow-xs transition-colors"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search Input */}
        <div className="relative min-w-0 flex-1 lg:max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className="min-h-[42px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] py-2 pl-10 pr-9 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Select Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={accountTypeFilter}
            onChange={(e) => onChangeAccountTypeFilter(e.target.value)}
            aria-label={isId ? 'Filter tipe akun pembayaran' : 'Filter by account type'}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          >
            {PAYMENT_ACCOUNT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {isId ? opt.labelId : opt.labelEn}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => onChangeStatusFilter(e.target.value)}
            aria-label={isId ? 'Filter status koneksi akun' : 'Filter by connection status'}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          >
            {PAYMENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {isId ? opt.labelId : opt.labelEn}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => onChangeSortBy(e.target.value)}
            aria-label={isId ? 'Urutkan saluran pembayaran' : 'Sort payment channels'}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          >
            {PAYMENT_SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {isId ? opt.labelId : opt.labelEn}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-2 text-xs font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.resetFilters}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
