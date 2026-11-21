import React from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  SearchX,
  Trash2,
} from 'lucide-react';
import { SUPPLIER_CATEGORIES } from '../../constants/supplierData';
import { formatRupiah } from '../../utils/currency';

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 1) return [1];
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push('ellipsis-start');
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (currentPage < totalPages - 2) pages.push('ellipsis-end');
  pages.push(totalPages);
  return pages;
}

function SortableHeader({
  label,
  ascKey,
  descKey,
  sortBy,
  onToggleSort,
  alignRight = false,
}) {
  const isAsc = sortBy === ascKey;
  const isDesc = sortBy === descKey;
  const ariaSort = isAsc ? 'ascending' : isDesc ? 'descending' : 'none';

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={`whitespace-nowrap px-3 py-3.5 ${alignRight ? 'text-right' : ''}`}
    >
      <button
        type="button"
        onClick={() => onToggleSort(ascKey, descKey)}
        className={`inline-flex items-center gap-1 rounded px-1 py-0.5 text-[11px] font-bold uppercase tracking-wider transition-colors hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:hover:text-orange-300 ${
          isAsc || isDesc
            ? 'text-[#C24615] dark:text-orange-400'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        <span>{label}</span>
        {isAsc ? (
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        ) : isDesc ? (
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}

export default function SupplierTable({
  rows,
  allSuppliersCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onChangePageSize,
  sortBy,
  onChangeSortBy,
  onViewDetail,
  onEditSupplier,
  onRequestToggleStatus,
  onRequestDeleteSupplier,
  onClearFilters,
  onOpenAddSupplier,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const categoryMap = Object.fromEntries(
    SUPPLIER_CATEGORIES.map((c) => [c.id, c]),
  );

  const handleHeaderSort = (ascKey, descKey) => {
    if (sortBy === ascKey) onChangeSortBy(descKey);
    else onChangeSortBy(ascKey);
  };

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <section
      aria-labelledby="supplier-table-heading"
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Building2 className="h-4 w-4" />
          </div>
          <h2
            id="supplier-table-heading"
            className="text-base font-extrabold text-slate-900 dark:text-white"
          >
            {copy.tableTitle}
          </h2>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {totalEntries} {copy.totalDataSuffix}
          </span>
        </div>

        <span className="inline-flex w-fit items-center rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
          {copy.demoDataBadge}
        </span>
      </div>

      {/* Empty States */}
      {allSuppliersCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {copy.emptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {copy.emptySub}
          </p>
          <button
            type="button"
            onClick={onOpenAddSupplier}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-[#C24615]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.addSupplierBtn}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {copy.filteredEmptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {copy.filteredEmptySub}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilterLabel}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet 10-Column Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                  <SortableHeader
                    label={isId ? 'Kode Supplier' : 'Code'}
                    ascKey="code_asc"
                    descKey="code_desc"
                    sortBy={sortBy}
                    onToggleSort={handleHeaderSort}
                  />
                  <SortableHeader
                    label={isId ? 'Nama Supplier' : 'Supplier Name'}
                    ascKey="name_asc"
                    descKey="name_desc"
                    sortBy={sortBy}
                    onToggleSort={handleHeaderSort}
                  />
                  <SortableHeader
                    label={isId ? 'Kategori' : 'Category'}
                    ascKey="cat_asc"
                    descKey="cat_desc"
                    sortBy={sortBy}
                    onToggleSort={handleHeaderSort}
                  />
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'Kontak Person' : 'Contact Person'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'Nomor Telepon' : 'Phone'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    Email
                  </th>
                  <SortableHeader
                    label={isId ? 'Kota/Alamat' : 'City / Address'}
                    ascKey="city_asc"
                    descKey="city_desc"
                    sortBy={sortBy}
                    onToggleSort={handleHeaderSort}
                  />
                  <SortableHeader
                    label={isId ? 'Total PO' : 'Total PO'}
                    ascKey="po_asc"
                    descKey="po_desc"
                    sortBy={sortBy}
                    onToggleSort={handleHeaderSort}
                    alignRight
                  />
                  <SortableHeader
                    label="Status"
                    ascKey="status_asc"
                    descKey="status_desc"
                    sortBy={sortBy}
                    onToggleSort={handleHeaderSort}
                  />
                  <th
                    scope="col"
                    className="whitespace-nowrap py-3.5 pl-3 pr-4 text-right"
                  >
                    {isId ? 'Aksi' : 'Actions'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {rows.map((sup) => {
                  const catMeta =
                    categoryMap[sup.category] || SUPPLIER_CATEGORIES[0];
                  const isActive = sup.status === 'active';
                  const metrics = sup.metrics || {};
                  const locationText =
                    [sup.city, sup.province].filter(Boolean).join(', ') ||
                    sup.address ||
                    '-';

                  return (
                    <tr
                      key={sup.id}
                      className={`group transition-colors ${
                        !isActive
                          ? 'bg-slate-50/70 opacity-85 dark:bg-slate-900/30'
                          : 'hover:bg-orange-50/35 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Kode Supplier */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-extrabold text-slate-800 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                          {sup.code}
                        </span>
                      </td>

                      {/* Nama Supplier */}
                      <td className="max-w-[220px] px-3 py-3.5 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(sup)}
                          className="text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                        >
                          <p className="truncate text-xs font-extrabold text-slate-900 transition-colors group-hover:text-[#C24615] dark:text-white dark:group-hover:text-orange-300">
                            {sup.name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {formatRupiah(metrics.totalPurchaseValue || 0, true)}
                          </p>
                        </button>
                      </td>

                      {/* Kategori */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catMeta.badgeClass}`}
                        >
                          {isId ? catMeta.labelId : catMeta.labelEn}
                        </span>
                      </td>

                      {/* Kontak Person */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {sup.contactPerson || '-'}
                      </td>

                      {/* Nomor Telepon */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle text-xs font-medium text-slate-700 tabular-nums dark:text-slate-300">
                        {sup.phone || '-'}
                      </td>

                      {/* Email */}
                      <td className="max-w-[175px] truncate px-3 py-3.5 align-middle text-xs text-slate-600 dark:text-slate-300">
                        {sup.email || '-'}
                      </td>

                      {/* Kota/Alamat */}
                      <td
                        className="max-w-[180px] px-3 py-3.5 align-middle"
                        title={sup.address || locationText}
                      >
                        <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {locationText}
                        </p>
                        {sup.address && sup.city && (
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {sup.address}
                          </p>
                        )}
                      </td>

                      {/* Total PO */}
                      <td className="whitespace-nowrap px-3 py-3.5 text-right align-middle">
                        <span className="text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                          {metrics.totalPo || 0} PO
                        </span>
                      </td>

                      {/* Status */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {isActive ? copy.statusActive : copy.statusInactive}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="whitespace-nowrap py-3.5 pl-3 pr-4 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onViewDetail(sup)}
                            title={isId ? 'Lihat Detail & Riwayat' : 'View Details'}
                            aria-label={`${isId ? 'Detail supplier' : 'Supplier detail'}: ${sup.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-orange-300"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditSupplier(sup)}
                            title={isId ? 'Edit Supplier' : 'Edit Supplier'}
                            aria-label={`${isId ? 'Edit supplier' : 'Edit supplier'}: ${sup.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onRequestToggleStatus(sup)}
                            title={
                              isActive
                                ? isId
                                  ? 'Nonaktifkan / Arsipkan Supplier'
                                  : 'Deactivate / Archive'
                                : isId
                                  ? 'Aktifkan Kembali Supplier'
                                  : 'Reactivate Supplier'
                            }
                            aria-label={`${
                              isActive
                                ? isId
                                  ? 'Nonaktifkan supplier'
                                  : 'Deactivate supplier'
                                : isId
                                  ? 'Aktifkan supplier'
                                  : 'Activate supplier'
                            }: ${sup.name}`}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                              isActive
                                ? 'text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50'
                                : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50'
                            }`}
                          >
                            {isActive ? (
                              <Archive className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>

                          {metrics.canHardDelete && (
                            <button
                              type="button"
                              onClick={() => onRequestDeleteSupplier(sup)}
                              title={isId ? 'Hapus Permanen (Belum Ada PO)' : 'Delete Unused Supplier'}
                              aria-label={`${isId ? 'Hapus supplier' : 'Delete supplier'}: ${sup.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-rose-400 dark:hover:bg-rose-950/50"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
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
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
            {rows.map((sup) => {
              const catMeta =
                categoryMap[sup.category] || SUPPLIER_CATEGORIES[0];
              const isActive = sup.status === 'active';
              const metrics = sup.metrics || {};

              return (
                <li key={sup.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewDetail(sup)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-extrabold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
                          {sup.code}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.badgeClass}`}
                        >
                          {isId ? catMeta.labelId : catMeta.labelEn}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-extrabold text-slate-900 dark:text-white">
                        {sup.name}
                      </p>
                    </button>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {isActive ? copy.statusActive : copy.statusInactive}
                    </span>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <p className="truncate">
                      {sup.contactPerson || '-'} • {sup.phone || '-'}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {[sup.city, sup.province].filter(Boolean).join(', ') ||
                        sup.address ||
                        '-'}
                    </p>
                    <p className="font-bold text-slate-800 tabular-nums dark:text-slate-100">
                      {metrics.totalPo || 0} PO •{' '}
                      {formatRupiah(metrics.totalPurchaseValue || 0, true)}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onViewDetail(sup)}
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {isId ? 'Detail' : 'Detail'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditSupplier(sup)}
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {isId ? 'Edit' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestToggleStatus(sup)}
                      className="min-h-[44px] flex-1 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                    >
                      {isActive
                        ? isId
                          ? 'Nonaktifkan'
                          : 'Archive'
                        : isId
                          ? 'Aktifkan'
                          : 'Activate'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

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
                {isId ? 'supplier' : 'suppliers'}
              </p>

              <div className="flex items-center gap-1.5">
                <label htmlFor="supplier-page-size" className="sr-only">
                  {isId ? 'Baris per halaman' : 'Rows per page'}
                </label>
                <select
                  id="supplier-page-size"
                  value={pageSize}
                  onChange={(e) => onChangePageSize(Number(e.target.value))}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {[5, 8, 10, 20].map((size) => (
                    <option key={size} value={size}>
                      {size} / {isId ? 'hal' : 'pg'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <nav
              aria-label={isId ? 'Navigasi halaman supplier' : 'Supplier pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(page - 1)}
                disabled={page <= 1}
                aria-label={isId ? 'Halaman sebelumnya' : 'Previous page'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      className="px-1.5 text-xs font-bold text-slate-400"
                    >
                      ...
                    </span>
                  );
                }
                const isCurrent = item === page;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onChangePage(item)}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl px-2 text-xs font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                      isCurrent
                        ? 'bg-[#C24615] text-white shadow-xs'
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
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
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
