import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  Pencil,
  Printer,
  X,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import {
  NON_CASH_ACCOUNTS,
  TRANSACTION_CATEGORIES,
} from '../../constants/transactionData';
import {
  fetchCompletedTransactionExportPreview,
  getCategoriesForType,
} from '../../services/transactionService';
import { getProducts } from '../../services/productService';
import {
  buildProductLookup,
  calculateTransactionProductProfit,
} from '../../utils/inventoryCalculations';
import { normalizeTransactionDiscount } from '../../lib/supabaseMappers';
import {
  formatRupiah,
  formatSignedRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  resolvePaymentMethodInfo,
  resolvePeriodDisplayLabel,
} from '../../utils/transactionFilters';
import { validateCustomDateRange } from '../../utils/financialValidation';
import {
  formatWibDateTimeDisplay,
  toWibDateTimeLocalValue,
  validateTransactionForm,
} from '../../utils/transactionValidation';
import PeriodDropdown from '../common/PeriodDropdown';

function HistoryModalShell({
  titleId,
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-2xl',
  children,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="anim-backdrop-in fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`anim-modal-in relative z-10 w-full ${maxWidthClass} max-h-[90vh] overflow-x-hidden overflow-y-auto rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--app-divider)] pb-3.5">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-[var(--app-text-primary)] sm:text-lg"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)] tabular-nums">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function TransactionDetailModal({
  transaction,
  categoriesMap = {},
  customerMap = {},
  permissions,
  onClose,
  onPrintReceipt,
  onEdit,
  onVoid,
  lang,
  copy,
}) {
  if (!transaction) return null;

  const isId = lang === 'ID';
  const isExpense = transaction.type === 'expense';
  const isCancelled = transaction.status === 'cancelled';
  const {
    discountAmount,
    discountLabel,
    subtotal,
    finalAmount,
  } = normalizeTransactionDiscount(transaction);
  const profitCalc =
    !isExpense && !isCancelled
      ? calculateTransactionProductProfit(
          transaction,
          buildProductLookup(getProducts()),
        )
      : null;
  const detailDiscountLabel = discountLabel
    ? /^(diskon|discount|potongan)/i.test(discountLabel)
      ? discountLabel
      : `${isId ? 'Diskon' : 'Discount'} (${discountLabel})`
    : isId
      ? 'Diskon'
      : 'Discount';

  const catObj = categoriesMap?.[transaction.category];
  const fallbackCategory = isExpense
    ? isId
      ? 'Modal Produk'
      : 'Product Cost'
    : isId
      ? 'Penjualan Produk'
      : 'Product Sales';
  const categoryLabel = catObj
    ? isId
      ? catObj.labelId
      : catObj.labelEn
    : (isId
        ? transaction.categoryBadgeId || transaction.category
        : transaction.categoryBadgeEn || transaction.category) ||
      fallbackCategory;

  const paymentInfo = resolvePaymentMethodInfo(transaction);
  const paymentDisplay =
    paymentInfo.filterKey === 'qris'
      ? 'QRIS'
      : paymentInfo.filterKey === 'transfer'
        ? 'Transfer'
        : isId
          ? 'Tunai'
          : 'Cash';

  const partyLabel = isId ? 'Pelanggan' : 'Customer';
  const partyValue =
    customerMap?.[transaction.customerId]?.name ||
    String(transaction.customerName || '').trim() ||
    (isId ? 'Pelanggan Umum' : 'Walk-in');

  const rawChannel = String(transaction.salesChannel || '').trim().toLowerCase();
  const channelDisplay =
    rawChannel === 'whatsapp' || rawChannel === 'wa' || rawChannel.includes('whatsapp')
      ? 'WhatsApp'
      : isId
        ? 'Toko Fisik'
        : 'In-Store';

  const noteText = String(transaction.notes || '').trim();

  const statusLabel = isCancelled
    ? copy.statusCancelled
    : transaction.status === 'pending'
      ? copy.statusPending
      : copy.statusCompleted;

  const createdMs = Date.parse(transaction.createdAt || transaction.transactionDate || '');
  const updatedMs = Date.parse(transaction.updatedAt || '');
  const hasAuditUpdate =
    Array.isArray(transaction.auditTrail) &&
    transaction.auditTrail.some((entry) => entry?.action === 'updated');
  const hasEditedTimestamp =
    hasAuditUpdate ||
    (Number.isFinite(createdMs) &&
      Number.isFinite(updatedMs) &&
      updatedMs - createdMs > 5000);
  const editedAtSource =
    transaction.updatedAt ||
    transaction.auditTrail?.find((entry) => entry?.action === 'updated')?.at;

  const headerCode =
    transaction.invoiceNumber ||
    transaction.transactionCode ||
    transaction.receiptNumber ||
    transaction.id;
  const headerDateTime = formatWibDateTimeDisplay(
    transaction.transactionDate || transaction.createdAt,
    lang,
  );

  return (
    <HistoryModalShell
      titleId="trx-history-detail-title"
      title={copy.detailModalTitle}
      subtitle={`${headerCode} \u2022 ${headerDateTime}`}
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-3.5">
        {/* Cancelled / Void Alert Banner */}
        {isCancelled && (
          <div
            role="status"
            className="rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs text-[var(--app-danger-text)]"
          >
            <p className="flex items-center gap-1.5 font-extrabold">
              <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.voidedBannerTitle}</span>
            </p>
            {transaction.voidReason && (
              <p className="mt-1 leading-snug">
                {isId ? 'Alasan:' : 'Reason:'}{' '}
                <span className="font-semibold">{transaction.voidReason}</span>
              </p>
            )}
          </div>
        )}

        {/* Blok 1 — Ringkasan Nominal */}
        <section
          aria-label={isId ? 'Ringkasan Nominal' : 'Amount Summary'}
          className={`rounded-2xl border p-4 ${
            isCancelled
              ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]'
              : isExpense
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)]'
                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className={`text-2xl font-extrabold leading-tight tabular-nums ${
                  isCancelled
                    ? 'line-through text-[var(--app-text-muted)]'
                    : isExpense
                      ? 'text-[var(--app-danger-text)]'
                      : 'text-[var(--app-success-text)]'
                }`}
              >
                {formatSignedRupiah(transaction.amount, transaction.type)}
              </p>
              <p className="mt-1 text-xs font-semibold text-[var(--app-text-primary)]">
                {categoryLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  isCancelled
                    ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                    : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)]'
                }`}
              >
                {statusLabel}
              </span>
            </div>
          </div>

          {profitCalc && (
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)]/90 px-3 py-2 text-xs tabular-nums">
              <div>
                <p className="text-[10px] font-semibold text-[var(--app-text-secondary)]">
                  {isId ? 'Modal (Harga Beli)' : 'Cost (Buy Price)'}
                </p>
                <p className="mt-0.5 font-extrabold text-[var(--app-text-primary)]">
                  {formatRupiah(profitCalc.costTotal)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-semibold text-[var(--app-text-secondary)]">
                  Profit
                </p>
                <p
                  className={`mt-0.5 font-extrabold ${
                    profitCalc.profit >= 0
                      ? 'text-[var(--app-success-text)]'
                      : 'text-[var(--app-danger-text)]'
                  }`}
                >
                  {formatRupiah(profitCalc.profit)}
                </p>
              </div>
            </div>
          )}

          {!isExpense &&
            (discountAmount > 0 ||
              Number(transaction.taxAmount) > 0 ||
              Number(transaction.changeAmount) > 0) && (
              <div className="mt-3 space-y-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)]/90 px-3 py-2 text-xs tabular-nums">
                <div className="flex items-center justify-between gap-2 text-[var(--app-text-secondary)]">
                  <span>{isId ? 'Subtotal' : 'Subtotal'}</span>
                  <span className="font-semibold text-[var(--app-text-primary)]">
                    {formatRupiah(subtotal)}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[var(--app-primary-accent)]">
                    <span className="min-w-0 truncate">{detailDiscountLabel}</span>
                    <span className="shrink-0 font-bold">
                      -{formatRupiah(discountAmount)}
                    </span>
                  </div>
                )}
                {Number(transaction.taxAmount) > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[var(--app-text-secondary)]">
                    <span>
                      {Number(transaction.taxRate) > 0
                        ? `PPN (${transaction.taxRate}%)`
                        : 'PPN / Pajak'}
                    </span>
                    <span className="font-semibold text-[var(--app-text-primary)]">
                      {formatRupiah(transaction.taxAmount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-1.5 font-extrabold text-[var(--app-text-primary)]">
                  <span>{isId ? 'Total Tagihan' : 'Total Due'}</span>
                  <span className="shrink-0">{formatRupiah(finalAmount)}</span>
                </div>
                {Number(transaction.amountPaid) > 0 && (
                  <>
                    <div className="flex items-center justify-between gap-2 text-[var(--app-text-secondary)]">
                      <span>{isId ? 'Nominal Diterima' : 'Amount Paid'}</span>
                      <span className="font-semibold text-[var(--app-text-primary)]">
                        {formatRupiah(transaction.amountPaid)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[var(--app-text-secondary)]">
                      <span>{isId ? 'Kembalian' : 'Change'}</span>
                      <span className="font-semibold text-[var(--app-text-primary)]">
                        {formatRupiah(transaction.changeAmount || 0)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}
        </section>

        {/* Blok 2 — Detail Inti (1 Kartu Ringkas, Grid 2 Kolom) */}
        <section
          aria-label={isId ? 'Detail Inti Transaksi' : 'Core Transaction Details'}
          className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4"
        >
          <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-xs sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'Item / Deskripsi' : 'Item / Description'}
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                {transaction.description || categoryLabel || '-'}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {partyLabel}
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                {partyValue}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'Pembayaran' : 'Payment'}
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                {paymentDisplay}
              </dd>
            </div>

            {!isExpense && (
              <div>
                <dt className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                  Channel
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
                  {channelDisplay}
                </dd>
              </div>
            )}

            <div>
              <dt className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                {isId ? 'Kasir' : 'Cashier'}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
                {transaction.cashierName ||
                  (isId ? 'Tidak Tercatat' : 'Unrecorded')}
              </dd>
            </div>

            {noteText && (
              <div className="sm:col-span-2 border-t border-[var(--app-divider)] pt-2.5">
                <dt className="text-[11px] font-medium text-[var(--app-text-secondary)]">
                  {isId ? 'Catatan' : 'Notes'}
                </dt>
                <dd className="mt-0.5 leading-relaxed text-[var(--app-text-primary)]">
                  {noteText}
                </dd>
              </div>
            )}
          </dl>
        </section>

        {hasEditedTimestamp && editedAtSource && (
          <p className="px-1 text-right text-[11px] text-[var(--app-text-muted)] tabular-nums">
            {isId ? 'Terakhir diubah' : 'Last updated'}{' '}
            {formatWibDateTimeDisplay(editedAtSource, lang)}
          </p>
        )}

        {/* Footer Aksi */}
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {permissions?.canVoidTransaction && !isCancelled && (
              <button
                type="button"
                onClick={() => onVoid(transaction)}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-danger-text)] transition-colors hover:opacity-90 sm:w-auto"
              >
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Batalkan' : 'Void'}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)]"
            >
              {copy.closeBtn}
            </button>

            <button
              type="button"
              onClick={() => onPrintReceipt(transaction)}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.actionPrintReceipt}</span>
            </button>

            {permissions?.canEditTransaction && !isCancelled && (
              <button
                type="button"
                onClick={() => onEdit(transaction)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Edit' : 'Edit'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </HistoryModalShell>
  );
}

export function TransactionEditModal({
  transaction,
  existingTransactions,
  onSaveEdit,
  onClose,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [formState, setFormState] = useState(() => ({
    id: transaction?.id,
    type: transaction?.type || 'income',
    amount: Number(transaction?.amount) || 0,
    transactionDate: toWibDateTimeLocalValue(transaction?.transactionDate),
    category:
      transaction?.type === 'income'
        ? 'Penjualan Produk'
        : transaction?.category || 'Lain-lain',
    description: transaction?.description || '',
    paymentMethod: transaction?.paymentMethod || 'Tunai',
    paymentAccountId: transaction?.paymentAccountId || null,
    receiptNumber: transaction?.receiptNumber || '',
    customerName: transaction?.customerName || '',
    notes: transaction?.notes || '',
  }));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const categoriesForType = useMemo(() => {
    const list = getCategoriesForType(formState.type);
    return list.length > 0 ? list : TRANSACTION_CATEGORIES[formState.type] || [];
  }, [formState.type]);

  if (!transaction) return null;

  const handleChangeType = (nextType) => {
    if (nextType === formState.type) return;
    const nextCats = getCategoriesForType(nextType);
    setFormState((prev) => ({
      ...prev,
      type: nextType,
      category: nextCats[0]?.id || '',
    }));
    setErrors({});
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    const validation = validateTransactionForm(
      formState,
      categoriesForType,
      existingTransactions,
      lang,
    );

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSaving(true);
    try {
      await onSaveEdit(transaction.id, formState);
      onClose();
    } catch (err) {
      setSubmitError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan perubahan transaksi.',
          context: 'Transaction Edit',
        }),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <HistoryModalShell
      titleId="trx-edit-modal-title"
      title={copy.actionEdit}
      subtitle={`${
        transaction.invoiceNumber ||
        transaction.transactionCode ||
        transaction.receiptNumber ||
        transaction.id
      } • ${
        isId ? 'Perubahan tercatat di audit trail' : 'Changes logged in audit trail'
      }`}
      onClose={isSaving ? () => {} : onClose}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            {submitError}
          </div>
        )}

        {/* Flow Type */}
        <div>
          <span className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]">
            {isId ? 'Jenis Transaksi' : 'Transaction Type'}
          </span>
          <div className="grid grid-cols-1 gap-2.5">
            {[
              { id: 'income', label: isId ? 'Penjualan Produk' : 'Product Sales' },
            ].map((opt) => {
              const active = formState.type === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleChangeType(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    active
                      ? opt.id === 'expense'
                        ? 'border-[var(--app-danger-solid)] bg-[var(--app-danger-solid)] text-white'
                        : 'border-[var(--app-success-solid)] bg-[var(--app-success-solid)] text-white'
                      : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Amount & Date */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="edit-trx-amount"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Nominal (IDR)' : 'Amount (IDR)'}
            </label>
            <div
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border bg-[var(--app-input-bg)] px-3 ${
                errors.amount
                  ? 'border-[var(--app-danger)]'
                  : 'border-[var(--app-border)] focus-within:border-[var(--app-primary-accent)]'
              }`}
            >
              <span className="text-xs font-bold text-[var(--app-text-muted)]">Rp</span>
              <input
                id="edit-trx-amount"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(formState.amount, false)}
                onChange={(e) => {
                  setFormState((prev) => ({
                    ...prev,
                    amount: parseRupiahInput(e.target.value),
                  }));
                  setErrors((prev) => ({ ...prev, amount: undefined }));
                }}
                className="w-full min-w-0 bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] focus:outline-none tabular-nums"
              />
            </div>
            {errors.amount && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]">
                {errors.amount}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-trx-date"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Tanggal & Waktu (WIB)' : 'Date & Time (WIB)'}
            </label>
            <input
              id="edit-trx-date"
              type="datetime-local"
              value={formState.transactionDate}
              onChange={(e) => {
                setFormState((prev) => ({
                  ...prev,
                  transactionDate: e.target.value,
                }));
                setErrors((prev) => ({ ...prev, transactionDate: undefined }));
              }}
              className={`h-[44px] w-full rounded-xl border bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] tabular-nums focus:outline-none ${
                errors.transactionDate
                  ? 'border-[var(--app-danger)]'
                  : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)]'
              }`}
            />
            {errors.transactionDate && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]">
                {errors.transactionDate}
              </p>
            )}
          </div>
        </div>

        {/* Category & Payment Method */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="edit-trx-category"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Kategori' : 'Category'}
            </label>
            {formState.type === 'income' ? (
              <div
                id="edit-trx-category"
                className="flex h-[44px] w-full items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Penjualan Produk' : 'Product Sales'}
              </div>
            ) : (
              <select
                id="edit-trx-category"
                value={formState.category}
                onChange={(e) => {
                  setFormState((prev) => ({ ...prev, category: e.target.value }));
                  setErrors((prev) => ({ ...prev, category: undefined }));
                }}
                className="h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              >
                {categoriesForType.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isId ? cat.labelId : cat.labelEn}
                  </option>
                ))}
              </select>
            )}
            {errors.category && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]">
                {errors.category}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-trx-payment"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Metode Pembayaran' : 'Payment Method'}
            </label>
            <select
              id="edit-trx-payment"
              value={
                formState.paymentMethod === 'QRIS'
                  ? 'QRIS'
                  : formState.paymentMethod === 'Tunai' || formState.paymentMethod === 'cash'
                    ? 'Tunai'
                    : formState.paymentAccountId || 'ACC-BCA-8821'
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'QRIS') {
                  setFormState((prev) => ({
                    ...prev,
                    paymentMethod: 'QRIS',
                    paymentAccountId: null,
                  }));
                } else if (val === 'Tunai') {
                  setFormState((prev) => ({
                    ...prev,
                    paymentMethod: 'Tunai',
                    paymentAccountId: null,
                  }));
                } else {
                  setFormState((prev) => ({
                    ...prev,
                    paymentMethod: 'Transfer',
                    paymentAccountId: val,
                  }));
                }
                setErrors((prev) => ({
                  ...prev,
                  paymentMethod: undefined,
                  paymentAccountId: undefined,
                }));
              }}
              className="h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="QRIS">QRIS</option>
              <option value="Tunai">
                {isId ? 'Tunai (Laci Kasir)' : 'Cash (Cashier Drawer)'}
              </option>
              {NON_CASH_ACCOUNTS.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {isId ? acc.labelId : acc.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="edit-trx-description"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Deskripsi Transaksi' : 'Description'}
          </label>
          <input
            id="edit-trx-description"
            type="text"
            maxLength={160}
            value={formState.description}
            onChange={(e) => {
              setFormState((prev) => ({ ...prev, description: e.target.value }));
              setErrors((prev) => ({ ...prev, description: undefined }));
            }}
            className={`h-[44px] w-full rounded-xl border bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:outline-none ${
              errors.description
                ? 'border-[var(--app-danger)]'
                : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)]'
            }`}
          />
          {errors.description && (
            <p role="alert" className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]">
              {errors.description}
            </p>
          )}
        </div>

        {/* Receipt & Customer */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="edit-trx-receipt"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Nomor Nota / Struk' : 'Receipt No.'}
            </label>
            <input
              id="edit-trx-receipt"
              type="text"
              maxLength={40}
              value={formState.receiptNumber}
              onChange={(e) => {
                setFormState((prev) => ({
                  ...prev,
                  receiptNumber: e.target.value,
                }));
                setErrors((prev) => ({ ...prev, receiptNumber: undefined }));
              }}
              className={`h-[44px] w-full rounded-xl border bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] tabular-nums focus:outline-none ${
                errors.receiptNumber
                  ? 'border-[var(--app-danger)]'
                  : 'border-[var(--app-border)] focus:border-[var(--app-primary-accent)]'
              }`}
            />
            {errors.receiptNumber && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]">
                {errors.receiptNumber}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-trx-customer"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Pelanggan / Rekanan' : 'Customer / Vendor'}
            </label>
            <input
              id="edit-trx-customer"
              type="text"
              maxLength={80}
              value={formState.customerName}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  customerName: e.target.value,
                }))
              }
              className="h-[44px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="edit-trx-notes"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Catatan Tambahan' : 'Additional Notes'}
          </label>
          <textarea
            id="edit-trx-notes"
            rows={2}
            maxLength={300}
            value={formState.notes}
            onChange={(e) => {
              setFormState((prev) => ({ ...prev, notes: e.target.value }));
              setErrors((prev) => ({ ...prev, notes: undefined }));
            }}
            className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
          />
          {errors.notes && (
            <p role="alert" className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]">
              {errors.notes}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] disabled:opacity-50"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-65"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{copy.saveChangesBtn}</span>
          </button>
        </div>
      </form>
    </HistoryModalShell>
  );
}

const VOID_PRESET_REASONS = {
  ID: [
    'Salah input nominal transaksi',
    'Pesanan dibatalkan pelanggan',
    'Tercatat ganda di kasir',
    'Salah pilih metode pembayaran',
  ],
  EN: [
    'Incorrect transaction amount entered',
    'Order cancelled by customer',
    'Duplicate cashier entry',
    'Wrong payment method selected',
  ],
};

export function TransactionVoidModal({
  transaction,
  onConfirmVoid,
  onClose,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!transaction) return null;

  const presets = VOID_PRESET_REASONS[lang] || VOID_PRESET_REASONS.ID;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (reason.trim().length < 3) {
      setError(
        isId
          ? 'Alasan pembatalan wajib diisi (minimal 3 karakter) untuk jejak audit.'
          : 'A void reason (min 3 characters) is required for the audit trail.',
      );
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await onConfirmVoid(transaction.id, reason);
      onClose();
    } catch (err) {
      setError(
        translateErrorMessage(err, {
          fallback: 'Gagal membatalkan transaksi.',
          context: 'Transaction Void',
        }),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <HistoryModalShell
      titleId="trx-void-modal-title"
      title={copy.actionVoid}
      subtitle={`${
        transaction.invoiceNumber ||
        transaction.transactionCode ||
        transaction.receiptNumber ||
        transaction.id
      } • ${transaction.description}`}
      onClose={isSubmitting ? () => {} : onClose}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3.5 text-xs text-[var(--app-warning-text)]">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            {isId
              ? `Catatan keuangan tidak dihapus permanen. Transaksi senilai ${formatRupiah(
                  transaction.amount,
                  true,
                )} akan ditandai Dibatalkan (Void), dikeluarkan dari KPI aktif, dan disimpan dalam log audit.`
              : `Financial records are never permanently deleted. This ${formatRupiah(
                  transaction.amount,
                  true,
                )} entry will be marked Voided, excluded from active KPIs, and preserved in the audit trail.`}
          </p>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Pilih alasan cepat:' : 'Quick reasons:'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setReason(preset);
                  setError('');
                }}
                className={`min-h-[34px] rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  reason === preset
                    ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="void-reason-input"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Alasan Pembatalan' : 'Void Reason'}{' '}
            <span className="text-[var(--app-danger-text)]">*</span>
          </label>
          <textarea
            id="void-reason-input"
            rows={3}
            maxLength={240}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
            placeholder={
              isId
                ? 'Tuliskan alasan pembatalan transaksi untuk audit pembukuan...'
                : 'Enter the reason for voiding this ledger entry...'
            }
            className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-danger)] focus:outline-none"
          />
          {error && (
            <p
              role="alert"
              className="mt-1 text-xs font-semibold text-[var(--app-danger-text)]"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] disabled:opacity-50"
          >
            {isId ? 'Kembali' : 'Back'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-danger-solid)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-danger-solid-hover)] disabled:opacity-65"
          >
            {isSubmitting && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{copy.confirmVoidBtn}</span>
          </button>
        </div>
      </form>
    </HistoryModalShell>
  );
}

const EXPORT_CATEGORY_OPTIONS = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'income', labelId: 'Penjualan Produk', labelEn: 'Product Sales' },
];

const EXPORT_PAYMENT_OPTIONS = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'cash', labelId: 'Tunai', labelEn: 'Cash' },
  { id: 'qris', labelId: 'QRIS', labelEn: 'QRIS' },
  { id: 'transfer', labelId: 'Transfer', labelEn: 'Transfer' },
];

export function TransactionExportModal({
  initialPeriod = 'all',
  initialCustomStartDate = '',
  initialCustomEndDate = '',
  initialTypeFilter = 'all',
  initialPaymentFilter = 'all',
  initialSearchQuery = '',
  realtimeVersion = 0,
  canExport = true,
  onRunExport,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [period, setPeriod] = useState(initialPeriod || 'all');
  const [customStartDate, setCustomStartDate] = useState(initialCustomStartDate || '');
  const [customEndDate, setCustomEndDate] = useState(initialCustomEndDate || '');
  const [typeFilter, setTypeFilter] = useState(
    initialTypeFilter === 'income' ? initialTypeFilter : 'all',
  );
  const [paymentFilter, setPaymentFilter] = useState(
    initialPaymentFilter === 'cash' ||
      initialPaymentFilter === 'qris' ||
      initialPaymentFilter === 'transfer'
      ? initialPaymentFilter
      : 'all',
  );

  const dateRangeValidation = useMemo(() => {
    if (period !== 'custom') return { isValid: true, message: '' };
    return validateCustomDateRange(customStartDate, customEndDate, lang);
  }, [period, customStartDate, customEndDate, lang]);

  const queryKey = `${period}|${period === 'custom' ? customStartDate : ''}|${period === 'custom' ? customEndDate : ''}|${typeFilter}|${paymentFilter}|${initialSearchQuery}|${realtimeVersion}`;
  const reqIdRef = useRef(0);
  const [previewState, setPreviewState] = useState({
    doneKey: '',
    data: null,
    error: '',
  });
  const [exportingFormat, setExportingFormat] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (period === 'custom' && !dateRangeValidation.isValid) {
      return undefined;
    }

    let active = true;
    const reqId = ++reqIdRef.current;
    const snapshotKey = queryKey;

    fetchCompletedTransactionExportPreview({
      period,
      customStartDate,
      customEndDate,
      typeFilter,
      paymentFilter,
      searchQuery: initialSearchQuery,
    })
      .then((res) => {
        if (!active || reqId !== reqIdRef.current) return;
        setPreviewState({
          doneKey: snapshotKey,
          data: res,
          error: '',
        });
      })
      .catch((err) => {
        if (!active || reqId !== reqIdRef.current) return;
        setPreviewState((prev) => ({
          doneKey: snapshotKey,
          data: prev.data,
          error: translateErrorMessage(err, {
            fallback: 'Gagal memuat ringkasan data ekspor.',
            context: 'Transaction Export Preview',
          }),
        }));
      });

    return () => {
      active = false;
    };
  }, [
    period,
    customStartDate,
    customEndDate,
    typeFilter,
    paymentFilter,
    initialSearchQuery,
    queryKey,
    dateRangeValidation.isValid,
  ]);

  const isLoadingPreview =
    dateRangeValidation.isValid && previewState.doneKey !== queryKey;

  const activePeriodLabel = useMemo(
    () =>
      resolvePeriodDisplayLabel({
        period,
        customStartDate,
        customEndDate,
        lang,
      }),
    [period, customStartDate, customEndDate, lang],
  );

  const previewCount = previewState.data?.count ?? 0;
  const previewIncomeTotal = previewState.data?.incomeTotal ?? 0;
  const previewExpenseTotal = previewState.data?.expenseTotal ?? 0;
  const isEmptyData =
    !isLoadingPreview && dateRangeValidation.isValid && previewCount === 0;

  const previewText = useMemo(() => {
    if (!dateRangeValidation.isValid) {
      return dateRangeValidation.message;
    }
    if (isLoadingPreview && !previewState.data) {
      return isId ? 'Menghitung data transaksi...' : 'Summarizing transactions...';
    }
    if (isEmptyData) {
      return isId
        ? 'Belum ada transaksi pada filter ini'
        : 'No transactions matching this filter';
    }
    const countLabel = `${formatThousandDots(previewCount, true)} ${
      isId ? 'transaksi' : 'transactions'
    }`;
    if (typeFilter === 'income') {
      return `${countLabel} \u2022 ${isId ? 'Pendapatan' : 'Revenue'} ${formatRupiah(previewIncomeTotal)}`;
    }
    if (typeFilter === 'expense') {
      return `${countLabel} \u2022 ${isId ? 'Pengeluaran' : 'Expenses'} ${formatRupiah(previewExpenseTotal)}`;
    }
    return `${countLabel} \u2022 ${isId ? 'Pendapatan' : 'Revenue'} ${formatRupiah(previewIncomeTotal)} \u2022 ${isId ? 'Pengeluaran' : 'Expenses'} ${formatRupiah(previewExpenseTotal)}`;
  }, [
    dateRangeValidation.isValid,
    dateRangeValidation.message,
    isLoadingPreview,
    previewState.data,
    isEmptyData,
    isId,
    typeFilter,
    previewIncomeTotal,
    previewExpenseTotal,
    previewCount,
  ]);

  const disableDownload =
    !canExport ||
    !dateRangeValidation.isValid ||
    Boolean(exportingFormat) ||
    isEmptyData;

  const handleDownload = async (format) => {
    if (disableDownload || !onRunExport) return;
    setActionError('');
    setExportingFormat(format);
    try {
      await onRunExport({
        format,
        period,
        customStartDate,
        customEndDate,
        periodLabel: activePeriodLabel,
        typeFilter,
        paymentFilter,
      });
    } catch (err) {
      setActionError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyiapkan file ekspor.',
          context: 'Transaction Export Download',
        }),
      );
    } finally {
      setExportingFormat('');
    }
  };

  return (
    <HistoryModalShell
      titleId="tx-export-modal-title"
      title={isId ? 'Ekspor Data' : 'Export Data'}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="min-w-0 space-y-4">
        {/* Periode */}
        <div className="min-w-0">
          <span className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Periode' : 'Period'}
          </span>
          <PeriodDropdown
            variant="inline"
            buttonId="tx-export-period-btn"
            period={period}
            onChangePeriod={(val) => {
              setPeriod(val);
              setActionError('');
            }}
            customStartDate={customStartDate}
            onChangeCustomStartDate={(val) => {
              setCustomStartDate(val);
              setActionError('');
            }}
            customEndDate={customEndDate}
            onChangeCustomEndDate={(val) => {
              setCustomEndDate(val);
              setActionError('');
            }}
            dateRangeError={
              period === 'custom' && !dateRangeValidation.isValid
                ? dateRangeValidation.message
                : ''
            }
            lang={lang}
          />
        </div>

        {/* Kategori */}
        <div className="min-w-0">
          <span className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Kategori' : 'Category'}
          </span>
          <div
            role="group"
            aria-label={isId ? 'Kategori transaksi' : 'Transaction category'}
            className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
          >
            {EXPORT_CATEGORY_OPTIONS.map((opt) => {
              const active = typeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(opt.id);
                    setActionError('');
                  }}
                  aria-pressed={active}
                  className={`min-h-[36px] min-w-0 rounded-xl px-1.5 text-[11px] font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] sm:px-2.5 sm:text-xs ${
                    active
                      ? 'bg-[var(--app-primary)] text-white shadow-xs'
                      : 'text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {isId ? opt.labelId : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pembayaran */}
        <div className="min-w-0">
          <span className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Pembayaran' : 'Payment'}
          </span>
          <div
            role="group"
            aria-label={isId ? 'Metode pembayaran' : 'Payment method'}
            className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
          >
            {EXPORT_PAYMENT_OPTIONS.map((opt) => {
              const active = paymentFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPaymentFilter(opt.id);
                    setActionError('');
                  }}
                  aria-pressed={active}
                  className={`min-h-[36px] min-w-0 rounded-xl px-1.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] sm:px-2 sm:text-xs ${
                    active
                      ? 'bg-[var(--app-primary)] text-white shadow-xs'
                      : 'text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)] hover:text-[var(--app-text-primary)]'
                  }`}
                >
                  {isId ? opt.labelId : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ringkasan Data (Realtime) */}
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
            isEmptyData || !dateRangeValidation.isValid
              ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
              : 'border-[var(--app-primary-border)] bg-[var(--app-primary-soft)] text-[var(--app-primary-text)]'
          }`}
        >
          {isLoadingPreview ? (
            <Loader2
              className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-85"
              aria-hidden="true"
            />
          )}
          <p className="min-w-0 flex-1 break-words font-semibold leading-relaxed tabular-nums">
            {exportingFormat
              ? isId
                ? 'Menyiapkan data...'
                : 'Preparing data...'
              : previewText}
          </p>
        </div>

        {(actionError || previewState.error) && (
          <p
            role="alert"
            className="text-xs font-semibold text-[var(--app-danger-text)]"
          >
            {actionError || previewState.error}
          </p>
        )}

        {/* Unduh (3 Tombol Sejajar) */}
        <div className="border-t border-[var(--app-divider)] pt-3">
          <p className="mb-2 text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Unduh' : 'Download'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={disableDownload}
              onClick={() => void handleDownload('pdf')}
              className="flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-2xl bg-[var(--app-primary)] px-3 py-2 text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === 'pdf' ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate text-xs font-extrabold">
                {exportingFormat === 'pdf'
                  ? isId
                    ? 'Menyiapkan...'
                    : 'Preparing...'
                  : 'PDF'}
              </span>
            </button>

            <button
              type="button"
              disabled={disableDownload}
              onClick={() => void handleDownload('xlsx')}
              className="flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === 'xlsx' ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[var(--app-success-text)]"
                  aria-hidden="true"
                />
              ) : (
                <FileSpreadsheet
                  className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
                  aria-hidden="true"
                />
              )}
              <span className="truncate text-xs font-extrabold">
                {exportingFormat === 'xlsx'
                  ? isId
                    ? 'Menyiapkan...'
                    : 'Preparing...'
                  : 'Excel'}
              </span>
            </button>

            <button
              type="button"
              disabled={disableDownload}
              onClick={() => void handleDownload('csv')}
              className="flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exportingFormat === 'csv' ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[var(--app-text-secondary)]"
                  aria-hidden="true"
                />
              ) : (
                <FileText
                  className="h-4 w-4 shrink-0 text-[var(--app-text-secondary)]"
                  aria-hidden="true"
                />
              )}
              <span className="truncate text-xs font-extrabold">
                {exportingFormat === 'csv'
                  ? isId
                    ? 'Menyiapkan...'
                    : 'Preparing...'
                  : 'CSV'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </HistoryModalShell>
  );
}
