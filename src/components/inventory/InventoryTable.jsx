import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FilePlus2,
  History,
  MoreVertical,
  PackageMinus,
  PackagePlus,
  Pencil,
  RefreshCw,
  RotateCcw,
  SearchX,
  ShoppingCart,
  SlidersHorizontal,
  UtensilsCrossed,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';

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

function StatusBadge({ row, lang }) {
  const isId = lang === 'ID';
  if (!row.isActive) {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        {isId ? 'Tidak Aktif' : 'Inactive'}
      </span>
    );
  }

  if (row.kind === 'menu') {
    if (row.salesType === 'preorder') {
      return (
        <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300">
          Pre-order
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
        {isId ? 'Aktif • Siap Saji' : 'Active • Ready'}
      </span>
    );
  }

  if (row.stockStatus === 'empty') {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300">
        {isId ? 'Stok Habis' : 'Out of Stock'}
      </span>
    );
  }
  if (row.stockStatus === 'low') {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
        {isId ? 'Stok Menipis' : 'Low Stock'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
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
  lastSyncedTimeWib,
  permissions,
  onViewDetail,
  onEditItem,
  onDuplicateProduct,
  onToggleStatus,
  onManageRecipe,
  onSimulateHpp,
  onAdjustStock,
  onViewMovements,
  onCreatePoForItem,
  onClearFilters,
  onOpenAddMenu,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [openMenuState, setOpenMenuState] = useState(null);
  const menuPanelRef = useRef(null);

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
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <UtensilsCrossed className="h-4 w-4" />
          </div>
          <h2
            id="catalog-table-heading"
            className="text-base font-extrabold text-slate-900 dark:text-white"
          >
            {copy.catalogTitle}
          </h2>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {totalEntries} {copy.totalDataSuffix}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
            {copy.demoDataBadge}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
            <RefreshCw className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              {copy.lastUpdatedPrefix}{' '}
              {isId ? `Hari ini, ${lastSyncedTimeWib}` : `Today, ${lastSyncedTimeWib}`}
            </span>
          </span>
        </div>
      </div>

      {/* Empty States */}
      {allItemsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <FilePlus2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? 'Katalog Menu & Inventaris Masih Kosong' : 'Catalog & Inventory Is Empty'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Tambahkan menu produk, bahan baku dapur, atau kemasan gerai untuk mulai menghitung HPP dan memantau stok.'
              : 'Add menu products, kitchen ingredients, or packaging supplies to calculate COGS and track stock.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddMenu}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E]"
          >
            <span>{copy.addBtn}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? 'Tidak ada item yang sesuai filter' : 'No matching items found'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Ubah kata kunci pencarian, kategori, atau pilihan status untuk menampilkan item kembali.'
              : 'Adjust your search keyword, category, or status filter to view catalog items.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-4 pr-2.5">
                    {isId ? 'ITEM & SKU' : 'ITEM & SKU'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-2.5 py-3.5">
                    {isId ? 'KATEGORI' : 'CATEGORY'}
                  </th>

                  {isInventoryOnlyTab ? (
                    <>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5">
                        {isId ? 'STOK & SATUAN' : 'STOCK & UNIT'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5 text-right">
                        {isId ? 'BIAYA / SATUAN' : 'UNIT COST'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5 text-right">
                        {isId ? 'NILAI STOK' : 'STOCK VALUE'}
                      </th>
                    </>
                  ) : isMenuOnlyTab ? (
                    <>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5 text-right">
                        {isId ? 'HPP PER PORSI' : 'COGS / PORTION'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5 text-right">
                        {isId ? 'HARGA JUAL' : 'SELLING PRICE'}
                      </th>
                    </>
                  ) : (
                    <>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5 text-right">
                        {isId ? 'HPP / BIAYA' : 'COGS / COST'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5 text-right">
                        {isId ? 'HARGA JUAL' : 'SELLING PRICE'}
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2.5 py-3.5">
                        {isId ? 'STOK' : 'STOCK'}
                      </th>
                    </>
                  )}

                  <th scope="col" className="whitespace-nowrap px-2.5 py-3.5">
                    {isInventoryOnlyTab
                      ? isId
                        ? 'STATUS STOK'
                        : 'STOCK STATUS'
                      : 'STATUS'}
                  </th>
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-2.5 pr-4 text-right">
                    {isId ? 'AKSI' : 'ACTIONS'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {rows.map((row) => {
                  const isMenu = row.kind === 'menu';
                  return (
                    <tr
                      key={row.id}
                      className={`group transition-colors ${
                        !row.isActive
                          ? 'bg-slate-50/70 opacity-75 dark:bg-slate-900/30'
                          : 'hover:bg-orange-50/35 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Item & SKU */}
                      <td className="max-w-[210px] py-3.5 pl-4 pr-2.5 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(row)}
                          className="flex w-full items-center gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                        >
                          <ProductThumbnail iconKey={row.iconKey} product={isMenu ? row.raw : null} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-900 transition-colors group-hover:text-[#C24615] dark:text-white dark:group-hover:text-orange-300">
                              {row.name}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                              #{row.sku}
                            </p>
                          </div>
                        </button>
                      </td>

                      {/* Category */}
                      <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                        <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                          {row.categoryLabel}
                        </span>
                      </td>

                      {/* Conditional Middle Columns */}
                      {isInventoryOnlyTab ? (
                        <>
                          <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                            <p className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                              {row.quantity} {row.unit}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                              Min {row.minStock} {row.unit}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            <span className="text-xs font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                              {formatRupiah(row.costValue, true)}/{row.unit}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            <span className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                              {formatRupiah(row.assetValue, true)}
                            </span>
                          </td>
                        </>
                      ) : isMenuOnlyTab ? (
                        <>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            <span className="text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                              {formatRupiah(row.costValue, true)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            <p className="text-xs font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                              {formatRupiah(row.sellingPriceValue, true)}
                            </p>
                            <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                              Margin {row.marginPct}%
                            </p>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            <span className="text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                              {isMenu
                                ? formatRupiah(row.costValue, true)
                                : `${formatRupiah(row.costValue, true)}/${row.unit}`}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 text-right align-middle">
                            {isMenu ? (
                              <span className="text-xs font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                                {formatRupiah(row.sellingPriceValue, true)}
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                                -
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3.5 align-middle">
                            {isMenu ? (
                              <span className="text-[11px] font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                                {isId ? `Margin ${row.marginPct}%` : `${row.marginPct}% Margin`}
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-slate-800 tabular-nums dark:text-slate-100">
                                {row.quantity} {row.unit}
                              </span>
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
                        <div className="inline-flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => onViewDetail(row)}
                            aria-label={`${isId ? 'Lihat detail' : 'View details'}: ${row.name}`}
                            title={isId ? 'Lihat Detail' : 'View Details'}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-orange-300"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            data-inv-action-trigger="true"
                            onClick={(e) => handleToggleActionMenu(row, e)}
                            aria-expanded={openMenuState?.row.id === row.id}
                            aria-haspopup="menu"
                            aria-label={`${isId ? 'Menu aksi' : 'Actions'}: ${row.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <MoreVertical className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
            {rows.map((row) => {
              const isMenu = row.kind === 'menu';
              return (
                <li key={row.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onViewDetail(row)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                    >
                      <ProductThumbnail iconKey={row.iconKey} product={isMenu ? row.raw : null} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {row.name}
                        </p>
                        <p className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          #{row.sku} • {row.categoryLabel}
                        </p>
                      </div>
                    </button>

                    <div className="shrink-0 text-right">
                      {isMenu ? (
                        <>
                          <p className="text-sm font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                            {formatRupiah(row.sellingPriceValue, true)}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                            HPP {formatRupiah(row.costValue, true)}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                            {row.quantity} {row.unit}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                            {formatRupiah(row.costValue, true)}/{row.unit}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge row={row} lang={lang} />
                    {isMenu ? (
                      <span className="text-xs font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                        Margin {row.marginPct}%
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                        {isId ? 'Nilai' : 'Value'}: {formatRupiah(row.assetValue, true)}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onViewDetail(row)}
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {isId ? 'Detail' : 'Details'}
                    </button>

                    {isMenu ? (
                      <button
                        type="button"
                        onClick={() => onManageRecipe(row.raw)}
                        className="min-h-[44px] flex-1 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-[#C24615] hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-950/40 dark:text-orange-300"
                      >
                        {isId ? 'Resep & HPP' : 'Recipe & COGS'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAdjustStock(row.raw, 'in')}
                        className="min-h-[44px] flex-1 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-[#C24615] hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-950/40 dark:text-orange-300"
                      >
                        {isId ? 'Kelola Stok' : 'Manage Stock'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditItem(row)}
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {isId ? 'Edit' : 'Edit'}
                    </button>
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
              className="z-50 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenuState.row;
                  setOpenMenuState(null);
                  onViewDetail(target);
                }}
                className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye className="h-4 w-4 text-slate-400" aria-hidden="true" />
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
                  className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Pencil className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <span>{isId ? 'Edit Item' : 'Edit Item'}</span>
                </button>
              )}

              {openMenuState.row.kind === 'menu' ? (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onManageRecipe(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <UtensilsCrossed className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{isId ? 'Kelola Resep' : 'Manage Recipe'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onSimulateHpp(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Calculator className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{isId ? 'Hitung & Simulasi HPP' : 'Calculate COGS'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onDuplicateProduct(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{isId ? 'Duplikasi Produk' : 'Duplicate Product'}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onAdjustStock(target, 'in');
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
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
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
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
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{isId ? 'Kelola Stok / Opname' : 'Stock Opname'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onCreatePoForItem(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <ShoppingCart className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{isId ? 'Buat PO Supplier' : 'Create Supplier PO'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.row.raw;
                      setOpenMenuState(null);
                      onViewMovements(target);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{isId ? 'Riwayat Mutasi' : 'Movement History'}</span>
                  </button>
                </>
              )}

              <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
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
                      ? 'text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50'
                      : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50'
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
              </div>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <p className="tabular-nums">
                {isId ? 'Menampilkan' : 'Showing'}{' '}
                <span className="font-bold text-slate-900 dark:text-white">
                  {startIndex}-{endIndex}
                </span>{' '}
                {isId ? 'dari' : 'of'}{' '}
                <span className="font-bold text-slate-900 dark:text-white">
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
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      aria-hidden="true"
                      className="flex h-10 w-7 items-center justify-center text-xs font-bold text-slate-400"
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
                    className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl px-2 text-xs font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                      active
                        ? 'bg-[#E65F2B] text-white shadow-xs dark:bg-[#D9531E]'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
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
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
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
