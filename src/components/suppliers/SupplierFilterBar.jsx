import React from 'react';
import {
  ArrowUpDown,
  Filter,
  RotateCcw,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { SUPPLIER_CATEGORIES } from '../../constants/supplierData';

export default function SupplierFilterBar({
  searchQuery,
  onChangeSearch,
  categoryFilter,
  onChangeCategoryFilter,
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

  const sortOptions = [
    { id: 'name_asc', label: isId ? 'Urutan: Nama A-Z' : 'Sort: Name A-Z' },
    { id: 'name_desc', label: isId ? 'Nama Z-A' : 'Name Z-A' },
    { id: 'code_asc', label: isId ? 'Kode Supplier A-Z' : 'Code A-Z' },
    { id: 'po_desc', label: isId ? 'Total PO Terbanyak' : 'Most POs' },
    {
      id: 'value_desc',
      label: isId ? 'Nilai Pembelian Tertinggi' : 'Highest Purchase Value',
    },
    { id: 'updated_desc', label: isId ? 'Terbaru Diperbarui' : 'Recently Updated' },
  ];

  return (
    <section
      aria-label={isId ? 'Toolbar Pencarian & Filter Supplier' : 'Supplier Search & Filter Toolbar'}
      className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Search */}
        <div className="relative flex-1 min-w-0 xl:max-w-lg">
          <label htmlFor="supplier-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            id="supplier-search-input"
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
              aria-label={isId ? 'Hapus pencarian supplier' : 'Clear supplier search'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filters & Sort */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="supplier-category-filter" className="sr-only">
              {isId ? 'Filter kategori supplier' : 'Filter supplier category'}
            </label>
            <Tag
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="supplier-category-filter"
              value={categoryFilter}
              onChange={(event) => onChangeCategoryFilter(event.target.value)}
              className="h-11 w-full min-w-[180px] rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="all">{copy.categoryAll}</option>
              {SUPPLIER_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isId ? cat.labelId : cat.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="supplier-status-filter" className="sr-only">
              {isId ? 'Filter status supplier' : 'Filter supplier status'}
            </label>
            <Filter
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="supplier-status-filter"
              value={statusFilter}
              onChange={(event) => onChangeStatusFilter(event.target.value)}
              className="h-11 w-full min-w-[150px] rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="all">{copy.statusAll}</option>
              <option value="active">{copy.statusActive}</option>
              <option value="inactive">{copy.statusInactive}</option>
            </select>
          </div>

          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="supplier-sort-select" className="sr-only">
              {isId ? 'Urutan data supplier' : 'Sort suppliers'}
            </label>
            <ArrowUpDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="supplier-sort-select"
              value={sortBy}
              onChange={(event) => onChangeSortBy(event.target.value)}
              className="h-11 w-full min-w-[190px] rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              {sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            aria-label={copy.resetFilterLabel}
            title={copy.resetFilterLabel}
            className={`flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
              hasActiveFilters
                ? 'border-[#F3C5A8] bg-[#FFF8F2] text-[#C24615] hover:bg-[#FFEFE5] dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.resetFilterLabel}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
