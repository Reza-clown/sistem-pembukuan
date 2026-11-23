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
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 shadow-xs transition-colors sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Search */}
        <div className="relative flex-1 min-w-0 xl:max-w-lg">
          <label htmlFor="supplier-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
          />
          <input
            id="supplier-search-input"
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
              aria-label={isId ? 'Hapus pencarian supplier' : 'Clear supplier search'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="supplier-category-filter"
              value={categoryFilter}
              onChange={(event) => onChangeCategoryFilter(event.target.value)}
              className="h-11 w-full min-w-[180px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="supplier-status-filter"
              value={statusFilter}
              onChange={(event) => onChangeStatusFilter(event.target.value)}
              className="h-11 w-full min-w-[150px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="supplier-sort-select"
              value={sortBy}
              onChange={(event) => onChangeSortBy(event.target.value)}
              className="h-11 w-full min-w-[190px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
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
            className={`flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              hasActiveFilters
                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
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
