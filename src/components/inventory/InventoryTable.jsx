import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Eye,
  FilePlus2,
  MoreVertical,
  Package,
  Pencil,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { ItemInitialBadge } from '../dashboard/CulinaryIcons';

function formatStockQty(value, isId = true) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    maximumFractionDigits: 4,
  }).format(Number(num.toFixed(4)));
}

function formatDecimalPercent(value, isId = true) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(num);
}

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
  const isInactive = !row.isActive;
  const status = row.stockStatus || (qty <= 0 ? 'empty' : qty <= min ? 'low' : 'safe');

  const pillClass = isInactive
    ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
    : status === 'empty'
      ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
      : status === 'low'
        ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
        : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]';

  const pillLabel = isInactive
    ? isId
      ? 'Nonaktif'
      : 'Inactive'
    : status === 'empty'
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
          {formatStockQty(qty, isId)} {unit}
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-bold ${pillClass}`}
        >
          {pillLabel}
        </span>
      </div>
      <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
        Min {formatStockQty(min, isId)}
      </p>
    </div>
  );
}

export default function InventoryTable({
  rows,
  allItemsCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onChangePageSize,
  permissions,
  onViewDetail,
  onEditItem,
  onToggleStatus,
  onDeleteItem,
  onAdjustStock,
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
      const estimatedHeight = 210;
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

  return (
    <section
      aria-labelledby="catalog-table-heading"
      className="surface-card overflow-hidden rounded-2xl transition-colors"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] px-4 py-3 sm:px-5">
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
      </div>

      {/* Empty States */}
      {allItemsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <FilePlus2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {isId ? 'Daftar Menu & Stok Masih Kosong' : 'Catalog Is Empty'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {isId
              ? 'Tambahkan produk, bahan baku, atau kemasan toko untuk mulai memantau stok dan harga modal.'
              : 'Add products, ingredients, or packaging supplies to track stock and cost.'}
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
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilterLabel}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet 5-Column Compact Table (No horizontal scrollbar) */}
          <div className="hidden md:block">
            <table className="w-full table-auto border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                  <th scope="col" className="py-2.5 pl-4 pr-2">
                    {isId ? 'Item' : 'Item'}
                  </th>
                  <th scope="col" className="px-2 py-2.5">
                    {isId ? 'Kategori' : 'Category'}
                  </th>
                  <th scope="col" className="px-2 py-2.5">
                    {isId ? 'Stok' : 'Stock'}
                  </th>
                  <th scope="col" className="px-2 py-2.5 text-right">
                    {isId ? 'Harga Jual & Beli' : 'Sell & Buy Price'}
                  </th>
                  <th scope="col" className="py-2.5 pl-2 pr-3 text-right">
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
                      {/* 1. ITEM */}
                      <td className="max-w-[180px] py-3 pl-4 pr-2 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(row)}
                          title={row.name}
                          className="flex w-full items-center gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          {isMenu && row.imageUrl && !failedImageUrls.has(row.imageUrl) ? (
                            <span className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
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
                              tone={
                                row.kind === 'menu'
                                  ? 'menu'
                                  : row.kind === 'packaging'
                                    ? 'packaging'
                                    : 'raw_material'
                              }
                              size="sm"
                            />
                          )}
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-bold text-[var(--app-text-primary)] transition-colors group-hover:text-[var(--app-primary-accent)]">
                              {row.name}
                            </span>
                            <span className="block truncate text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                              {isMenu
                                ? `${(row.soldCount ?? row.monthlySold ?? 0).toLocaleString('id-ID')} ${isId ? 'terjual' : 'sold'}`
                                : row.categoryLabel}
                            </span>
                          </div>
                        </button>
                      </td>

                      {/* 2. KATEGORI */}
                      <td className="max-w-[130px] px-2 py-3 align-middle">
                        <span
                          title={row.categoryLabel}
                          className="inline-block max-w-full truncate rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-text-secondary)]"
                        >
                          {row.categoryLabel}
                        </span>
                      </td>

                      {/* 3. STOK */}
                      <td className="whitespace-nowrap px-2 py-3 align-middle">
                        <StockAvailabilityCell row={row} lang={lang} />
                      </td>

                      {/* 4. HARGA & MODAL */}
                      <td className="whitespace-nowrap px-2 py-3 text-right align-middle">
                        {isMenu ? (
                          <div>
                            <p className="text-xs font-extrabold text-[var(--app-primary-accent)] tabular-nums">
                              {formatRupiah(row.sellingPriceValue, true)}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                              {`${isId ? 'Beli' : 'Buy'} ${formatRupiah(row.costValue, true)} • ${formatDecimalPercent(row.marginPct, isId)}%`}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                              {formatRupiah(row.costValue, true)}/{row.unit}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                              {isId ? 'Nilai' : 'Val'} {formatRupiah(row.assetValue, true)}
                            </p>
                          </div>
                        )}
                      </td>

                      {/* 5. AKSI */}
                      <td className="whitespace-nowrap py-3 pl-1.5 pr-3 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          {permissions?.canAdjustStock && (
                            <button
                              type="button"
                              onClick={() => onAdjustStock(row.raw, 'in')}
                              title={isId ? 'Atur Stok' : 'Adjust Stock'}
                              className="inline-flex h-8 items-center rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2.5 text-[11px] font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                            >
                              <span>{isId ? 'Stok' : 'Stock'}</span>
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
                            permissions?.canDelete ||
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
                          tone={
                            row.kind === 'menu'
                              ? 'menu'
                              : row.kind === 'packaging'
                                ? 'packaging'
                                : 'raw_material'
                          }
                          size="sm"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                          {row.name}
                        </p>
                        <p className="truncate text-xs font-medium text-[var(--app-text-secondary)]">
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
                            {`${isId ? 'Beli' : 'Buy'} ${formatRupiah(row.costValue, true)} • ${formatDecimalPercent(row.marginPct, isId)}%`}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                            {formatRupiah(row.costValue, true)}/{row.unit}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                            {isId ? 'Nilai' : 'Val'} {formatRupiah(row.assetValue, true)}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <StockAvailabilityCell row={row} lang={lang} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--app-divider)] pt-3">
                    <button
                      type="button"
                      onClick={() => onViewDetail(row)}
                      className="min-h-[42px] flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
                    >
                      {isId ? 'Detail' : 'Details'}
                    </button>

                    {permissions?.canAdjustStock && (
                      <button
                        type="button"
                        onClick={() => onAdjustStock(row.raw, 'in')}
                        className="min-h-[42px] flex-1 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-2 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]"
                      >
                        {isId ? 'Stok' : 'Stock'}
                      </button>
                    )}

                    {permissions?.canEditCatalog && (
                      <button
                        type="button"
                        onClick={() => onEditItem(row)}
                        className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
                      >
                        Edit
                      </button>
                    )}

                    {permissions?.canDelete && (
                      <button
                        type="button"
                        onClick={() => onDeleteItem(row)}
                        className="min-h-[42px] rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-bold text-[var(--app-danger-text)] hover:opacity-90"
                      >
                        {isId ? 'Hapus' : 'Delete'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Compact 4-Item Floating Action Menu */}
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
              className="z-50 w-44 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenuState.row;
                  setOpenMenuState(null);
                  onViewDetail(target);
                }}
                className="flex min-h-[34px] w-full items-center gap-2 rounded-xl px-2.5 py-1 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <Eye className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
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
                  className="flex min-h-[34px] w-full items-center gap-2 rounded-xl px-2.5 py-1 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                >
                  <Pencil className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                  <span>Edit</span>
                </button>
              )}

              {permissions?.canAdjustStock && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const target = openMenuState.row.raw;
                    setOpenMenuState(null);
                    onAdjustStock(target, 'in');
                  }}
                  className="flex min-h-[34px] w-full items-center gap-2 rounded-xl px-2.5 py-1 text-left text-xs font-semibold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Atur Stok' : 'Adjust Stock'}</span>
                </button>
              )}

              {permissions?.canArchive && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const target = openMenuState.row;
                    setOpenMenuState(null);
                    onToggleStatus(target);
                  }}
                  className="flex min-h-[34px] w-full items-center gap-2 rounded-xl px-2.5 py-1 text-left text-xs font-semibold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {openMenuState.row.isActive
                      ? isId
                        ? 'Nonaktifkan'
                        : 'Deactivate'
                      : isId
                        ? 'Aktifkan'
                        : 'Activate'}
                  </span>
                </button>
              )}

              {permissions?.canDelete && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const target = openMenuState.row;
                    setOpenMenuState(null);
                    onDeleteItem(target);
                  }}
                  className="flex min-h-[34px] w-full items-center gap-2 rounded-xl px-2.5 py-1 text-left text-xs font-semibold text-[var(--app-danger-text)] transition-colors hover:bg-[var(--app-danger-bg)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Hapus Permanen' : 'Delete Permanently'}</span>
                </button>
              )}
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--app-text-secondary)]">
              <p className="tabular-nums">
                <span className="font-bold text-[var(--app-text-primary)]">
                  {startIndex}–{endIndex}
                </span>{' '}
                {isId ? 'dari' : 'of'}{' '}
                <span className="font-bold text-[var(--app-text-primary)]">
                  {totalEntries}
                </span>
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
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-elevated)] hover:text-[var(--app-text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      aria-hidden="true"
                      className="flex h-9 w-7 items-center justify-center text-xs font-bold text-[var(--app-text-muted)]"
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
                    className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2 text-xs font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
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
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-elevated)] hover:text-[var(--app-text-primary)] disabled:opacity-40"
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
