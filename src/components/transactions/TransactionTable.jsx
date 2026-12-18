import React, { useEffect, useRef, useState } from 'react';
import {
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
  SearchX,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { normalizeTransactionDiscount } from '../../lib/supabaseMappers';
import { getCustomerTypeBadgeMeta } from '../../services/customerService';
import { getProducts } from '../../services/productService';
import {
  buildProductLookup,
  calculateTransactionProductProfit,
} from '../../utils/inventoryCalculations';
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
        className="h-3.5 w-3.5 shrink-0 text-[var(--app-primary-accent)]"
        aria-hidden="true"
      />
    );
  }
  if (filterKey === 'transfer') {
    return (
      <Landmark
        className="h-3.5 w-3.5 shrink-0 text-[var(--app-info-text)]"
        aria-hidden="true"
      />
    );
  }
  return (
    <Banknote
      className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
      aria-hidden="true"
    />
  );
}

export default function TransactionTable({
  transactions,
  allTransactionsCount,
  totalEntries,
  activeEntriesCount,
  voidEntriesCount = 0,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onChangePageSize,
  categoriesMap,
  customerMap = {},
  permissions,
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
  const productLookup = buildProductLookup(getProducts());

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
    if (trx.type === 'income') {
      return isId ? 'Penjualan Produk' : 'Product Sales';
    }
    const catObj = categoriesMap[trx.category];
    if (catObj) {
      return isId ? catObj.labelId : catObj.labelEn;
    }
    return isId
      ? trx.categoryBadgeId || trx.category || 'Modal Produk'
      : trx.categoryBadgeEn || trx.category || 'Product Cost';
  };

  const formatCount = (n) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(Math.max(0, Number(n) || 0));

  const resolvedVoidCount = Math.max(0, Number(voidEntriesCount) || 0);
  const resolvedActiveCount =
    activeEntriesCount != null
      ? Math.max(0, Number(activeEntriesCount) || 0)
      : Math.max(0, Number(totalEntries || 0) - resolvedVoidCount);

  const countBadgeText =
    resolvedVoidCount > 0
      ? isId
        ? `${formatCount(resolvedActiveCount)} aktif • ${formatCount(resolvedVoidCount)} dibatalkan`
        : `${formatCount(resolvedActiveCount)} active • ${formatCount(resolvedVoidCount)} voided`
      : `${formatCount(totalEntries)} ${copy.entriesSuffix}`;

  const resolveCashierMeta = (trx) => {
    const raw = String(trx.cashierName || '').trim();
    const isUnrecorded =
      !raw ||
      raw.toLowerCase() === 'kasir tidak tercatat' ||
      raw.toLowerCase() === 'unrecorded cashier';
    if (!isUnrecorded) {
      return { label: raw, isMuted: false };
    }
    return {
      label: trx.isHistoricalImport ? (isId ? 'Historis' : 'Historical') : '—',
      isMuted: true,
    };
  };

  const startIndex = totalEntries === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(totalEntries, page * pageSize);
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <section
      aria-labelledby="ledger-table-heading"
      className="surface-card overflow-hidden rounded-2xl transition-colors"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <h2
            id="ledger-table-heading"
            className="text-sm font-bold text-[var(--app-text-primary)]"
          >
            {copy.tableTitle}
          </h2>
          <span className="rounded-full bg-[var(--app-surface-secondary)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
            {countBadgeText}
          </span>
        </div>
      </div>

      {/* Empty States */}
      {allTransactionsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
            <FilePlus2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {copy.emptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {copy.emptySubtitle}
          </p>
          {permissions?.canCreateTransaction !== false && onNavigateCreate && (
            <button
              type="button"
              onClick={onNavigateCreate}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)]"
            >
              <span>{copy.addTransactionBtn}</span>
            </button>
          )}
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[var(--app-text-primary)]">
            {copy.noSearchTitle}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--app-text-secondary)]">
            {copy.noSearchSubtitle}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)]"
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
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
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
                    {copy.colMethod}
                  </th>
                  <th scope="col" className="py-3.5 pl-3 pr-6 text-right">
                    {copy.colAmount}
                  </th>
                  <th scope="col" className="py-3.5 pl-4 pr-3">
                    {copy.colCashier}
                  </th>
                  <th scope="col" className="py-3.5 pl-3 pr-5 text-right">
                    {copy.colAction}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--app-divider)]">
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
                  const cashierMeta = resolveCashierMeta(trx);
                  const linkedCustomer = trx.customerId
                    ? customerMap[trx.customerId] || null
                    : null;
                  const rawCustName = String(trx.customerName || '').trim();
                  const resolvedCustomerName =
                    linkedCustomer?.name ||
                    (rawCustName && !/^walk-in\s+guest$/i.test(rawCustName)
                      ? rawCustName
                      : trx.type === 'income'
                        ? isId
                          ? 'Pelanggan Umum'
                          : 'General Customer'
                        : '');
                  const customerBadgeMeta = trx.customerId
                    ? getCustomerTypeBadgeMeta(
                        linkedCustomer?.customerType || 'Reguler',
                        lang,
                      )
                    : null;
                  const { discountAmount, discountLabel } =
                    normalizeTransactionDiscount(trx);
                  const compactDiscountText =
                    discountAmount > 0
                      ? discountLabel && discountLabel.toLowerCase() !== 'diskon'
                        ? `${discountLabel} (-${formatRupiah(discountAmount, false)})`
                        : `${isId ? 'Diskon' : 'Discount'} -${formatRupiah(discountAmount, false)}`
                      : '';
                  const profitMeta =
                    !isExpense && !isCancelled
                      ? calculateTransactionProductProfit(trx, productLookup)
                      : null;

                  return (
                    <tr
                      key={trx.id}
                      className={`group transition-colors ${
                        isCancelled
                          ? 'bg-[var(--app-surface-secondary)]/60'
                          : 'hover:bg-[var(--app-primary-subtle)]'
                      }`}
                    >
                      {/* 1. Date & Time */}
                      <td className="whitespace-nowrap py-3.5 pl-5 pr-3 align-middle">
                        <p className="text-xs font-bold text-[var(--app-text-primary)] tabular-nums">
                          {datePart}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                          {timePart}
                        </p>
                      </td>

                      {/* 2. Description & Status */}
                      <td className="max-w-[280px] px-3 py-3 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(trx)}
                          title={`${trx.description} (${trx.invoiceNumber || trx.transactionCode || trx.receiptNumber || trx.id})`}
                          className="flex w-full items-center gap-1.5 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                        >
                          <span
                            className={`truncate text-xs font-bold transition-colors group-hover:text-[var(--app-primary-accent)] ${
                              isCancelled
                                ? 'line-through text-[var(--app-text-muted)]'
                                : 'text-[var(--app-text-primary)]'
                            }`}
                          >
                            {trx.description}
                          </span>
                          {isCancelled && (
                            <span className="shrink-0 rounded border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-danger-text)]">
                              {copy.statusCancelled}
                            </span>
                          )}
                        </button>
                        {resolvedCustomerName && (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-[11px] font-medium text-[var(--app-text-muted)]">
                              {resolvedCustomerName}
                            </span>
                            {customerBadgeMeta && (
                              <span
                                className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[9px] font-bold leading-none ${customerBadgeMeta.badgeClass}`}
                              >
                                {customerBadgeMeta.label}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 3. Category */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span className="inline-flex items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--app-text-primary)]">
                          {categoryLabel}
                        </span>
                      </td>

                      {/* 4. Payment Method */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-text-primary)]">
                          <PaymentIcon filterKey={paymentInfo.filterKey} />
                          <span>
                            {isId ? paymentInfo.labelId : paymentInfo.labelEn}
                          </span>
                        </span>
                      </td>

                      {/* 6. Amount */}
                      <td className="whitespace-nowrap py-3.5 pl-3 pr-6 text-right align-middle">
                        <div className="flex flex-col items-end gap-0.5">
                          <span
                            className={`text-xs font-extrabold tabular-nums ${
                              isCancelled
                                ? 'line-through text-[var(--app-text-muted)]'
                                : isExpense
                                  ? 'text-[var(--app-danger-text)]'
                                  : 'text-[var(--app-success-text)]'
                            }`}
                          >
                            {isExpense ? '-' : '+'}
                            {formatRupiah(trx.amount)}
                          </span>
                          {compactDiscountText && (
                            <span className="inline-flex items-center rounded-md border border-[var(--app-primary-border)]/70 bg-[var(--app-primary-light)]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary-accent)] tabular-nums">
                              {compactDiscountText}
                            </span>
                          )}
                          {profitMeta && profitMeta.costTotal > 0 && (
                            <span className="text-[10px] font-medium text-[var(--app-text-muted)] tabular-nums">
                              {isId ? 'Modal' : 'Cost'} {formatRupiah(profitMeta.costTotal, false)} •{' '}
                              <span
                                className={
                                  profitMeta.profit >= 0
                                    ? 'font-semibold text-[var(--app-success-text)]'
                                    : 'font-semibold text-[var(--app-danger-text)]'
                                }
                              >
                                Profit {formatRupiah(profitMeta.profit, false)}
                              </span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 7. Cashier */}
                      <td className="whitespace-nowrap py-3.5 pl-4 pr-3 align-middle">
                        <span
                          className={`text-xs font-medium ${
                            cashierMeta.isMuted
                              ? 'text-[var(--app-text-muted)]'
                              : 'text-[var(--app-text-secondary)]'
                          }`}
                        >
                          {cashierMeta.label}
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
                            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
                            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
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
          <ul className="divide-y divide-[var(--app-divider)] md:hidden">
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
              const cashierMeta = resolveCashierMeta(trx);
              const linkedCustomer = trx.customerId
                ? customerMap[trx.customerId] || null
                : null;
              const rawCustName = String(trx.customerName || '').trim();
              const resolvedCustomerName =
                linkedCustomer?.name ||
                (rawCustName && !/^walk-in\s+guest$/i.test(rawCustName)
                  ? rawCustName
                  : trx.type === 'income'
                    ? isId
                      ? 'Pelanggan Umum'
                      : 'General Customer'
                    : '');
              const customerBadgeMeta = trx.customerId
                ? getCustomerTypeBadgeMeta(
                    linkedCustomer?.customerType || 'Reguler',
                    lang,
                  )
                : null;
              const { discountAmount, discountLabel } =
                normalizeTransactionDiscount(trx);
              const compactDiscountText =
                discountAmount > 0
                  ? discountLabel && discountLabel.toLowerCase() !== 'diskon'
                    ? `${discountLabel} (-${formatRupiah(discountAmount, false)})`
                    : `${isId ? 'Diskon' : 'Discount'} -${formatRupiah(discountAmount, false)}`
                  : '';
              const profitMeta =
                !isExpense && !isCancelled
                  ? calculateTransactionProductProfit(trx, productLookup)
                  : null;

              return (
                <li key={trx.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                        <span>
                          {datePart}, {timePart}
                        </span>
                        {isCancelled && (
                          <span className="rounded border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-danger-text)]">
                            {copy.statusCancelled}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onViewDetail(trx)}
                        className="mt-1 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                      >
                        <p
                          className={`text-sm font-bold leading-snug ${
                            isCancelled
                              ? 'line-through text-[var(--app-text-muted)]'
                              : 'text-[var(--app-text-primary)]'
                          }`}
                        >
                          {trx.description}
                        </p>
                      </button>
                      <p className="mt-0.5 text-xs text-[var(--app-text-muted)] tabular-nums">
                        {trx.invoiceNumber || trx.transactionCode || trx.receiptNumber || trx.id}
                      </p>
                      {resolvedCustomerName && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
                            {resolvedCustomerName}
                          </span>
                          {customerBadgeMeta && (
                            <span
                              className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[9px] font-bold leading-none ${customerBadgeMeta.badgeClass}`}
                            >
                              {customerBadgeMeta.label}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-extrabold tabular-nums ${
                          isCancelled
                            ? 'line-through text-[var(--app-text-muted)]'
                            : isExpense
                              ? 'text-[var(--app-danger-text)]'
                              : 'text-[var(--app-success-text)]'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatRupiah(trx.amount, false)}
                      </p>
                      {compactDiscountText && (
                        <span className="mt-0.5 inline-flex items-center rounded-md border border-[var(--app-primary-border)]/70 bg-[var(--app-primary-light)]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary-accent)] tabular-nums">
                          {compactDiscountText}
                        </span>
                      )}
                      {profitMeta && profitMeta.costTotal > 0 && (
                        <p className="mt-0.5 text-[10px] font-medium text-[var(--app-text-muted)] tabular-nums">
                          {isId ? 'Modal' : 'Cost'} {formatRupiah(profitMeta.costTotal, false)} •{' '}
                          <span
                            className={
                              profitMeta.profit >= 0
                                ? 'font-semibold text-[var(--app-success-text)]'
                                : 'font-semibold text-[var(--app-danger-text)]'
                            }
                          >
                            Profit {formatRupiah(profitMeta.profit, false)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--app-text-primary)]">
                      {categoryLabel}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--app-text-secondary)]">
                      <PaymentIcon filterKey={paymentInfo.filterKey} />
                      <span>
                        {isId ? paymentInfo.labelId : paymentInfo.labelEn}
                      </span>
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-3">
                    <span className="text-xs font-medium text-[var(--app-text-secondary)]">
                      {isId ? 'Kasir:' : 'Cashier:'}{' '}
                      <span
                        className={
                          cashierMeta.isMuted
                            ? 'text-[var(--app-text-muted)]'
                            : 'text-[var(--app-text-secondary)]'
                        }
                      >
                        {cashierMeta.label}
                      </span>
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewDetail(trx)}
                        className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
                      >
                        {isId ? 'Detail' : 'Details'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintReceipt(trx)}
                        className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
                      >
                        {isId ? 'Nota' : 'Receipt'}
                      </button>
                      {permissions?.canEditTransaction && !isCancelled && (
                        <button
                          type="button"
                          onClick={() => onEditTransaction(trx)}
                          className="min-h-[44px] rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-3 py-2 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)]"
                        >
                          {isId ? 'Edit' : 'Edit'}
                        </button>
                      )}
                      {permissions?.canVoidTransaction && !isCancelled && (
                        <button
                          type="button"
                          onClick={() => onVoidTransaction(trx)}
                          className="min-h-[44px] rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-bold text-[var(--app-danger-text)] hover:opacity-90"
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
              className="z-50 w-52 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenuState.trx;
                  setOpenMenuState(null);
                  onViewDetail(target);
                }}
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <Eye className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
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
                className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
              >
                <Printer className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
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
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
                  >
                    <Pencil className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                    <span>{copy.actionEdit}</span>
                  </button>
                )}

              {permissions?.canVoidTransaction &&
                openMenuState.trx.status !== 'cancelled' && (
                  <div className="mt-1 border-t border-[var(--app-divider)] pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const target = openMenuState.trx;
                        setOpenMenuState(null);
                        onVoidTransaction(target);
                      }}
                      className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--app-danger-text)] transition-colors hover:bg-[var(--app-danger-bg)]"
                    >
                      <Ban className="h-4 w-4" aria-hidden="true" />
                      <span>{copy.actionVoid}</span>
                    </button>
                  </div>
                )}
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--app-text-secondary)]">
              <p className="tabular-nums">
                {copy.showingPrefix}{' '}
                <span className="font-bold text-[var(--app-text-primary)]">
                  {startIndex}-{endIndex}
                </span>{' '}
                {copy.showingOf}{' '}
                <span className="font-bold text-[var(--app-text-primary)]">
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
                  className="h-9 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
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
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              {pageNumbers.map((item) => {
                if (typeof item === 'string') {
                  return (
                    <span
                      key={item}
                      aria-hidden="true"
                      className="flex h-10 w-8 items-center justify-center text-xs font-bold text-[var(--app-text-muted)]"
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
                        ? 'bg-[var(--app-primary)] text-white shadow-xs'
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
                aria-label={copy.nextPage}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] disabled:opacity-40"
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
