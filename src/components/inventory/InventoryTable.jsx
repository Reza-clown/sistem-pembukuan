import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Calculator,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Eye,
  FilePlus2,
  History,
  MoreVertical,
  Package,
  PackageMinus,
  PackagePlus,
  Pencil,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { ItemInitialBadge } from '../dashboard/CulinaryIcons';

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 1) return [1];
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push('ellipsis-start');
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (currentPage < totalPages - 2) pages.push('ellipsis-end');
  pages.push(totalPages);
  return pages;
}

function StockAvailabilityCell({ row, lang }) {
  const isId = lang === 'ID';
  const qty = Math.max(0, Number(row.quantity ?? 0) || 0);
  const min = Math.max(0, Number(row.minStockValue ?? row.minStock ?? 0) || 0);
  const unit = row.unit || 'pcs';
  const status = row.stockStatus || (qty <= 0 ? 'empty' : qty <= min ? 'low' : 'safe');

  const pillClass =
    status === 'empty'
      ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
      : status === 'low'
        ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
        : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]';

  const pillLabel =
    status === 'empty'
      ? isId
        ? 'Habis'
        : 'Out'
      : status === 'low'
        ? isId
          ? 'Menipis'
          : 'Low'
        : isId
          ? 'Aman'
          : 'Safe';

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
          {qty} {unit}
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${pillClass}`}
        >
          {pillLabel}
        </span>
      </div>
      <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
        Min. {min} {unit}
      </p>
    </div>
  );
}

function StatusBadge({ row, lang }) {
  const isId = lang === 'ID';
  if (!row.isActive) {
    return (
      <span className="inline-flex items-center rounded-full border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)]">
        {isId ? 'Tidak Aktif' : 'Inactive'}
      </span>
    );
  }

  if (row.kind === 'menu') {
    if (row.trackStock && (row.stockStatus === 'empty' || row.stockStatus === 'low')) {
      return row.stockStatus === 'empty' ? (
        <span className="inline-flex items-center rounded-full border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-danger-text)]">
          {isId ? 'Stok Habis' : 'Out of Stock'}
        </span>
      ) : (
        <span className="inline-flex items-center rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)]">
          {isId ? 'Stok Menipis' : 'Low Stock'}
        </span>
      );
    }
    if (row.salesType === 'preorder') {
      return (
        <span className="inline-flex items-center rounded-full border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-info-text)]">
          Pre-order
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)]">
        {isId ? 'Siap Saji' : 'Ready'}
      </span>
    );
  }

  if (row.stockStatus === 'empty') {
    return (
      <span className="inline-flex items-center rounded-full border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-danger-text)]">
        {isId ? 'Stok Habis' : 'Out of Stock'}
      </span>
    );
  }
  if (row.stockStatus === 'low') {
    return (
      <span className="inline-flex items-center rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)]">
        {isId ? 'Stok Menipis' : 'Low Stock'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)]">
      {isId ? 'Stok Aman' : 'Safe Stock'}
    </span>
  );
}

export default function InventoryTable({
  rows,
  allItemsCount,
  totalEntries,
  activeTab,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onChangePageSize,
  permissions,
  onViewDetail,
  onEditItem,
  onDuplicateProduct,
  onToggleStatus,
  onDeleteProduct,
  onManageRecipe,
  onSimulateHpp,
  onAdjustStock,
  onViewMovements,
  onClearFilters,
  onOpenAddMenu,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [openMenuState, setOpenMenuState] = useState(null);
  const [failedImageUrls, setFailedImageUrls] = useState(() => new Set());
  const menuPanelRef = useRef(null);

  const markImageFailed = (url) => {
    if (!url) return;
    setFailedImageUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  useEffect(() => {
    if (!openMenuState) return undefined;
    const handleClose = () => setOpenMenuState(null);
    const handleMouseDown = (event) => {
      if (
        menuPanelRef.current &&
        !menuPanelRef.current.contains(event.target) &&
        !event.target.closest('[data-inv-action-trigger="true"]')
      ) {
        setOpenMenuState(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpenMenuState(null);
    };

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [openMenuState]);

  const handleToggleActionMenu = (row, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setOpenMenuState((prev) => {
      if (prev && prev.row.id === row.id) return null;
      const estimatedHeight = row.kind === 'menu' ? 280 : 320;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight - 16 &&
        rect.top > estimatedHeight;
      return {
        row,
        top: openUpward ? Math.max(12, rect.top - estimatedHeight) : rect.bottom + 4,
        right: Math.max(12, window.innerWidth - rect.right),
      };
    });
  };

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);
  const isInventoryOnlyTab =
    activeTab === 'raw_material' || activeTab === 'packaging';
  const isMenuOnlyTab = activeTab === 'menu';

  return (
    <section
      aria-labelledby="catalog-table-heading"
      className="surface-card overflow-hidden rounded-2xl transition-colors"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <Package className="h-4 w-4" />
          </div>
          <h2
            id="catalog-table-heading"
            className="text-sm font-bold text-[var(--app-text-primary)]"
          >
            {copy.catalogTitle}
          </h2>
          <span className="rounded-full bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
            {totalEntries} {copy.totalDataSuffix}
          </span>
        </div>

        <span className="text-[11px] text-[var(--app-text-muted)]">
          {isId ? 'Klik item untuk detail' : 'Click item for details'}
        </span>
      </div>

      {/* Empty States */}
      {allItemsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <FilePlus2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Katalog Menu & Inventaris Masih Kosong' : 'Catalog & Inventory Is Empty'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Tambahkan menu produk, bahan baku dapur, atau kemasan toko untuk mulai menghitung HPP dan memantau stok.'
              : 'Add menu products, kitchen ingredients, or packaging supplies to calculate COGS and track stock.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddMenu}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)]"
          >
            <span>{copy.addBtn}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Tidak ada item yang sesuai filter' : 'No matching items found'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Ubah kata kunci pencarian, kategori, atau pilihan status untuk menampilkan item kembali.'
              : 'Adjust your search keyword, category, or status filter to view catalog items.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilterLabel}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] lg:min-w-0 border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                  <th scope="col" className="whitespace-nowrap py-3 pl-4 pr-2.5">
                    {isId ? 'Item' : 'Item'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-2.5 py-3">
                    {isId ? 'Kategori' : 'Category'}
                  </th>

                  {isInventoryOnlyTab ? (
                    <>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3">
                        {isId ? 'Stok Tersedia' : 'Available Stock'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3 text-right">
                        {isId ? 'Biaya' : 'Cost'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3 text-right">
                        {isId ? 'Nilai' : 'Value'}
                      </th>
                    </>
                  ) : (
                    <>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3">
                        {isId ? 'Stok Tersedia' : 'Available Stock'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3 text-right">
                        {isMenuOnlyTab
                          ? isId
                            ? 'Harga & HPP'
                            : 'Price & COGS'
                          : isId
                            ? 'Harga / Biaya'
                            : 'Price / Cost'}
                      </th>
                    </>
                  )}

                  <th scope="col" className="whitespace-nowrap px-2.5 py-3">
                    {isId ? 'Status' : 'Status'}
                  </th>
                  <th scope="col" className="whitespace-nowrap py-3 pl-2.5 pr-4 text-right">
                    {isId ? 'Aksi' : 'Actions'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--app-divider)]">
                {rows.map((row) => {
                  const isMenu = row.kind === 'menu';
                  return (
                    <tr
                      key={row.id}
                      className={`group transition-colors ${
                        !row.isActive
                          ? 'bg-[var(--app-surface-secondary)] opacity-75'
                          : 'hover:bg-[var(--app-primary-subtle)]'
                      }`}
                    >
                      {/* Item */}
                      <td className="max-w-[230px] py-3 pl-4 pr-2.5 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(row)}
                          title={row.name}
                          className="flex w-full items-center gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          {isMenu && row.imageUrl && !failedImageUrls.has(row.imageUrl) ? (
                            <span className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
                              <img
                                src={row.imageUrl}
                                alt={row.name}
                                loading="lazy"
                                decoding="async"
                                onError={() => markImageFailed(row.imageUrl)}
                                className="h-full w-full object-cover"
                              />
                            </span>
                          ) : (
                            <ItemInitialBadge
                              name={row.name}
                              tone={row.kind === 'menu' ? 'menu' : row.kind === 'packaging' ? 'packaging' : 'raw_material'}
                              size="sm"
                            />
                          )}
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-bold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)]">
                              {row.name}
                            </span>
                            {isMenu && (
                              <span className="block truncate text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                                {(row.soldCount ?? row.monthlySold ?? 0).toLocaleString('id-ID')}{' '}
                                {isId ? 'terjual' : 'sold'}
                              </span>
                            )}
                          </div>
                        </button>
                      </td>

                      {/* Category */}
                      <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                        <span className="inline-flex items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-1 text-[11px] font-semibold text-[var(--app-text-secondary)]">
                          {row.categoryLabel}
                        </span>
                      </td>

                      {/* Conditional Middle Columns */}
                      {isInventoryOnlyTab ? (
                        <>
                          <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                            <StockAvailabilityCell row={row} lang={lang} />
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            <span className="text-xs font-semibold text-[var(--app-text-primary)] tabular-nums">
                              {formatRupiah(row.costValue, true)}/{row.unit}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            <span className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                              {formatRupiah(row.assetValue, true)}
                            </span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                            <StockAvailabilityCell row={row} lang={lang} />
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            {isMenu ? (
                              <div>
                                <p className="text-xs font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                                  {formatRupiah(row.sellingPriceValue, true)}
                                </p>
                                <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                                  HPP {formatRupiah(row.costValue, true)} • Margin {row.marginPct}%
                                </p>
                              </div>
                            ) : (
                              <div>
                                <p className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                                  {formatRupiah(row.costValue, true)}/{row.unit}
                                </p>
                                <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                                  {isId ? 'Nilai' : 'Val'}: {formatRupiah(row.assetValue, true)}
                                </p>
                              </div>
                            )}
                          </td>
                        </>
                      )}

                      {/* Status */}
                      <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                        <StatusBadge row={row} lang={lang} />
                      </td>

                      {/* Actions */}
                      <td className="whitespace-nowrap py-3.5 pl-2 pr-4 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          {permissions?.canAdjustStock && (
                            <button
                              type="button"
                              onClick={() => onAdjustStock(row.raw, 'in')}
                              title={isId ? 'Ubah / Tambah Stok Cepat' : 'Quick Adjust Stock'}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2.5 text-[11px] font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              <span>{isId ? '± Stok' : '± Stock'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onViewDetail(row)}
                            aria-label={`${isId ? 'Lihat detail' : 'View details'}: ${row.name}`}
                            title={isId ? 'Lihat Detail' : 'View Details'}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>

                          {(permissions?.canEditCatalog ||
                            permissions?.canAdjustStock ||
                            permissions?.canArchive ||
                            permissions?.canCreate) && (
                            <button
                              type="button"
                              data-inv-action-trigger="true"
                              onClick={(e) => handleToggleActionMenu(row, e)}
                              aria-expanded={openMenuState?.row.id === row.id}
                              aria-haspopup="menu"
                              aria-label={`${isId ? 'Menu aksi' : 'Actions'}: ${row.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              <MoreVertical className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <ul className="divide-y divide-[var(--app-divider)] md:hidden">
            {rows.map((row) => {
              const isMenu = row.kind === 'menu';
              return (
                <li key={row.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onViewDetail(row)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      {isMenu && row.imageUrl && !failedImageUrls.has(row.imageUrl) ? (
                        <span className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
                          <img
                            src={row.imageUrl}
                            alt={row.name}
                            loading="lazy"
                            decoding="async"
                            onError={() => markImageFailed(row.imageUrl)}
                            className="h-full w-full object-cover"
                          />
                        </span>
                      ) : (
                        <ItemInitialBadge
                          name={row.name}
                          tone={row.kind === 'menu' ? 'menu' : row.kind === 'packaging' ? 'packaging' : 'raw_material'}
                          size="sm"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                          {row.name}
                        </p>
                        <p className="text-xs font-medium text-[var(--app-text-secondary)]">
                          {row.categoryLabel}
                          {isMenu && (
                            <span className="ml-1.5 tabular-nums">
                              • {(row.soldCount ?? row.monthlySold ?? 0).toLocaleString('id-ID')}{' '}
                              {isId ? 'terjual' : 'sold'}
                            </span>
                          )}
                        </p>
                      </div>
                    </button>

                    <div className="shrink-0 text-right">
                      {isMenu ? (
                        <>
                          <p className="text-sm font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                            {formatRupiah(row.sellingPriceValue, true)}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                            HPP {formatRupiah(row.costValue, true)}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                            {row.quantity} {row.unit}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                            Min {row.minStockValue ?? row.minStock ?? 0} {row.unit} •{' '}
                            {formatRupiah(row.costValue, true)}/{row.unit}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge row={row} lang={lang} />
                      <span className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                        {row.quantity ?? 0} {row.unit || 'pcs'}
                      </span>
                    </div>
                    {isMenu ? (
                      <span className="text-xs font-bold text-[var(--app-success-text)] tabular-nums">
                        Margin {row.marginPct}%
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-[var(--app-text-secondary)] tabular-nums">
                        {isId ? 'Nilai' : 'Value'}: {formatRupiah(row.assetValue, true)}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--app-divider)] pt-3">
                    <button
                      type="button"
                      onClick={() => onViewDetail(row)}
                      className="min-h-[44px] flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
                    >
                      {isId ? 'Detail' : 'Details'}
                    </button>

                    {permissions?.canAdjustStock && (
                      <button
                        type="button"
                        onClick={() => onAdjustStock(row.raw, 'in')}
                        className="min-h-[44px] flex-1 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-2 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]"
                      >
                        {isId ? '± Stok' : '± Stock'}
                      </button>
                    )}

                    {permissions?.canEditCatalog && (
                      <button
                        type="button"
                        onClick={() => onEditItem(row)}
                        className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
                      >
                        {isId ? 'Edit' : 'Edit'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Floating Action Dropdown Menu */}
          {openMenuState && (
            <div
              ref={menuPanelRef}
              role="menu"
              aria-label={isId ? 'Aksi Item Katalog' : 'Catalog Item Actions'}
              style={{
                position: 'fixed',
                top: `${openMenuState.top}px`,
                right: `${openMenuState.right}px`,
              }}
              className="z-50 w-56 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenuState.row;
                  setOpenMenuState(null);
                  onViewDetail(target);
                }}
                className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <Eye className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{isId ? 'Lihat Detail' : 'View Details'}</span>
              </button>

              {permissions?.canEditCatalog && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const target = openMenuState.row;
                    setOpenMenuState(null);
                    onEditItem(target);
                  }}
                  className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                >
                  <Pencil className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                  <span>{isId ? 'Edit Item' : 'Edit Item'}</span>
                </button>
              )}

              {openMenuState.row.kind === 'menu' ? (
                <>
                  {permissions?.canAdjustStock && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const target = openMenuState.row.raw;
                        setOpenMenuState(null);
                        onAdjustStock(target, 'in');
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)]"
                    >
                      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                      <span>{isId ? '± Kelola Stok Produk' : '± Adjust Product Stock'}</span>
                    </button>
                  )}

                  {permissions?.canEditCatalog && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const target = openMenuState.row.raw;
                        setOpenMenuState(null);
                        onManageRecipe(target);
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                    >
                      <ClipboardList className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                      <span>{isId ? 'Kelola Resep' : 'Manage Recipe'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onSimulateHpp(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                  >
                    <Calculator className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                    <span>{isId ? 'Hitung & Simulasi HPP' : 'Calculate COGS'}</span>
                  </button>

                  {permissions?.canCreate && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const target = openMenuState.row.raw;
                        setOpenMenuState(null);
                        onDuplicateProduct(target);
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                    >
                      <Copy className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                      <span>{isId ? 'Duplikasi Produk' : 'Duplicate Product'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row;
                      setOpenMenuState(null);
                      onViewMovements(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                  >
                    <History className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                    <span>{isId ? 'Riwayat Mutasi' : 'Movement History'}</span>
                  </button>
                </>
              ) : (
                <>
                  {permissions?.canAdjustStock && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          const target = openMenuState.row.raw;
                          setOpenMenuState(null);
                          onAdjustStock(target, 'in');
                        }}
                        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-success-text)] transition-colors hover:bg-[var(--app-success-bg)]"
                      >
                        <PackagePlus className="h-4 w-4" aria-hidden="true" />
                        <span>{isId ? 'Tambah Stok Masuk' : 'Add Stock In'}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          const target = openMenuState.row.raw;
                          setOpenMenuState(null);
                          onAdjustStock(target, 'out');
                        }}
                        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-warning-text)] transition-colors hover:bg-[var(--app-warning-bg)]"
                      >
                        <PackageMinus className="h-4 w-4" aria-hidden="true" />
                        <span>{isId ? 'Kurangi Stok Keluar' : 'Deduct Stock Out'}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          const target = openMenuState.row.raw;
                          setOpenMenuState(null);
                          onAdjustStock(target, 'opname');
                        }}
                        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                      >
                        <SlidersHorizontal className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                        <span>{isId ? 'Kelola Stok / Tambah' : 'Adjust / Restock'}</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onViewMovements(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                  >
                    <History className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                    <span>{isId ? 'Riwayat Mutasi' : 'Movement History'}</span>
                  </button>
                </>
              )}

              {permissions?.canArchive && (
                <div className="mt-1 border-t border-[var(--app-divider)] pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row;
                      setOpenMenuState(null);
                      onToggleStatus(target);
                    }}
                    className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                      openMenuState.row.isActive
                        ? 'text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)]'
                        : 'text-[var(--app-success-text)] hover:bg-[var(--app-success-bg)]'
                    }`}
                  >
                    <Archive className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {openMenuState.row.isActive
                        ? isId
                          ? 'Nonaktifkan Item'
                          : 'Archive / Deactivate'
                        : isId
                          ? 'Aktifkan Kembali'
                          : 'Reactivate Item'}
                    </span>
                  </button>

                  {openMenuState.row.kind === 'menu' && onDeleteProduct && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const target = openMenuState.row.raw;
                        setOpenMenuState(null);
                        onDeleteProduct(target);
                      }}
                      className="mt-0.5 flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--app-danger-text)] transition-colors hover:bg-[var(--app-danger-bg)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>{isId ? 'Hapus Permanen' : 'Delete Permanently'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--app-text-secondary)]">
              <p className="tabular-nums">
                {isId ? 'Menampilkan' : 'Showing'}{' '}
                <span className="font-bold text-[var(--app-text-primary)]">
                  {startIndex}-{endIndex}
                </span>{' '}
                {isId ? 'dari' : 'of'}{' '}
                <span className="font-bold text-[var(--app-text-primary)]">
                  {totalEntries}
                </span>{' '}
                {isId ? 'item inventaris' : 'inventory items'}
              </p>

              <div className="relative flex items-center gap-1.5">
                <label htmlFor="inventory-page-size" className="sr-only">
                  {isId ? 'Baris per halaman' : 'Rows per page'}
                </label>
                <select
                  id="inventory-page-size"
                  value={pageSize}
                  onChange={(e) => onChangePageSize(Number(e.target.value))}
                  className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                >
                  {[7, 9, 10, 12, 24, 48].map((size) => (
                    <option key={size} value={size}>
                      {size} / {isId ? 'hal' : 'pg'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <nav
              aria-label={isId ? 'Navigasi halaman inventaris' : 'Inventory pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(page - 1)}
                disabled={page <= 1}
                aria-label={isId ? 'Halaman sebelumnya' : 'Previous page'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-elevated)] hover:text-[var(--app-text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      aria-hidden="true"
                      className="flex h-10 w-7 items-center justify-center text-xs font-bold text-[var(--app-text-muted)]"
                    >
                      ...
                    </span>
                  );
                }
                const active = item === page;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onChangePage(item)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl px-2 text-xs font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                      active
                        ? 'bg-[var(--app-primary)] text-white shadow-xs hover:bg-[var(--app-primary-hover)]'
                        : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onChangePage(page + 1)}
                disabled={page >= totalPages}
                aria-label={isId ? 'Halaman berikutnya' : 'Next page'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-elevated)] hover:text-[var(--app-text-primary)] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
