import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  Building2,
  Clock,
  CreditCard,
  FileText,
  History,
  Loader2,
  Pencil,
  Printer,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
} from '../../constants/transactionData';
import { getCategoriesForType } from '../../services/transactionService';
import { getOutletSettings } from '../../services/outletSettingsService';
import {
  formatRupiah,
  formatSignedRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import { resolvePaymentMethodInfo } from '../../utils/transactionFilters';
import {
  formatWibDateTimeDisplay,
  toWibDateTimeLocalValue,
  validateTransactionForm,
} from '../../utils/transactionValidation';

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
        className={`anim-modal-in relative z-10 w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6`}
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
  categoriesMap,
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

  const catObj = categoriesMap[transaction.category];
  const categoryLabel = catObj
    ? isId
      ? catObj.labelId
      : catObj.labelEn
    : isId
      ? transaction.categoryBadgeId || transaction.category
      : transaction.categoryBadgeEn || transaction.category;

  const paymentInfo = resolvePaymentMethodInfo(transaction);
  const accountObj = NON_CASH_ACCOUNTS.find(
    (acc) => acc.id === transaction.paymentAccountId,
  );
  const paymentAccountDisplay =
    transaction.paymentMethod === 'cash'
      ? isId
        ? 'Laci Kasir Fisik (Kas Toko)'
        : 'Physical Cashier Drawer'
      : accountObj
        ? isId
          ? accountObj.labelId
          : accountObj.labelEn
        : isId
          ? paymentInfo.labelId
          : paymentInfo.labelEn;

  const statusLabel = isCancelled
    ? copy.statusCancelled
    : transaction.status === 'pending'
      ? copy.statusPending
      : copy.statusCompleted;

  const auditEntries =
    Array.isArray(transaction.auditTrail) && transaction.auditTrail.length > 0
      ? transaction.auditTrail
      : [
          {
            action: 'created',
            actor:
              transaction.cashierName ||
              (isId ? 'Kasir Gerai' : 'Outlet Cashier'),
            at: transaction.createdAt || transaction.transactionDate,
            noteId: 'Transaksi dicatat pada buku kas.',
            noteEn: 'Transaction recorded in ledger.',
          },
        ];

  return (
    <HistoryModalShell
      titleId="trx-history-detail-title"
      title={copy.detailModalTitle}
      subtitle={`${
        transaction.invoiceNumber ||
        transaction.transactionCode ||
        transaction.receiptNumber ||
        transaction.id
      } • ${formatWibDateTimeDisplay(
        transaction.transactionDate || transaction.createdAt,
        lang,
      )}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Cancelled / Void Alert Banner */}
        {isCancelled && (
          <div
            role="status"
            className="rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3.5 text-xs text-[var(--app-danger-text)]"
          >
            <p className="flex items-center gap-1.5 font-extrabold">
              <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.voidedBannerTitle}</span>
            </p>
            <p className="mt-1 leading-relaxed">
              {isId ? 'Alasan:' : 'Reason:'}{' '}
              <span className="font-semibold">
                {transaction.voidReason || '-'}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] opacity-90">
              {isId ? 'Dibatalkan oleh' : 'Voided by'}{' '}
              {transaction.voidedBy || '-'} •{' '}
              {formatWibDateTimeDisplay(
                transaction.voidedAt || transaction.updatedAt,
                lang,
              )}
            </p>
          </div>
        )}

        {/* Section 2: Financial Summary Hero */}
        <section
          aria-label={copy.sectionFinancialInfo}
          className={`rounded-2xl border p-4 ${
            isCancelled
              ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]'
              : isExpense
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)]'
                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
                {copy.sectionFinancialInfo}
              </p>
              <p
                className={`mt-1 text-2xl font-extrabold tabular-nums ${
                  isCancelled
                    ? 'line-through text-[var(--app-text-muted)]'
                    : isExpense
                      ? 'text-[var(--app-danger-text)]'
                      : 'text-[var(--app-success-text)]'
                }`}
              >
                {formatSignedRupiah(
                  transaction.amount,
                  transaction.type,
                  true,
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  isExpense
                    ? 'border-[var(--app-danger-border)] bg-[var(--app-card-bg)] text-[var(--app-danger-text)]'
                    : 'border-[var(--app-success-border)] bg-[var(--app-card-bg)] text-[var(--app-success-text)]'
                }`}
              >
                {isExpense ? (
                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{isExpense ? copy.expenseLabel : copy.incomeLabel}</span>
              </span>

              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  isCancelled
                    ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                    : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)]'
                }`}
              >
                {statusLabel}
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-xs font-semibold text-[var(--app-text-primary)]">
            {isId ? 'Kategori:' : 'Category:'} {categoryLabel}
          </p>
        </section>

        {/* Section 1: Transaction Information */}
        <section
          aria-label={copy.sectionTransactionInfo}
          className="rounded-2xl border border-[var(--app-border)] p-4"
        >
          <h4 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.sectionTransactionInfo}</span>
          </h4>
          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Nomor Transaksi' : 'Transaction No.'}
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                {transaction.invoiceNumber ||
                  transaction.transactionCode ||
                  transaction.receiptNumber ||
                  transaction.id}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Status Pembukuan' : 'Ledger Status'}
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                {statusLabel}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Deskripsi Transaksi' : 'Description'}
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                {transaction.description}
              </dd>
            </div>
            {transaction.type === 'income' && (
              <div className="sm:col-span-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] font-bold text-[var(--app-text-secondary)]">
                  <span>
                    {isId ? 'Rincian Pajak Tersimpan (Snapshot)' : 'Tax Snapshot'}
                  </span>
                  <span>
                    {transaction.taxSchemeApplied || 'PB1'} • {transaction.taxRateApplied ?? 0}% ({transaction.taxPriceMode === 'inclusive' ? (isId ? 'Inklusif' : 'Inclusive') : (isId ? 'Eksklusif' : 'Exclusive')})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-[11px] text-[var(--app-text-muted)]">Subtotal</span>
                    <p className="font-bold text-[var(--app-text-primary)] tabular-nums">
                      {formatRupiah(transaction.subtotalAmount ?? transaction.amount, true)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[var(--app-text-muted)]">Service</span>
                    <p className="font-bold text-[var(--app-text-primary)] tabular-nums">
                      {formatRupiah(transaction.serviceChargeAmount || 0, true)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[var(--app-text-muted)]">{isId ? 'Pajak' : 'Tax'}</span>
                    <p className="font-bold text-[var(--app-text-primary)] tabular-nums">
                      {formatRupiah(transaction.taxAmount || 0, true)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[var(--app-text-muted)]">{isId ? 'Total' : 'Total'}</span>
                    <p className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
                      {formatRupiah(transaction.totalAmount ?? transaction.amount, true)}
                    </p>
                  </div>
                </div>
              </div>
            )}
            <div>
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Pelanggan / Rekanan' : 'Customer / Vendor'}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
                {transaction.customerName || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Tanggal & Waktu (WIB)' : 'Date & Time (WIB)'}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)] tabular-nums">
                {formatWibDateTimeDisplay(
                  transaction.transactionDate || transaction.createdAt,
                  lang,
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--app-text-secondary)]">
                {isId ? 'Catatan Tambahan' : 'Additional Notes'}
              </dt>
              <dd className="mt-0.5 leading-relaxed text-[var(--app-text-secondary)]">
                {transaction.notes?.trim() || (isId ? 'Tidak ada catatan.' : 'No additional notes.')}
              </dd>
            </div>
          </dl>
        </section>

        {/* Section 3 & 4: Payment & Cashier/Outlet Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section
            aria-label={copy.sectionPaymentInfo}
            className="rounded-2xl border border-[var(--app-border)] p-4"
          >
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.sectionPaymentInfo}</span>
            </h4>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-[var(--app-text-secondary)]">
                  {isId ? 'Metode Pembayaran' : 'Payment Method'}
                </dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                  {isId ? paymentInfo.labelId : paymentInfo.labelEn}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-secondary)]">
                  {isId ? 'Akun / Kanal Kas' : 'Payment Account'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
                  {paymentAccountDisplay}
                </dd>
              </div>
              {transaction.paymentMethod === 'non_cash' && (
                <>
                  <div>
                    <dt className="text-[var(--app-text-secondary)]">
                      {isId ? 'Referensi Pembayaran' : 'Payment Reference'}
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-[var(--app-text-primary)]">
                      {transaction.paymentReference || transaction.receiptNumber || transaction.id}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--app-text-secondary)]">
                      {isId ? 'Status Pembayaran & Settlement' : 'Payment & Settlement Status'}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
                      {transaction.paymentStatus === 'pending'
                        ? isId
                          ? 'Menunggu Pembayaran'
                          : 'Pending Payment'
                        : isId
                          ? 'Terkonfirmasi'
                          : 'Confirmed'}{' '}
                      •{' '}
                      {transaction.settlementStatus === 'pending_settlement'
                        ? isId
                          ? 'Menunggu Settlement'
                          : 'Pending Settlement'
                        : isId
                          ? 'Tersalurkan'
                          : 'Settled'}
                      {transaction.paymentDestinationLabel
                        ? ` (${transaction.paymentDestinationLabel})`
                        : ''}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>

          <section
            aria-label={copy.sectionCashierOutlet}
            className="rounded-2xl border border-[var(--app-border)] p-4"
          >
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.sectionCashierOutlet}</span>
            </h4>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-[var(--app-text-secondary)]">
                  {isId ? 'Nama Kasir' : 'Cashier Name'}
                </dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-bold text-[var(--app-text-primary)]">
                  <UserCheck className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                  <span>
                    {transaction.cashierName ||
                      (isId ? 'Tidak Tercatat' : 'Unrecorded')}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[var(--app-text-secondary)]">
                  {isId ? 'Nama Outlet' : 'Outlet Name'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)]">
                  {transaction.outletName || OUTLET_CASHIER_SESSION.outletName}
                </dd>
              </div>
              {getOutletSettings()?.npwpd && (
                <div>
                  <dt className="text-[var(--app-text-secondary)]">NPWPD Gerai</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--app-text-primary)] tabular-nums">
                    {getOutletSettings().npwpd}
                  </dd>
                </div>
              )}
              <div className="grid grid-cols-1 gap-1 pt-1 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                <span>
                  {isId ? 'Dibuat:' : 'Created:'}{' '}
                  {formatWibDateTimeDisplay(
                    transaction.createdAt || transaction.transactionDate,
                    lang,
                  )}
                </span>
                <span>
                  {isId ? 'Diperbarui:' : 'Updated:'}{' '}
                  {formatWibDateTimeDisplay(
                    transaction.updatedAt ||
                      transaction.createdAt ||
                      transaction.transactionDate,
                    lang,
                  )}
                </span>
              </div>
            </dl>
          </section>
        </div>

        {/* Section 5: Audit Trail */}
        <section
          aria-label={copy.sectionAuditTrail}
          className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.sectionAuditTrail}</span>
            </h4>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--app-text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
              <span>
                {isId
                  ? 'Log audit lokal (tersimpan di perangkat)'
                  : 'Local audit trail (saved on device)'}
              </span>
            </span>
          </div>

          <ul className="space-y-2.5">
            {auditEntries.map((entry, idx) => (
              <li
                key={`${entry.action}-${entry.at}-${idx}`}
                className="flex items-start gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2.5 text-xs"
              >
                <Clock
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[var(--app-text-primary)]">
                    {isId ? entry.noteId : entry.noteEn}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                    {entry.actor} • {formatWibDateTimeDisplay(entry.at, lang)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Action Buttons Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {permissions?.canVoidTransaction && !isCancelled && (
              <button
                type="button"
                onClick={() => onVoid(transaction)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-danger-text)] transition-colors hover:opacity-90"
              >
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.actionVoid}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
            >
              {copy.closeBtn}
            </button>

            <button
              type="button"
              onClick={() => onPrintReceipt(transaction)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.actionPrintReceipt}</span>
            </button>

            {permissions?.canEditTransaction && !isCancelled && (
              <button
                type="button"
                onClick={() => onEdit(transaction)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Edit Transaksi' : 'Edit'}</span>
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
    category: transaction?.category || 'food_sales',
    description: transaction?.description || '',
    paymentMethod: transaction?.paymentMethod || 'cash',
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
        err?.message ||
          (isId
            ? 'Gagal menyimpan perubahan transaksi.'
            : 'Unable to save transaction updates.'),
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
            {isId ? 'Jenis Arus Kas' : 'Cash Flow Type'}
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'income', label: copy.incomeLabel },
              { id: 'expense', label: copy.expenseLabel },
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
                formState.paymentMethod === 'cash'
                  ? 'cash'
                  : formState.paymentAccountId || 'ACC-BCA-8821'
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'cash') {
                  setFormState((prev) => ({
                    ...prev,
                    paymentMethod: 'cash',
                    paymentAccountId: null,
                  }));
                } else {
                  setFormState((prev) => ({
                    ...prev,
                    paymentMethod: 'non_cash',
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
              <option value="cash">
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
        err?.message ||
          (isId
            ? 'Gagal membatalkan transaksi.'
            : 'Unable to void transaction.'),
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
