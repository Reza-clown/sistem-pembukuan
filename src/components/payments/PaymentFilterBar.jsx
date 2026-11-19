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
      className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search Input */}
        <div className="relative min-w-0 flex-1 lg:max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-10 pr-9 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-orange-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
            className="min-h-[42px] rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200"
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
            className="min-h-[42px] rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200"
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
            className="min-h-[42px] rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200"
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50/80 px-3 py-2 text-xs font-bold text-[#C24615] transition-colors hover:bg-orange-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-orange-800/60 dark:bg-orange-950/50 dark:text-orange-300 dark:hover:bg-orange-950"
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
