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
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-extrabold text-slate-900 dark:text-white sm:text-lg"
            >
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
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
      subtitle={`${transaction.id} • ${formatWibDateTimeDisplay(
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
            className="rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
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
              ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60'
              : isExpense
                ? 'border-rose-200/80 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/25'
                : 'border-emerald-200/80 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/25'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {copy.sectionFinancialInfo}
              </p>
              <p
                className={`mt-1 text-2xl font-extrabold tabular-nums ${
                  isCancelled
                    ? 'line-through text-slate-500 dark:text-slate-400'
                    : isExpense
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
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
                    ? 'border-rose-200 bg-white text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/70 dark:text-rose-300'
                    : 'border-emerald-200 bg-white text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/70 dark:text-emerald-300'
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
                    ? 'border-rose-200 bg-rose-100 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/70 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {statusLabel}
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            {isId ? 'Kategori:' : 'Category:'} {categoryLabel}
          </p>
        </section>

        {/* Section 1: Transaction Information */}
        <section
          aria-label={copy.sectionTransactionInfo}
          className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800"
        >
          <h4 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.sectionTransactionInfo}</span>
          </h4>
          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">
                {isId ? 'Nomor Transaksi' : 'Transaction ID'}
              </dt>
              <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
                {transaction.id}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">
                {isId ? 'Nomor Nota' : 'Receipt Number'}
              </dt>
              <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
                {transaction.receiptNumber || '-'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">
                {isId ? 'Deskripsi Transaksi' : 'Description'}
              </dt>
              <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
                {transaction.description}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">
                {isId ? 'Pelanggan / Rekanan' : 'Customer / Vendor'}
              </dt>
              <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                {transaction.customerName || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">
                {isId ? 'Tanggal & Waktu (WIB)' : 'Date & Time (WIB)'}
              </dt>
              <dd className="mt-0.5 font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                {formatWibDateTimeDisplay(
                  transaction.transactionDate || transaction.createdAt,
                  lang,
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">
                {isId ? 'Catatan Tambahan' : 'Additional Notes'}
              </dt>
              <dd className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-300">
                {transaction.notes?.trim() || (isId ? 'Tidak ada catatan.' : 'No additional notes.')}
              </dd>
            </div>
          </dl>
        </section>

        {/* Section 3 & 4: Payment & Cashier/Outlet Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section
            aria-label={copy.sectionPaymentInfo}
            className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800"
          >
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.sectionPaymentInfo}</span>
            </h4>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Metode Pembayaran' : 'Payment Method'}
                </dt>
                <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
                  {isId ? paymentInfo.labelId : paymentInfo.labelEn}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Akun / Kanal Kas' : 'Payment Account'}
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {paymentAccountDisplay}
                </dd>
              </div>
              {transaction.paymentMethod === 'non_cash' && (
                <>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Referensi Pembayaran' : 'Payment Reference'}
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-slate-900 dark:text-white">
                      {transaction.paymentReference || transaction.receiptNumber || transaction.id}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Status Pembayaran & Settlement' : 'Payment & Settlement Status'}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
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
            className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800"
          >
            <h4 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.sectionCashierOutlet}</span>
            </h4>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Nama Kasir' : 'Cashier Name'}
                </dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <UserCheck className="h-3.5 w-3.5 text-[#C24615] dark:text-orange-300" aria-hidden="true" />
                  <span>
                    {transaction.cashierName ||
                      (isId ? 'Tidak Tercatat' : 'Unrecorded')}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {isId ? 'Nama Outlet' : 'Outlet Name'}
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {transaction.outletName || OUTLET_CASHIER_SESSION.outletName}
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 pt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
          className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.sectionAuditTrail}</span>
            </h4>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C24615] dark:text-orange-400" aria-hidden="true" />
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
                className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-[#151B28]"
              >
                <Clock
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {isId ? entry.noteId : entry.noteEn}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    {entry.actor} • {formatWibDateTimeDisplay(entry.at, lang)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Action Buttons Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {permissions?.canVoidTransaction && !isCancelled && (
              <button
                type="button"
                onClick={() => onVoid(transaction)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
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
              className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copy.closeBtn}
            </button>

            <button
              type="button"
              onClick={() => onPrintReceipt(transaction)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.actionPrintReceipt}</span>
            </button>

            {permissions?.canEditTransaction && !isCancelled && (
              <button
                type="button"
                onClick={() => onEdit(transaction)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#D9531E]"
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
    outletId: transaction?.outletId || OUTLET_CASHIER_SESSION.outletId,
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
      subtitle={`${transaction.id} • ${
        isId ? 'Perubahan tercatat di audit trail' : 'Changes logged in audit trail'
      }`}
      onClose={isSaving ? () => {} : onClose}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {submitError}
          </div>
        )}

        {/* Flow Type */}
        <div>
          <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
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
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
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
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Nominal (IDR)' : 'Amount (IDR)'}
            </label>
            <div
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border bg-[#F8FAFC] px-3 dark:bg-slate-900/70 ${
                errors.amount
                  ? 'border-rose-500'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className="text-xs font-bold text-slate-500">Rp</span>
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
                className="w-full min-w-0 bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none tabular-nums dark:text-white"
              />
            </div>
            {errors.amount && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                {errors.amount}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-trx-date"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              className={`h-[44px] w-full rounded-xl border bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 tabular-nums focus:outline-none dark:bg-slate-900/70 dark:text-white ${
                errors.transactionDate
                  ? 'border-rose-500'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {errors.transactionDate && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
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
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              className="h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
            >
              {categoriesForType.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isId ? cat.labelId : cat.labelEn}
                </option>
              ))}
            </select>
            {errors.category && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                {errors.category}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-trx-payment"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Metode Pembayaran' : 'Payment Method'}
            </label>
            <select
              id="edit-trx-payment"
              value={
                formState.paymentMethod === 'cash'
                  ? 'cash'
                  : formState.paymentAccountId || 'ACC-QRIS-BCA'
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
              className="h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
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
            className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
            className={`h-[44px] w-full rounded-xl border bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 focus:outline-none dark:bg-slate-900/70 dark:text-white ${
              errors.description
                ? 'border-rose-500'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          />
          {errors.description && (
            <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
              {errors.description}
            </p>
          )}
        </div>

        {/* Receipt & Customer */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="edit-trx-receipt"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              className={`h-[44px] w-full rounded-xl border bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 tabular-nums focus:outline-none dark:bg-slate-900/70 dark:text-white ${
                errors.receiptNumber
                  ? 'border-rose-500'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {errors.receiptNumber && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                {errors.receiptNumber}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-trx-customer"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              className="h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="edit-trx-notes"
            className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
          />
          {errors.notes && (
            <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
              {errors.notes}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-65"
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
      subtitle={`${transaction.id} • ${transaction.description}`}
      onClose={isSubmitting ? () => {} : onClose}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300"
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
          <p className="mb-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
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
                    ? 'border-rose-500 bg-rose-50 text-rose-800 dark:border-rose-500/60 dark:bg-rose-950/60 dark:text-rose-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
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
            className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            {isId ? 'Alasan Pembatalan' : 'Void Reason'}{' '}
            <span className="text-rose-600">*</span>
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
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
          />
          {error && (
            <p
              role="alert"
              className="mt-1 text-xs font-semibold text-rose-700 dark:text-rose-400"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isId ? 'Kembali' : 'Back'}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-65"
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
