import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Eye,
  FilePlus2,
  Landmark,
  MoreVertical,
  Pencil,
  Printer,
  QrCode,
  RefreshCw,
  SearchX,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { resolvePaymentMethodInfo } from '../../utils/transactionFilters';
import {
  formatWibDateOnly,
  formatWibTimeOnly,
} from '../../utils/transactionValidation';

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

function PaymentIcon({ filterKey }) {
  if (filterKey === 'qris') {
    return (
      <QrCode
        className="h-3.5 w-3.5 shrink-0 text-[#C24615] dark:text-orange-400"
        aria-hidden="true"
      />
    );
  }
  if (filterKey === 'transfer') {
    return (
      <Landmark
        className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-300"
        aria-hidden="true"
      />
    );
  }
  return (
    <Banknote
      className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400"
      aria-hidden="true"
    />
  );
}

export default function TransactionTable({
  transactions,
  allTransactionsCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onChangePageSize,
  categoriesMap,
  permissions,
  lastSyncedTimeWib,
  onViewDetail,
  onPrintReceipt,
  onEditTransaction,
  onVoidTransaction,
  onClearFilters,
  onNavigateCreate,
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
        !event.target.closest('[data-trx-action-trigger="true"]')
      ) {
        setOpenMenuState(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenMenuState(null);
      }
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

  const handleToggleActionMenu = (trx, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setOpenMenuState((prev) => {
      if (prev && prev.trx.id === trx.id) return null;
      const estimatedHeight = 190;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight - 16 &&
        rect.top > estimatedHeight;
      return {
        trx,
        top: openUpward ? rect.top - estimatedHeight - 4 : rect.bottom + 4,
        right: Math.max(12, window.innerWidth - rect.right),
      };
    });
  };

  const resolveCategoryLabel = (trx) => {
    const catObj = categoriesMap[trx.category];
    if (catObj) {
      return isId ? catObj.labelId : catObj.labelEn;
    }
    return isId
      ? trx.categoryBadgeId || trx.category
      : trx.categoryBadgeEn || trx.category;
  };

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <section
      aria-labelledby="ledger-table-heading"
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2
            id="ledger-table-heading"
            className="text-base font-extrabold text-slate-900 dark:text-white"
          >
            {copy.tableTitle}
          </h2>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {totalEntries} {copy.entriesSuffix}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300">
            {copy.demoLedgerBadge}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
            <RefreshCw className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              {copy.syncLabelPrefix}{' '}
              {isId ? `Hari ini, ${lastSyncedTimeWib}` : `Today, ${lastSyncedTimeWib}`}
            </span>
          </span>
        </div>
      </div>

      {/* Empty States */}
      {allTransactionsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <FilePlus2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {copy.emptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {copy.emptySubtitle}
          </p>
          <button
            type="button"
            onClick={onNavigateCreate}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E]"
          >
            <span>{copy.addTransactionBtn}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {copy.noSearchTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {copy.noSearchSubtitle}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span>{copy.clearFilterBtn}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                  <th scope="col" className="py-3.5 pl-5 pr-3">
                    {copy.colDateTime}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {copy.colDescReceipt}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {copy.colCategory}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {copy.colType}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {copy.colMethod}
                  </th>
                  <th scope="col" className="px-3 py-3.5 text-right">
                    {copy.colAmount}
                  </th>
                  <th scope="col" className="px-3 py-3.5">
                    {copy.colCashier}
                  </th>
                  <th scope="col" className="py-3.5 pl-3 pr-5 text-right">
                    {copy.colAction}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {transactions.map((trx) => {
                  const isExpense = trx.type === 'expense';
                  const isCancelled = trx.status === 'cancelled';
                  const datePart = formatWibDateOnly(
                    trx.transactionDate || trx.createdAt,
                    lang,
                  );
                  const timePart = formatWibTimeOnly(
                    trx.transactionDate || trx.createdAt,
                  );
                  const paymentInfo = resolvePaymentMethodInfo(trx);
                  const categoryLabel = resolveCategoryLabel(trx);
                  const cashierDisplay =
                    trx.cashierName ||
                    (isId ? 'Kasir Tidak Tercatat' : 'Unrecorded Cashier');

                  return (
                    <tr
                      key={trx.id}
                      className={`group transition-colors ${
                        isCancelled
                          ? 'bg-slate-50/60 dark:bg-slate-900/30'
                          : 'hover:bg-orange-50/30 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* 1. Date & Time */}
                      <td className="whitespace-nowrap py-3.5 pl-5 pr-3 align-middle">
                        <p className="text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
                          {datePart}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          {timePart}
                        </p>
                      </td>

                      {/* 2. Description & Receipt */}
                      <td className="max-w-[280px] px-3 py-3.5 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(trx)}
                          className="w-full rounded-lg text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                        >
                          <span
                            className={`block truncate text-xs font-bold transition-colors group-hover:text-[#C24615] dark:group-hover:text-orange-300 ${
                              isCancelled
                                ? 'line-through text-slate-500 dark:text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {trx.description}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                            <span>
                              #{trx.receiptNumber || trx.id}
                            </span>
                            {isCancelled && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                                {copy.statusCancelled}
                              </span>
                            )}
                          </span>
                        </button>
                      </td>

                      {/* 3. Category */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                          {categoryLabel}
                        </span>
                      </td>

                      {/* 4. Type */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                            isExpense
                              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                          }`}
                        >
                          {isExpense ? (
                            <ArrowUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {isExpense ? copy.expenseLabel : copy.incomeLabel}
                          </span>
                        </span>
                      </td>

                      {/* 5. Payment Method */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <PaymentIcon filterKey={paymentInfo.filterKey} />
                          <span>
                            {isId ? paymentInfo.labelId : paymentInfo.labelEn}
                          </span>
                        </span>
                      </td>

                      {/* 6. Amount */}
                      <td className="whitespace-nowrap px-3 py-3.5 text-right align-middle">
                        <span
                          className={`text-xs font-extrabold tabular-nums ${
                            isCancelled
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : isExpense
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isExpense ? '-' : '+'}
                          {formatRupiah(trx.amount, false)}
                        </span>
                      </td>

                      {/* 7. Cashier */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {cashierDisplay}
                        </span>
                      </td>

                      {/* 8. Action */}
                      <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onViewDetail(trx)}
                            aria-label={`${copy.actionViewDetail}: ${trx.description}`}
                            title={copy.actionViewDetail}
                            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-orange-300"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            data-trx-action-trigger="true"
                            onClick={(e) => handleToggleActionMenu(trx, e)}
                            aria-expanded={openMenuState?.trx.id === trx.id}
                            aria-haspopup="menu"
                            aria-label={`${copy.colAction}: ${trx.description}`}
                            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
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

          {/* Mobile Card List (no horizontal overflow) */}
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
            {transactions.map((trx) => {
              const isExpense = trx.type === 'expense';
              const isCancelled = trx.status === 'cancelled';
              const datePart = formatWibDateOnly(
                trx.transactionDate || trx.createdAt,
                lang,
              );
              const timePart = formatWibTimeOnly(
                trx.transactionDate || trx.createdAt,
              );
              const paymentInfo = resolvePaymentMethodInfo(trx);
              const categoryLabel = resolveCategoryLabel(trx);
              const cashierDisplay =
                trx.cashierName ||
                (isId ? 'Kasir Tidak Tercatat' : 'Unrecorded Cashier');

              return (
                <li key={trx.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                        <span>
                          {datePart}, {timePart}
                        </span>
                        {isCancelled && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                            {copy.statusCancelled}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onViewDetail(trx)}
                        className="mt-1 text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                      >
                        <p
                          className={`text-sm font-bold leading-snug ${
                            isCancelled
                              ? 'line-through text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {trx.description}
                        </p>
                      </button>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        #{trx.receiptNumber || trx.id}
                      </p>
                    </div>

                    <p
                      className={`shrink-0 text-sm font-extrabold tabular-nums ${
                        isCancelled
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : isExpense
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isExpense ? '-' : '+'}
                      {formatRupiah(trx.amount, false)}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        isExpense
                          ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}
                    >
                      {isExpense ? (
                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>
                        {isExpense ? copy.expenseLabel : copy.incomeLabel}
                      </span>
                    </span>

                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {categoryLabel}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      <PaymentIcon filterKey={paymentInfo.filterKey} />
                      <span>
                        {isId ? paymentInfo.labelId : paymentInfo.labelEn}
                      </span>
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {isId ? 'Kasir:' : 'Cashier:'} {cashierDisplay}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewDetail(trx)}
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {isId ? 'Detail' : 'Details'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintReceipt(trx)}
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {isId ? 'Struk' : 'Slip'}
                      </button>
                      {permissions?.canEditTransaction && !isCancelled && (
                        <button
                          type="button"
                          onClick={() => onEditTransaction(trx)}
                          className="min-h-[44px] rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-[#C24615] hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-950/40 dark:text-orange-300"
                        >
                          {isId ? 'Edit' : 'Edit'}
                        </button>
                      )}
                      {permissions?.canVoidTransaction && !isCancelled && (
                        <button
                          type="button"
                          onClick={() => onVoidTransaction(trx)}
                          className="min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800/50 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          {isId ? 'Void' : 'Void'}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Floating Desktop Action Dropdown */}
          {openMenuState && (
            <div
              ref={menuPanelRef}
              role="menu"
              aria-label={copy.colAction}
              style={{
                position: 'fixed',
                top: `${openMenuState.top}px`,
                right: `${openMenuState.right}px`,
              }}
              className="z-50 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenuState.trx;
                  setOpenMenuState(null);
                  onViewDetail(target);
                }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>{copy.actionViewDetail}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenuState.trx;
                  setOpenMenuState(null);
                  onPrintReceipt(target);
                }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Printer className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>{copy.actionPrintReceipt}</span>
              </button>

              {permissions?.canEditTransaction &&
                openMenuState.trx.status !== 'cancelled' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenuState.trx;
                      setOpenMenuState(null);
                      onEditTransaction(target);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <span>{copy.actionEdit}</span>
                  </button>
                )}

              {permissions?.canVoidTransaction &&
                openMenuState.trx.status !== 'cancelled' && (
                  <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const target = openMenuState.trx;
                        setOpenMenuState(null);
                        onVoidTransaction(target);
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    >
                      <Ban className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.actionVoid}</span>
                    </button>
                  </div>
                )}
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <p className="tabular-nums">
                {copy.showingPrefix}{' '}
                <span className="font-bold text-slate-900 dark:text-white">
                  {startIndex}-{endIndex}
                </span>{' '}
                {copy.showingOf}{' '}
                <span className="font-bold text-slate-900 dark:text-white">
                  {totalEntries}
                </span>{' '}
                {copy.showingSuffix}
              </p>

              <div className="relative flex items-center gap-1.5">
                <label htmlFor="trx-page-size" className="sr-only">
                  {isId ? 'Jumlah baris per halaman' : 'Rows per page'}
                </label>
                <select
                  id="trx-page-size"
                  value={pageSize}
                  onChange={(e) => onChangePageSize(Number(e.target.value))}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {[7, 10, 25, 50].map((size) => (
                    <option key={size} value={size}>
                      {size} {copy.perPageSuffix}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <nav
              aria-label={isId ? 'Navigasi halaman tabel' : 'Table pagination'}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => onChangePage(page - 1)}
                disabled={page <= 1}
                aria-label={copy.previousPage}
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
                      className="flex h-10 w-8 items-center justify-center text-xs font-bold text-slate-400"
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
                aria-label={copy.nextPage}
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
