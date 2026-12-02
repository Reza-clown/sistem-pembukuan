import React from 'react';
import {
  ArrowUpDown,
  Filter,
  RotateCcw,
  Search,
  Tag,
  X,
} from 'lucide-react';
import {
  CATEGORY_ICON_REGISTRY,
  getCategoryIconKey,
} from '../../utils/categoryIcons';

export default function InventoryFilterBar({
  searchQuery,
  onChangeSearch,
  categoryFilter,
  onChangeCategoryFilter,
  categoryOptions,
  statusFilter,
  onChangeStatusFilter,
  activeTab,
  sortBy,
  onChangeSortBy,
  onResetFilters,
  hasActiveFilters,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const selectedCategoryOption = categoryOptions.find((cat) => cat.id === categoryFilter);
  const CategoryFilterIcon =
    categoryFilter === 'all'
      ? Tag
      : CATEGORY_ICON_REGISTRY[
          getCategoryIconKey(selectedCategoryOption || categoryFilter)
        ] || CATEGORY_ICON_REGISTRY.ShoppingBag;

  const statusOptions = [
    { id: 'all', label: `${copy.statusPrefix} ${copy.statusAll}` },
    ...(activeTab === 'all' || activeTab === 'menu'
      ? [
          { id: 'active', label: isId ? 'Aktif' : 'Active' },
          { id: 'ready', label: isId ? 'Siap Saji' : 'Ready to Serve' },
          { id: 'preorder', label: 'Pre-order' },
        ]
      : []),
    ...(activeTab !== 'menu'
      ? [
          { id: 'safe', label: isId ? 'Stok Aman' : 'Safe Stock' },
          { id: 'low_stock', label: isId ? 'Stok Menipis' : 'Low Stock' },
          { id: 'empty', label: isId ? 'Stok Habis' : 'Out of Stock' },
        ]
      : []),
    { id: 'inactive', label: isId ? 'Tidak Aktif' : 'Inactive' },
  ];

  const sortOptions = [
    { id: 'popular', label: isId ? 'Urutan: Penjualan Tertinggi' : 'Sort: Top Sales' },
    { id: 'name_asc', label: isId ? 'Nama A-Z' : 'Name A-Z' },
    { id: 'name_desc', label: isId ? 'Nama Z-A' : 'Name Z-A' },
    { id: 'hpp_asc', label: isId ? 'HPP / Biaya Terendah' : 'Lowest COGS / Cost' },
    { id: 'hpp_desc', label: isId ? 'HPP / Biaya Tertinggi' : 'Highest COGS / Cost' },
    { id: 'stock_asc', label: isId ? 'Stok Paling Sedikit' : 'Lowest Stock' },
    { id: 'stock_desc', label: isId ? 'Stok Tertinggi' : 'Highest Stock' },
  ];

  return (
    <section
      aria-label={isId ? 'Toolbar Pencarian & Filter Katalog' : 'Catalog Search & Filter Toolbar'}
      className="surface-card rounded-2xl p-3.5 transition-colors sm:p-4"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Search */}
        <div className="relative flex-1 min-w-0 xl:max-w-lg">
          <label htmlFor="inventory-search-input" className="sr-only">
            {copy.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
          />
          <input
            id="inventory-search-input"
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
              aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Category Dropdown */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="inventory-category-select" className="sr-only">
              {isId ? 'Filter kategori' : 'Filter category'}
            </label>
            <CategoryFilterIcon
              aria-hidden="true"
              className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
                categoryFilter === 'all'
                  ? 'text-[var(--app-text-muted)]'
                  : 'text-[var(--app-primary-accent)]'
              }`}
            />
            <select
              id="inventory-category-select"
              value={categoryFilter}
              onChange={(event) => onChangeCategoryFilter(event.target.value)}
              className="h-11 w-full min-w-[205px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              <option value="all">
                {copy.categoryPrefix} {copy.categoryAll}
              </option>
              {categoryOptions.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isId ? cat.labelId : cat.labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Status Dropdown */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="inventory-status-select" className="sr-only">
              {isId ? 'Filter status' : 'Filter status'}
            </label>
            <Filter
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="inventory-status-select"
              value={statusFilter}
              onChange={(event) => onChangeStatusFilter(event.target.value)}
              className="h-11 w-full min-w-[155px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              {statusOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Dropdown */}
          <div className="relative flex-1 sm:flex-initial">
            <label htmlFor="inventory-sort-select" className="sr-only">
              {isId ? 'Urutan data' : 'Sort order'}
            </label>
            <ArrowUpDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="inventory-sort-select"
              value={sortBy}
              onChange={(event) => onChangeSortBy(event.target.value)}
              className="h-11 w-full min-w-[185px] rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-8 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              {sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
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
