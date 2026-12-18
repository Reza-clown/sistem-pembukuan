import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  BookmarkPlus,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Loader2,
  MessageSquare,
  Minus,
  Percent,
  Plus,
  Printer,
  QrCode,
  ShoppingCart,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  NON_CASH_ACCOUNTS,
  SALES_CHANNELS,
} from '../../constants/transactionData';
import { getCategoryIcon } from '../../utils/categoryIcons';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import { getCustomerTypeBadgeMeta } from '../../services/customerService';

const POS_PAYMENT_CARDS = [
  { id: 'QRIS', labelId: 'QRIS', labelEn: 'QRIS', Icon: QrCode },
  { id: 'Tunai', labelId: 'Tunai', labelEn: 'Cash', Icon: Banknote },
  { id: 'Transfer', labelId: 'Transfer', labelEn: 'Transfer', Icon: CreditCard },
];

function buildCashQuickPicks(totalTagihan, isId = true) {
  const total = Math.max(0, Math.round(Number(totalTagihan) || 0));
  if (total <= 0) return [];

  const picks = [
    {
      id: 'exact',
      label: isId ? 'Uang Pas' : 'Exact',
      amount: total,
      isExact: true,
    },
  ];

  const steps = [5000, 10000, 20000, 50000, 100000];
  const candidateSet = new Set();

  for (const step of steps) {
    const rounded = Math.ceil((total + 1) / step) * step;
    if (rounded > total) {
      candidateSet.add(rounded);
    }
  }

  const standardNotes = [10000, 20000, 50000, 100000, 150000, 200000, 500000, 1000000];
  for (const note of standardNotes) {
    if (note > total) {
      candidateSet.add(note);
    }
  }

  const sortedExtras = Array.from(candidateSet)
    .sort((a, b) => a - b)
    .slice(0, 4);

  for (const amt of sortedExtras) {
    picks.push({
      id: `note-${amt}`,
      label: formatRupiah(amt, true),
      amount: amt,
      isExact: false,
    });
  }

  return picks;
}

export default function PosCurrentOrderPanel({
  cartItems = [],
  onUpdateItemQty,
  onUpdateItemNote,
  onRemoveItem,
  posOptions,
  onChangePosOptions,
  discountState,
  onChangeDiscountState,
  discountSummary,
  draftsCount = 0,
  activeDraftId = null,
  onOpenDraftsModal,
  onOpenCustomerModal,
  onResetCustomer,
  onSaveDraft,
  onRequestCancelOrder,
  onSubmitOrder,
  isSubmitting = false,
  isSavingDraft = false,
  submitError = '',
  onClearSubmitError,
  validationErrors = {},
  onClearValidationError,
  variant = 'panel',
  lang = 'ID',
  copy,
}) {
  const isId = lang === 'ID';
  const isSheet = variant === 'sheet';
  const [failedImageUrls, setFailedImageUrls] = useState(() => new Set());
  const [expandedNoteIds, setExpandedNoteIds] = useState(() => new Set());

  const openItemNoteEditor = (productId) => {
    if (!productId) return;
    setExpandedNoteIds((prev) => {
      if (prev.has(productId)) return prev;
      const next = new Set(prev);
      next.add(productId);
      return next;
    });
  };

  const markImageFailed = (url) => {
    if (!url) return;
    setFailedImageUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  const totalItemQty = cartItems.reduce(
    (sum, item) => sum + Math.max(0, Math.round(Number(item.qty) || 0)),
    0,
  );

  const hasOrderContent = Boolean(
    cartItems.length > 0 ||
      discountSummary.discountAmount > 0 ||
      String(posOptions.customerName || '').trim() ||
      String(posOptions.notes || '').trim() ||
      String(posOptions.receiptNumber || '').trim() ||
      String(posOptions.paymentReference || '').trim() ||
      activeDraftId,
  );

  const activeChannel = posOptions.channel || 'Toko Fisik';
  const activePaymentMethod =
    posOptions.paymentMethod === 'QRIS' ||
    posOptions.paymentMethod === 'Transfer' ||
    posOptions.paymentMethod === 'Tunai'
      ? posOptions.paymentMethod
      : 'Tunai';

  const isCash = activePaymentMethod === 'Tunai';
  const isQris = activePaymentMethod === 'QRIS';
  const isTransfer = activePaymentMethod === 'Transfer';

  const finalTotal = Math.max(0, Math.round(Number(discountSummary.finalTotal) || 0));

  const hasManualCashInput =
    !posOptions.cashExactMode &&
    posOptions.cashAmountPaid !== '' &&
    posOptions.cashAmountPaid !== null &&
    posOptions.cashAmountPaid !== undefined;
  const isUsingExactCash = isCash && !hasManualCashInput;

  const cashAmountPaid = useMemo(() => {
    if (!isCash) return finalTotal;
    if (isUsingExactCash) return finalTotal;
    return Math.max(0, Math.round(Number(posOptions.cashAmountPaid) || 0));
  }, [isCash, isUsingExactCash, finalTotal, posOptions.cashAmountPaid]);

  const effectiveAmountPaid = isCash ? cashAmountPaid : finalTotal;
  const cashDifference = effectiveAmountPaid - finalTotal;
  const isCashSufficient = !isCash || cartItems.length === 0 || cashAmountPaid >= finalTotal;
  const changeAmount = Math.max(0, cashDifference);
  const shortfallAmount = Math.max(0, finalTotal - effectiveAmountPaid);

  const cashQuickPicks = useMemo(
    () => (isCash ? buildCashQuickPicks(finalTotal, isId) : []),
    [isCash, finalTotal, isId],
  );

  const isTransferValid = !isTransfer || Boolean(posOptions.paymentAccountId);
  const canPayAndPrint =
    !isSubmitting &&
    !isSavingDraft &&
    cartItems.length > 0 &&
    isTransferValid &&
    isCashSufficient &&
    !discountSummary.hasDiscountLimitError;

  const canHoldDraft =
    !isSubmitting &&
    !isSavingDraft &&
    cartItems.length > 0 &&
    !discountSummary.hasDiscountLimitError;

  const handleChannelSelect = (channelId) => {
    const meta = SALES_CHANNELS.find((ch) => ch.id === channelId);
    const nextMethod = meta?.defaultPaymentMethod || activePaymentMethod;
    const nextAccountId =
      nextMethod === 'Transfer'
        ? posOptions.paymentAccountId || 'ACC-BCA-8821'
        : null;

    onChangePosOptions({
      channel: channelId,
      paymentMethod: nextMethod,
      paymentAccountId: nextAccountId,
      paymentStatus: 'Lunas',
    });
    if (onClearValidationError) {
      onClearValidationError('paymentAccountId');
    }
  };

  const handleMethodSelect = (methodId) => {
    onChangePosOptions({
      paymentMethod: methodId,
      paymentAccountId:
        methodId === 'Transfer'
          ? posOptions.paymentAccountId || 'ACC-BCA-8821'
          : null,
      paymentStatus: 'Lunas',
    });
    if (onClearValidationError) {
      onClearValidationError('paymentAccountId');
    }
  };

  const handleCashInputChange = (rawText) => {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      onChangePosOptions({
        cashExactMode: true,
        cashAmountPaid: '',
      });
      return;
    }
    const parsed = parseRupiahInput(trimmed);
    onChangePosOptions({
      cashExactMode: false,
      cashAmountPaid: parsed,
    });
  };

  const handleQuickPickCash = (pick) => {
    if (pick.isExact) {
      onChangePosOptions({
        cashExactMode: true,
        cashAmountPaid: pick.amount,
      });
    } else {
      onChangePosOptions({
        cashExactMode: false,
        cashAmountPaid: pick.amount,
      });
    }
  };

  const handleDiscountModeSwitch = (nextMode) => {
    if (nextMode === discountSummary.activeMode) return;
    if (nextMode === 'percent') {
      const approxPct =
        discountSummary.subtotal > 0 && discountSummary.discountAmount > 0
          ? Math.round(
              ((discountSummary.discountAmount / discountSummary.subtotal) * 100) *
                100,
            ) / 100
          : 0;
      onChangeDiscountState({
        open: true,
        touchedManually: true,
        mode: 'percent',
        rawValue: approxPct > 0 ? String(approxPct) : '',
      });
    } else {
      onChangeDiscountState({
        open: true,
        touchedManually: true,
        mode: 'fixed',
        rawValue:
          discountSummary.discountAmount > 0
            ? String(discountSummary.discountAmount)
            : '',
      });
    }
  };

  const handleDiscountInputChange = (rawText) => {
    if (discountSummary.activeMode === 'percent') {
      const cleaned = String(rawText || '')
        .replace(/[^0-9.,]/g, '')
        .replace(/,/g, '.')
        .replace(/(\..*)\./g, '$1')
        .slice(0, 5);
      onChangeDiscountState({
        open: true,
        touchedManually: true,
        mode: 'percent',
        rawValue: cleaned,
      });
      return;
    }

    const parsedRupiah = parseRupiahInput(rawText);
    onChangeDiscountState({
      open: true,
      touchedManually: true,
      mode: 'fixed',
      rawValue: parsedRupiah > 0 ? String(parsedRupiah) : '',
    });
  };

  const handleRemoveDiscount = () => {
    onChangeDiscountState({
      open: false,
      touchedManually: true,
      mode: null,
      rawValue: '',
    });
  };

  const handlePrimaryCheckoutClick = () => {
    if (!canPayAndPrint) return;
    onSubmitOrder({ openReceiptOnSuccess: true });
  };

  const showDiscountBox =
    discountSummary.canUseDiscount &&
    (discountState.open || discountSummary.discountAmount > 0);

  const validationErrorList = Object.entries(validationErrors).filter(([, msg]) =>
    Boolean(msg),
  );

  const hasRegisteredCustomer = Boolean(posOptions.customerId);
  const rawCustName = posOptions.customerName?.trim() || '';
  const isDefaultWalkIn = /^walk-in\s+guest$/i.test(rawCustName);
  const customerTitle =
    rawCustName && !isDefaultWalkIn
      ? rawCustName
      : isId
        ? 'Pelanggan Umum'
        : 'General Customer';
  const customerBadgeMeta = hasRegisteredCustomer
    ? getCustomerTypeBadgeMeta(posOptions.customerType || 'Reguler', lang)
    : null;
  const customerSubtitle = hasRegisteredCustomer
    ? [
        posOptions.customerPhone?.trim() || posOptions.customerEmail?.trim() || '',
        posOptions.notes?.trim() || '',
        posOptions.receiptNumber?.trim() ? `#${posOptions.receiptNumber.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' • ')
    : [
        posOptions.notes?.trim() ||
          (!rawCustName || isDefaultWalkIn
            ? isId
              ? 'Tanpa akun'
              : 'No account'
            : ''),
        posOptions.receiptNumber?.trim() ? `#${posOptions.receiptNumber.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' • ');

  const WrapperTag = isSheet ? 'div' : 'section';
  const wrapperProps = isSheet
    ? { className: 'flex min-h-0 flex-1 flex-col overflow-hidden' }
    : {
        'aria-labelledby': 'pos-current-order-heading',
        className:
          'flex flex-col rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] shadow-[var(--app-shadow-card)] transition-colors',
      };

  return (
    <WrapperTag {...wrapperProps}>
      {/* 1. Header & Akses Draft (only for desktop panel; sheet renders its own sticky header) */}
      {!isSheet && (
      <div className="flex items-center justify-between gap-2 border-b border-[var(--tx-divider)] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]">
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2
                id="pos-current-order-heading"
                className="truncate text-sm font-extrabold tracking-tight text-[var(--tx-text-primary)] sm:text-base"
              >
                {isId ? 'Pesanan Baru' : 'New Order'}
              </h2>
              <span
                aria-label={
                  isId ? `${totalItemQty} item dipilih` : `${totalItemQty} items selected`
                }
                className={`inline-flex h-5 items-center justify-center rounded-full border px-2 text-[10px] font-extrabold tabular-nums ${
                  totalItemQty > 0
                    ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-muted)]'
                }`}
              >
                {totalItemQty} {isId ? 'Item' : 'Items'}
              </span>
            </div>
            {activeDraftId && (
              <p className="mt-0.5 text-[10px] font-bold text-[var(--tx-warning-text)]">
                {isId ? 'Melanjutkan Draft Tersimpan' : 'Resuming Saved Draft'}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDraftsModal}
          aria-label={
            isId
              ? `Buka daftar Draft Tersimpan (${draftsCount})`
              : `Open Saved Drafts (${draftsCount})`
          }
          className={`btn-press inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
            draftsCount > 0
              ? 'border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] text-[var(--tx-warning-text)] hover:opacity-90'
              : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/70 text-[var(--tx-text-secondary)] hover:border-[var(--tx-border-hover)] hover:text-[var(--tx-text-primary)]'
          }`}
        >
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isId ? 'Draft Tersimpan' : 'Drafts'}</span>
          {draftsCount > 0 && (
            <span className="inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-[var(--app-warning-solid)] px-1 text-[10px] font-extrabold text-white tabular-nums">
              {draftsCount}
            </span>
          )}
        </button>
      </div>
      )}

      {/* Main Scrollable Body */}
      <div
        className={
          isSheet
            ? 'min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3'
            : 'space-y-3.5 p-4 sm:px-5'
        }
      >
        {/* Submission or Validation Error Alert */}
        {(submitError || validationErrorList.length > 0) && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] p-3 text-xs font-semibold text-[var(--tx-danger-text)]"
          >
            <div className="flex min-w-0 items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-0.5">
                {submitError && <p>{submitError}</p>}
                {validationErrorList.map(([field, msg]) => (
                  <p key={field}>{msg}</p>
                ))}
              </div>
            </div>
            {submitError && onClearSubmitError && (
              <button
                type="button"
                onClick={onClearSubmitError}
                aria-label={isId ? 'Tutup pesan error' : 'Dismiss error'}
                className="rounded-lg p-0.5 hover:bg-[var(--tx-surface-secondary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* 2. Kartu Pelanggan (Pengganti + Nota & Pelanggan) */}
        <div
          role="group"
          aria-label={isId ? 'Informasi Pelanggan' : 'Customer Information'}
          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
            hasRegisteredCustomer
              ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-subtle)]'
              : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/55 hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-primary-subtle)]'
          }`}
        >
          <button
            type="button"
            onClick={onOpenCustomerModal}
            className="group flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                hasRegisteredCustomer
                  ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                  : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-primary-accent)]'
              }`}
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-xs font-extrabold text-[var(--tx-text-primary)]">
                {customerTitle}
              </p>
              {customerBadgeMeta && (
                <span
                  className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${customerBadgeMeta.posBadgeClass}`}
                >
                  {customerBadgeMeta.label}
                </span>
              )}
            </div>
            {customerSubtitle && (
              <p className="truncate text-[11px] font-medium text-[var(--tx-text-muted)]">
                {customerSubtitle}
              </p>
            )}
          </div>
          </button>

          <div className="flex shrink-0 items-center gap-1">
            {hasRegisteredCustomer && onResetCustomer && (
              <button
                type="button"
                onClick={onResetCustomer}
                title={isId ? 'Kembali ke Pelanggan Umum' : 'Reset to General Customer'}
                aria-label={isId ? 'Kembali ke Pelanggan Umum' : 'Reset to General Customer'}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-muted)] transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-500 focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCustomerModal}
              className="inline-flex h-7 items-center rounded-lg border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-2.5 text-[10px] font-bold text-[var(--tx-text-secondary)] transition-colors hover:border-[var(--tx-primary-border)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
            >
              {isId ? 'Ubah' : 'Edit'}
            </button>
          </div>
        </div>

        {/* 3. Daftar Item Keranjang */}
        <div>
          {cartItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/50 px-4 py-7 text-center">
              <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--tx-primary-border)]/40 bg-[var(--tx-primary-light)]/75 text-[var(--tx-primary-accent)]">
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="max-w-[240px] text-xs font-medium leading-relaxed text-[var(--tx-text-secondary)]">
                {isId
                  ? 'Pilih produk di sebelah kiri atau gunakan Isi Cepat'
                  : 'Select products on the left or use Quick Fill'}
              </p>
            </div>
          ) : (
            <ul
              aria-label={isId ? 'Daftar item pesanan' : 'Order items list'}
              className={
                isSheet
                  ? 'space-y-2.5'
                  : 'max-h-[290px] space-y-2.5 overflow-y-auto pr-0.5'
              }
            >
              {cartItems.map((item) => {
                const ItemIcon = getCategoryIcon(
                  item.productName || item.category,
                  'income',
                );
                const lineSubtotal =
                  Math.max(0, Math.round(Number(item.unitPrice) || 0)) *
                  Math.max(1, Math.round(Number(item.qty) || 1));
                const trackStock = item.trackStock !== false;
                const availableStock = Math.max(
                  0,
                  Math.round(Number(item.availableStock ?? 0) || 0),
                );
                const atStockMax = trackStock && item.qty >= availableStock;
                const exceedsStock = trackStock && item.qty > availableStock;

                return (
                  <li
                    key={item.productId}
                    className="rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/40 p-2.5 transition-colors"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.imageUrl && !failedImageUrls.has(item.imageUrl) ? (
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]">
                          <img
                            src={item.imageUrl}
                            alt={item.productName}
                            loading="lazy"
                            decoding="async"
                            onError={() => markImageFailed(item.imageUrl)}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--tx-primary-border)]/45 bg-[var(--tx-primary-light)] text-[var(--tx-primary)] dark:text-[var(--tx-primary-accent)]">
                          <ItemIcon size={20} className="h-5 w-5" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-xs font-bold text-[var(--tx-text-primary)] sm:text-[13px]">
                            {item.productName}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              onRemoveItem
                                ? onRemoveItem(item.productId)
                                : onUpdateItemQty(item.productId, 0)
                            }
                            aria-label={
                              isId
                                ? `Hapus ${item.productName}`
                                : `Remove ${item.productName}`
                            }
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--tx-text-muted)] transition-colors hover:bg-[var(--tx-danger-bg)] hover:text-[var(--tx-danger-text)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <div className="min-w-0 tabular-nums">
                            <span className="text-xs font-extrabold text-[var(--tx-primary-accent)] sm:text-[13px]">
                              {formatRupiah(lineSubtotal, true)}
                            </span>
                            <span className="ml-1.5 text-[10px] font-medium text-[var(--tx-text-muted)]">
                              @ {formatRupiah(item.unitPrice, true)}/{item.unit || 'pcs'}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItemQty(item.productId, item.qty - 1)
                              }
                              aria-label={
                                isId
                                  ? `Kurangi qty ${item.productName}`
                                  : `Decrease ${item.productName} quantity`
                              }
                              className="btn-press flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] transition-colors hover:bg-[var(--tx-primary-light-hover)]"
                            >
                              <Minus className="h-3 w-3" aria-hidden="true" />
                            </button>

                            <span className="w-6 select-none text-center text-xs font-extrabold text-[var(--tx-text-primary)] tabular-nums">
                              {item.qty}
                            </span>

                            <button
                              type="button"
                              disabled={atStockMax}
                              onClick={() =>
                                onUpdateItemQty(item.productId, item.qty + 1)
                              }
                              title={
                                atStockMax
                                  ? isId
                                    ? `Maksimal stok tersedia (${availableStock})`
                                    : `Max available stock (${availableStock})`
                                  : undefined
                              }
                              aria-label={
                                isId
                                  ? `Tambah qty ${item.productName}`
                                  : `Increase ${item.productName} quantity`
                              }
                              className="btn-press flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tx-primary)] text-white transition-colors hover:bg-[var(--tx-primary-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Inline Catatan per Item (Compact toggle '+ Catatan') */}
                    {Boolean(String(item.itemNote || '').trim()) ||
                    expandedNoteIds.has(item.productId) ? (
                      <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-[var(--tx-border-soft)] bg-[var(--tx-input-bg)] px-2.5 py-1.5 focus-within:border-[var(--tx-primary-accent)]">
                        <MessageSquare
                          className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          maxLength={120}
                          value={item.itemNote || ''}
                          onChange={(e) =>
                            onUpdateItemNote &&
                            onUpdateItemNote(item.productId, e.target.value)
                          }
                          placeholder={
                            isId ? 'Catatan item (opsional)...' : 'Item note (optional)...'
                          }
                          aria-label={
                            isId
                              ? `Catatan untuk ${item.productName}`
                              : `Note for ${item.productName}`
                          }
                          className="w-full min-w-0 bg-transparent text-base font-medium text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none sm:text-[11px]"
                        />
                      </div>
                    ) : (
                      <div className="mt-1.5">
                        <button
                          type="button"
                          onClick={() => openItemNoteEditor(item.productId)}
                          className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-semibold text-[var(--tx-text-muted)] transition-colors hover:text-[var(--tx-primary-accent)]"
                        >
                          <MessageSquare className="h-3 w-3" aria-hidden="true" />
                          <span>{isId ? '+ Catatan' : '+ Note'}</span>
                        </button>
                      </div>
                    )}

                    {/* Realtime Stock Validation Indicator */}
                    {exceedsStock ? (
                      <p
                        role="status"
                        className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] px-2 py-1 text-[10px] font-bold text-[var(--tx-danger-text)]"
                      >
                        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {isId
                            ? `Melebihi stok (tersedia ${availableStock} ${item.unit || 'pcs'})`
                            : `Exceeds stock (${availableStock} ${item.unit || 'pcs'} left)`}
                        </span>
                      </p>
                    ) : (
                      atStockMax &&
                      trackStock && (
                        <p className="mt-1 text-[10px] font-semibold text-[var(--tx-warning-text)]">
                          {isId
                            ? `Batas stok maksimal tercapai (${availableStock} ${item.unit || 'pcs'})`
                            : `Max stock limit reached (${availableStock} ${item.unit || 'pcs'})`}
                        </p>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 4. Channel Penjualan & Ringkasan Biaya */}
        <div className="space-y-3 border-t border-[var(--tx-divider)] pt-3.5">
          <div>
            <span
              id="pos-channel-label"
              className="mb-1.5 block text-[11px] font-bold text-[var(--tx-text-secondary)]"
            >
              {isId ? 'Channel Penjualan' : 'Sales Channel'}
            </span>
            <div
              role="radiogroup"
              aria-labelledby="pos-channel-label"
              className="grid grid-cols-2 gap-2"
            >
              {SALES_CHANNELS.map((ch) => {
                const active = activeChannel === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleChannelSelect(ch.id)}
                    className={`min-h-[34px] rounded-xl border px-2 py-1 text-center text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                      active
                        ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] ring-1 ring-[var(--tx-primary-accent)]/20'
                        : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-secondary)]'
                    }`}
                  >
                    {isId ? ch.labelId : ch.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ringkasan Biaya */}
          <div className="space-y-2 rounded-xl border border-[var(--tx-border-soft)] bg-[var(--tx-surface-secondary)]/70 p-3 text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--tx-text-secondary)]">
                Subtotal ({totalItemQty} {isId ? 'item' : 'items'})
              </span>
              <span className="font-bold text-[var(--tx-text-primary)]">
                {formatRupiah(discountSummary.subtotal, true)}
              </span>
            </div>

            {/* Accordion / Dropdown Tambah Diskon / Promo */}
            {discountSummary.canUseDiscount && (
              <div>
                <button
                  type="button"
                  aria-expanded={showDiscountBox}
                  onClick={() =>
                    onChangeDiscountState({
                      open: !showDiscountBox,
                      touchedManually: discountState.touchedManually,
                    })
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-lg py-0.5 text-left text-[11px] font-bold text-[var(--tx-primary-accent)] hover:underline"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isId ? 'Tambah Diskon / Promo' : 'Add Discount / Promo'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {discountSummary.discountAmount > 0 && (
                      <span className="font-extrabold">
                        -{formatRupiah(discountSummary.discountAmount, true)}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        showDiscountBox ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {showDiscountBox && (
                  <div className="ai-popover-in mt-2 space-y-2 rounded-xl border border-[var(--tx-primary-border)]/70 bg-[var(--tx-card-bg)] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--tx-text-secondary)]">
                        {isId ? 'Nominal / Persen Diskon' : 'Discount Amount / %'}
                      </span>
                      {discountSummary.discountAmount > 0 && (
                        <button
                          type="button"
                          onClick={handleRemoveDiscount}
                          className="text-[11px] font-bold text-[var(--tx-danger-text)] hover:underline"
                        >
                          {isId ? 'Hapus' : 'Remove'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex h-8 shrink-0 items-center rounded-lg border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-0.5">
                        {[
                          { id: 'fixed', label: 'Rp' },
                          { id: 'percent', label: '%' },
                        ].map((opt) => {
                          const active = discountSummary.activeMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleDiscountModeSwitch(opt.id)}
                              className={`h-full rounded-md px-2 text-[11px] font-bold transition-colors ${
                                active
                                  ? 'bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                                  : 'text-[var(--tx-text-muted)] hover:text-[var(--tx-text-primary)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <div
                        className={`flex h-8 min-w-0 flex-1 items-center gap-1 rounded-lg border bg-[var(--tx-input-bg)] px-2 focus-within:border-[var(--tx-primary-accent)] ${
                          discountSummary.hasDiscountLimitError
                            ? 'border-[var(--tx-danger-text)]'
                            : 'border-[var(--tx-border)]'
                        }`}
                      >
                        {discountSummary.activeMode === 'fixed' && (
                          <span className="text-[11px] font-bold text-[var(--tx-text-muted)]">
                            Rp
                          </span>
                        )}
                        <input
                          id="pos-discount-input"
                          type="text"
                          inputMode="decimal"
                          aria-label={
                            isId ? 'Input diskon transaksi' : 'Transaction discount input'
                          }
                          value={
                            discountSummary.activeMode === 'percent'
                              ? discountSummary.displayInputValue
                              : discountSummary.displayInputValue
                                ? formatThousandDots(discountSummary.displayInputValue)
                                : ''
                          }
                          onChange={(e) => handleDiscountInputChange(e.target.value)}
                          placeholder={
                            discountSummary.activeMode === 'percent'
                              ? discountSummary.isCashierRole
                                ? `0 - ${discountSummary.maxCashierPercent}`
                                : '0 - 100'
                              : '0'
                          }
                          className="w-full min-w-0 bg-transparent text-xs font-bold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                        />
                        {discountSummary.activeMode === 'percent' && (
                          <span className="text-[11px] font-bold text-[var(--tx-text-muted)]">
                            %
                          </span>
                        )}
                      </div>
                    </div>

                    {discountSummary.isCashierRole && (
                      <p className="text-[10px] font-medium text-[var(--tx-text-muted)]">
                        {isId
                          ? `Maks. diskon Kasir: ${discountSummary.maxCashierPercent}%`
                          : `Max Cashier discount: ${discountSummary.maxCashierPercent}%`}
                      </p>
                    )}

                    {discountSummary.hasDiscountLimitError && (
                      <p
                        role="alert"
                        className="flex items-center gap-1 text-[10px] font-semibold text-[var(--tx-danger-text)]"
                      >
                        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{discountSummary.discountLimitWarning}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Baris PPN / Pajak Toko Otomatis */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--tx-text-secondary)]">
                {discountSummary.taxEnabled
                  ? `PPN / Pajak (${discountSummary.taxRate}%)`
                  : isId
                    ? 'PPN / Pajak (Nonaktif)'
                    : 'Tax / VAT (Inactive)'}
              </span>
              <span
                className={`font-bold ${
                  discountSummary.taxEnabled
                    ? 'text-[var(--tx-text-primary)]'
                    : 'text-[var(--tx-text-muted)]'
                }`}
              >
                {formatRupiah(discountSummary.taxAmount || 0, true)}
              </span>
            </div>
          </div>
        </div>

        {/* 5. Metode Pembayaran (3 Kartu Ikon Sejajar) */}
        <div>
          <span
            id="pos-payment-method-label"
            className="mb-1.5 block text-[11px] font-bold text-[var(--tx-text-secondary)]"
          >
            {copy.paymentMethodLabel}
          </span>
          <div
            role="radiogroup"
            aria-labelledby="pos-payment-method-label"
            className="grid grid-cols-3 gap-2"
          >
            {POS_PAYMENT_CARDS.map((card) => {
              const active = activePaymentMethod === card.id;
              const CardIcon = card.Icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleMethodSelect(card.id)}
                  className={`btn-press relative flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-all focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                    active
                      ? 'border-[var(--tx-primary)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] ring-1 ring-[var(--tx-primary)]/25'
                      : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-secondary)]'
                  }`}
                >
                  {active && (
                    <CheckCircle2
                      className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-[var(--tx-primary)]"
                      aria-hidden="true"
                    />
                  )}
                  <CardIcon
                    className={`h-5 w-5 ${
                      active ? 'text-[var(--tx-primary)]' : 'text-[var(--tx-text-secondary)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-extrabold leading-tight">
                    {isId ? card.labelId : card.labelEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Nominal Pembayaran Otomatis & Kembalian */}
        {isCash && (
          <div className="space-y-2.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/55 p-3">
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor={isSheet ? 'pos-cash-received-input-sheet' : 'pos-cash-received-input'}
                  className="block text-[11px] font-bold text-[var(--tx-text-secondary)]"
                >
                  {isId ? 'Nominal Diterima' : 'Amount Received'}
                </label>
                {isUsingExactCash && finalTotal > 0 && (
                  <span className="rounded-md bg-[var(--tx-primary-light)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--tx-primary-accent)]">
                    {isId ? 'Otomatis Uang Pas' : 'Exact Cash'}
                  </span>
                )}
              </div>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)] sm:h-10">
                <span className="text-xs font-bold text-[var(--tx-text-muted)]">Rp</span>
                <input
                  id={isSheet ? 'pos-cash-received-input-sheet' : 'pos-cash-received-input'}
                  type="text"
                  inputMode="numeric"
                  value={hasManualCashInput ? formatThousandDots(cashAmountPaid, true) : ''}
                  onChange={(e) => handleCashInputChange(e.target.value)}
                  placeholder={
                    finalTotal > 0
                      ? `${formatThousandDots(finalTotal, true)} (${isId ? 'Uang Pas' : 'Exact'})`
                      : '0'
                  }
                  className="w-full min-w-0 bg-transparent text-base font-extrabold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums sm:text-sm"
                />
                {hasManualCashInput && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangePosOptions({ cashExactMode: true, cashAmountPaid: '' })
                    }
                    aria-label={isId ? 'Kembalikan ke uang pas' : 'Reset to exact cash'}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--tx-text-muted)] hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Pilihan Cepat Nominal Dinamis */}
            {cashQuickPicks.length > 0 && (
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--tx-text-muted)]">
                  {isId ? 'Pilihan Cepat' : 'Quick Picks'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {cashQuickPicks.map((pick) => {
                    const active =
                      (pick.isExact && isUsingExactCash) ||
                      (!pick.isExact && hasManualCashInput && cashAmountPaid === pick.amount);
                    return (
                      <button
                        key={pick.id}
                        type="button"
                        onClick={() => handleQuickPickCash(pick)}
                        className={`btn-press rounded-lg border px-2.5 py-1 text-[11px] font-bold tabular-nums transition-colors ${
                          active
                            ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                            : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-primary-border)] hover:text-[var(--tx-primary-accent)]'
                        }`}
                      >
                        {pick.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Kotak Status KEMBALIAN */}
            <div
              role="status"
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold tabular-nums ${
                cartItems.length === 0
                  ? 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-muted)]'
                  : isCashSufficient
                    ? 'border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] text-[var(--tx-success-text)]'
                    : 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
              }`}
            >
              <span className="uppercase tracking-wider text-[11px]">
                {cartItems.length > 0 && !isCashSufficient
                  ? isId
                    ? 'KURANG BAYAR'
                    : 'SHORTFALL'
                  : isId
                    ? 'KEMBALIAN'
                    : 'CHANGE'}
              </span>
              <span className="text-sm font-black">
                {cartItems.length === 0
                  ? formatRupiah(0, true)
                  : isCashSufficient
                    ? formatRupiah(changeAmount, true)
                    : `-${formatRupiah(shortfallAmount, true)}`}
              </span>
            </div>
          </div>
        )}

        {isQris && (
          <div className="rounded-xl border border-[var(--tx-primary-border)]/70 bg-[var(--tx-primary-subtle)] p-3 text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[var(--tx-text-secondary)]">
                {isId ? 'Nominal QRIS Otomatis' : 'Auto QRIS Amount'}
              </span>
              <span className="font-extrabold text-[var(--tx-primary-accent)]">
                {formatRupiah(finalTotal, true)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[var(--tx-text-muted)]">
              <span>{isId ? 'Kembalian' : 'Change'}</span>
              <span className="font-bold">{formatRupiah(0, true)}</span>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-[var(--tx-text-secondary)]">
              {isId
                ? 'Klik "Bayar & Cetak Struk" untuk langsung menyelesaikan pembayaran QRIS & mencetak struk.'
                : 'Click "Pay & Print Receipt" to complete QRIS payment and print receipt immediately.'}
            </p>
          </div>
        )}

        {isTransfer && (
          <div className="anim-pop-in space-y-2.5 rounded-xl border border-[var(--tx-info-border)] bg-[var(--tx-info-bg)] p-3">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--tx-text-primary)]">
                <Building2 className="h-3.5 w-3.5 text-[var(--tx-info-text)]" aria-hidden="true" />
                <span>{copy.nonCashAccountLabel}</span>
              </span>
              <span className="text-[11px] font-extrabold text-[var(--tx-info-text)]">
                {formatRupiah(finalTotal, true)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {NON_CASH_ACCOUNTS.map((acc) => {
                const active = posOptions.paymentAccountId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      onChangePosOptions({ paymentAccountId: acc.id });
                      if (onClearValidationError) {
                        onClearValidationError('paymentAccountId');
                      }
                    }}
                    aria-pressed={active}
                    className={`min-h-[34px] rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-bold transition-colors ${
                      active
                        ? 'border-[var(--app-info-solid)] bg-[var(--app-info-solid)] text-white'
                        : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:border-[var(--app-info-border)]'
                    }`}
                  >
                    {acc.bankCode} (•••• {acc.id.slice(-4)})
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label
                  htmlFor="pos-transfer-status-select"
                  className="mb-0.5 block text-[10px] font-bold text-[var(--tx-text-secondary)]"
                >
                  Status
                </label>
                <select
                  id="pos-transfer-status-select"
                  value={
                    posOptions.paymentStatus === 'pending' ||
                    posOptions.paymentStatus === 'Pending'
                      ? 'pending'
                      : 'Lunas'
                  }
                  onChange={(e) =>
                    onChangePosOptions({ paymentStatus: e.target.value })
                  }
                  className="h-8 w-full rounded-lg border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2 text-[11px] font-semibold text-[var(--tx-text-primary)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                >
                  <option value="Lunas">{isId ? 'Lunas' : 'Paid'}</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="pos-transfer-ref-input"
                  className="mb-0.5 block text-[10px] font-bold text-[var(--tx-text-secondary)]"
                >
                  {isId ? 'Ref / Bank Pengirim' : 'Ref / Sender Bank'}
                </label>
                <input
                  id="pos-transfer-ref-input"
                  type="text"
                  value={posOptions.paymentReference || ''}
                  onChange={(e) =>
                    onChangePosOptions({ paymentReference: e.target.value })
                  }
                  placeholder="BCA / TRF-001"
                  className="h-8 w-full rounded-lg border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2 text-[11px] font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 7. Sticky Footer & Tombol Aksi */}
      <div
        className={
          isSheet
            ? 'shrink-0 border-t border-[var(--tx-divider)] bg-[var(--tx-card-bg)] px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]'
            : 'sticky bottom-0 rounded-b-2xl border-t border-[var(--tx-divider)] bg-[var(--tx-card-bg)] px-4 py-3.5 sm:px-5'
        }
      >
        {/* Highlight Box TOTAL TAGIHAN */}
        <div className="mb-3 flex items-baseline justify-between gap-2 rounded-xl border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)]/75 px-3.5 py-2.5 tabular-nums">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--tx-primary-accent)]">
            {isId ? 'TOTAL TAGIHAN' : 'TOTAL DUE'}
          </span>
          <span className="text-xl font-black tracking-tight text-[var(--tx-text-primary)] sm:text-2xl">
            {formatRupiah(finalTotal, true)}
          </span>
        </div>

        {/* Tombol Utama Full-Width: Bayar & Cetak Struk */}
        <button
          type="button"
          onClick={handlePrimaryCheckoutClick}
          disabled={!canPayAndPrint}
          className="btn-press inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--tx-primary)] px-4 py-2.5 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[var(--tx-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{copy.savingBtn}</span>
            </>
          ) : (
            <>
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isId ? 'Bayar & Cetak Struk' : 'Pay & Print Receipt'}</span>
            </>
          )}
        </button>

        {/* Dua Tombol Sekunder Sejajar: Tahan Draft & Batal */}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={!canHoldDraft}
            className="btn-press inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:border-[var(--tx-warning-border)] hover:bg-[var(--tx-warning-bg)] hover:text-[var(--tx-warning-text)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isSavingDraft ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <BookmarkPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isId ? 'Tahan Draft' : 'Hold Draft'}</span>
          </button>

          <button
            type="button"
            onClick={onRequestCancelOrder}
            disabled={!hasOrderContent || isSubmitting || isSavingDraft}
            className="btn-press inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--tx-text-secondary)] transition-colors hover:border-[var(--tx-danger-border)] hover:bg-[var(--tx-danger-bg)] hover:text-[var(--tx-danger-text)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isId ? 'Batal' : 'Cancel'}</span>
          </button>
        </div>
      </div>
    </WrapperTag>
  );
}

export { PosCurrentOrderPanel as PosCheckoutPanel };
