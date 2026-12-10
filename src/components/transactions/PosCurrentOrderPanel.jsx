import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  FileText,
  Hash,
  Loader2,
  Minus,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import {
  NON_CASH_ACCOUNTS,
  PAYMENT_METHODS,
  SALES_CHANNELS,
} from '../../constants/transactionData';
import { getCategoryIcon } from '../../utils/categoryIcons';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';

export default function PosCurrentOrderPanel({
  cartItems = [],
  onUpdateItemQty,
  posOptions,
  onChangePosOptions,
  discountState,
  onChangeDiscountState,
  discountSummary,
  onResetOrder,
  onSubmitOrder,
  isSubmitting = false,
  submitError = '',
  onClearSubmitError,
  validationErrors = {},
  onClearValidationError,
  notesSectionOpen = false,
  onToggleNotesSection,
  manualReceiptOpen = false,
  onToggleManualReceipt,
  lang = 'ID',
  copy,
}) {
  const isId = lang === 'ID';
  const [resetArmed, setResetArmed] = useState(false);
  const [failedImageUrls, setFailedImageUrls] = useState(() => new Set());

  const markImageFailed = (url) => {
    if (!url) return;
    setFailedImageUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  const resetTimerRef = useRef(null);
  const receiptInputRef = useRef(null);
  const notesTextareaRef = useRef(null);

  useEffect(() => {
    const el = notesTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 68), 140)}px`;
  }, [posOptions.notes, notesSectionOpen]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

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
      String(posOptions.paymentReference || '').trim(),
  );

  const activeChannel = posOptions.channel || 'Toko Fisik';
  const activeChannelMeta =
    SALES_CHANNELS.find((ch) => ch.id === activeChannel) || SALES_CHANNELS[0];

  const allowedMethods = PAYMENT_METHODS.filter((method) => {
    if (activeChannelMeta?.allowedPaymentMethods?.length) {
      return activeChannelMeta.allowedPaymentMethods.includes(method.id);
    }
    return true;
  });

  const isTransfer =
    posOptions.paymentMethod === 'Transfer' ||
    posOptions.paymentMethod === 'non_cash';
  const isShopee = posOptions.paymentMethod === 'ShopeePay/Transfer Shopee';
  const isPaymentValid =
    Boolean(posOptions.paymentMethod) &&
    (!isTransfer || Boolean(posOptions.paymentAccountId));

  const canCheckout =
    !isSubmitting &&
    cartItems.length > 0 &&
    isPaymentValid &&
    !discountSummary.hasDiscountLimitError;

  const handleChannelSelect = (channelId) => {
    const meta = SALES_CHANNELS.find((ch) => ch.id === channelId);
    const nextMethod = meta?.defaultPaymentMethod || 'Tunai';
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
      paymentStatus:
        methodId !== 'Tunai' ? posOptions.paymentStatus || 'Lunas' : 'Lunas',
    });
    if (onClearValidationError) {
      onClearValidationError('paymentAccountId');
    }
  };

  const handleResetButtonClick = () => {
    if (isSubmitting || !hasOrderContent) return;

    if (!resetArmed) {
      setResetArmed(true);
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => {
        setResetArmed(false);
        resetTimerRef.current = null;
      }, 3500);
      return;
    }

    setResetArmed(false);
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (onToggleManualReceipt) onToggleManualReceipt(false);
    if (onToggleNotesSection) onToggleNotesSection(false);
    onResetOrder();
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

  const showDiscountBox =
    discountSummary.canUseDiscount &&
    (discountState.open || discountSummary.discountAmount > 0);

  const showAddDiscountTrigger =
    discountSummary.canUseDiscount &&
    discountSummary.canManualEditDiscount &&
    !showDiscountBox;

  const shortPaymentLabel = (method) => {
    if (method.id === 'Tunai') return isId ? 'Tunai' : 'Cash';
    if (method.id === 'Transfer') return isId ? 'Transfer Bank' : 'Bank Transfer';
    return isId ? 'ShopeePay / Shopee' : 'ShopeePay';
  };

  const validationErrorList = Object.entries(validationErrors).filter(([, msg]) =>
    Boolean(msg),
  );

  const notesLength = String(posOptions.notes || '').length;

  return (
    <section
      aria-labelledby="pos-current-order-heading"
      className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-4 shadow-[var(--app-shadow-card)] transition-colors sm:p-5"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--tx-divider)] pb-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            id="pos-current-order-heading"
            className="truncate text-base font-extrabold tracking-tight text-[var(--tx-text-primary)]"
          >
            {isId ? 'Pesanan Saat Ini' : 'Current Order'}
          </h2>
          <span
            aria-label={
              isId ? `${totalItemQty} unit dipilih` : `${totalItemQty} items selected`
            }
            className={`inline-flex h-5 min-w-[22px] items-center justify-center rounded-full border px-1.5 text-[11px] font-extrabold tabular-nums ${
              totalItemQty > 0
                ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-muted)]'
            }`}
          >
            {totalItemQty}
          </span>
        </div>

        <button
          type="button"
          onClick={handleResetButtonClick}
          disabled={!hasOrderContent || isSubmitting}
          aria-label={
            resetArmed
              ? isId
                ? 'Konfirmasi kosongkan pesanan'
                : 'Confirm reset order'
              : isId
                ? 'Reset pesanan saat ini'
                : 'Reset current order'
          }
          className={`btn-press inline-flex min-h-[32px] items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-45 ${
            resetArmed
              ? 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
              : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/60 text-[var(--tx-text-secondary)] hover:border-[var(--tx-danger-border)] hover:bg-[var(--tx-danger-bg)]/60 hover:text-[var(--tx-danger-text)]'
          }`}
        >
          <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{resetArmed ? (isId ? 'Yakin?' : 'Confirm?') : 'Reset'}</span>
        </button>
      </div>

      {/* Submission or Validation Error Alert */}
      {(submitError || validationErrorList.length > 0) && (
        <div
          role="alert"
          className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] p-3 text-xs font-semibold text-[var(--tx-danger-text)]"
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

      {/* Cart Items List (Scrollable when > 3 items) */}
      <div className="mt-3.5">
        {cartItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/55 px-4 py-7 text-center">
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
            className="max-h-[252px] space-y-2.5 overflow-y-auto pr-0.5"
          >
            {cartItems.map((item) => {
              const ItemIcon = getCategoryIcon(
                item.productName || item.category,
                'income',
              );
              const lineSubtotal =
                Math.max(0, Math.round(Number(item.unitPrice) || 0)) *
                Math.max(1, Math.round(Number(item.qty) || 1));
              const exceedsStock =
                Number(item.qty || 0) >
                Math.max(0, Number(item.availableStock ?? 0));

              return (
                <li
                  key={item.productId}
                  className="rounded-xl border border-[var(--tx-border-soft)] bg-[var(--tx-surface-secondary)]/45 p-2.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    {item.imageUrl && !failedImageUrls.has(item.imageUrl) ? (
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]">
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
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--tx-primary-border)]/45 bg-[var(--tx-primary-light)] text-[var(--tx-primary)] dark:text-[var(--tx-primary-accent)]">
                        <ItemIcon size={22} className="h-5 w-5" />
                      </div>
                    )}

                    {/* Middle: Product Name + Unit Price / Bold Line Subtotal */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[var(--tx-text-primary)] sm:text-[13px]">
                        {item.productName}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
                        <span className="text-xs font-extrabold text-[var(--tx-primary-accent)] sm:text-[13px]">
                          {formatRupiah(lineSubtotal, true)}
                        </span>
                        <span className="text-[11px] font-medium text-[var(--tx-text-muted)]">
                          {item.qty > 1
                            ? `@ ${formatRupiah(item.unitPrice, true)}`
                            : `/ ${item.unit || 'pcs'}`}
                        </span>
                      </div>
                    </div>

                    {/* Right: POS Orange Stepper (- soft orange, qty tabular-nums, + solid orange) */}
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateItemQty(item.productId, item.qty - 1)
                        }
                        aria-label={
                          item.qty <= 1
                            ? isId
                              ? `Hapus ${item.productName} dari pesanan`
                              : `Remove ${item.productName} from order`
                            : isId
                              ? `Kurangi qty ${item.productName}`
                              : `Decrease ${item.productName} quantity`
                        }
                        className="btn-press flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] transition-colors hover:bg-[var(--tx-primary-light-hover)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <span className="w-6 select-none text-center text-xs font-extrabold text-[var(--tx-text-primary)] tabular-nums">
                        {item.qty}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateItemQty(item.productId, item.qty + 1)
                        }
                        aria-label={
                          isId
                            ? `Tambah qty ${item.productName}`
                            : `Increase ${item.productName} quantity`
                        }
                        className="btn-press flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--tx-primary)] text-white transition-colors hover:bg-[var(--tx-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tx-primary-accent)]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Soft Stock Warning */}
                  {exceedsStock && (
                    <p
                      role="status"
                      className="mt-2 flex items-center gap-1.5 rounded-lg border border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--tx-warning-text)]"
                    >
                      <AlertCircle
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {isId
                          ? `Melebihi stok tercatat (sisa ${item.availableStock} ${item.unit || 'pcs'})`
                          : `Exceeds recorded stock (${item.availableStock} ${item.unit || 'pcs'} left)`}
                      </span>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Compact Transaction Options */}
      <div className="mt-4 space-y-3 border-t border-[var(--tx-divider)] pt-3.5">
        {/* 1. Sales Channel Pills */}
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
            className="grid grid-cols-3 gap-1.5"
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
                  className={`min-h-[36px] rounded-xl border px-2 py-1.5 text-center text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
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

        {/* 2. Synced Payment Method Pills */}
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
            className={`grid gap-1.5 ${
              allowedMethods.length === 1
                ? 'grid-cols-1'
                : allowedMethods.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
            }`}
          >
            {allowedMethods.map((method) => {
              const active = posOptions.paymentMethod === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleMethodSelect(method.id)}
                  className={`min-h-[36px] rounded-xl border px-2.5 py-1.5 text-center text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                    active
                      ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] ring-1 ring-[var(--tx-primary-accent)]/20'
                      : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-secondary)]'
                  }`}
                >
                  {shortPaymentLabel(method)}
                </button>
              );
            })}
          </div>

          {/* Bank Account & Settlement Sub-panel for Bank Transfer */}
          {isTransfer && (
            <div className="anim-pop-in mt-2 space-y-2 rounded-xl border border-[var(--tx-info-border)] bg-[var(--tx-info-bg)] p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--tx-text-primary)]">
                <Building2
                  className="h-3.5 w-3.5 text-[var(--tx-info-text)]"
                  aria-hidden="true"
                />
                <span>{copy.nonCashAccountLabel}</span>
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
                      className={`min-h-[34px] rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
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
                    {isId ? 'Status' : 'Status'}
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
                    {isId ? 'Referensi (Opsional)' : 'Reference (Opt.)'}
                  </label>
                  <input
                    id="pos-transfer-ref-input"
                    type="text"
                    value={posOptions.paymentReference || ''}
                    onChange={(e) =>
                      onChangePosOptions({ paymentReference: e.target.value })
                    }
                    placeholder="TRF-BCA-..."
                    className="h-8 w-full rounded-lg border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2 text-[11px] font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Shopee Optional Order Ref */}
          {isShopee && (
            <div className="anim-pop-in mt-2 rounded-xl border border-[var(--tx-primary-border)]/70 bg-[var(--tx-primary-subtle)] p-2.5">
              <label
                htmlFor="pos-shopee-ref-input"
                className="mb-1 block text-[10px] font-bold text-[var(--tx-text-secondary)]"
              >
                {isId
                  ? 'No. Pesanan Shopee (Opsional)'
                  : 'Shopee Order Ref (Optional)'}
              </label>
              <input
                id="pos-shopee-ref-input"
                type="text"
                value={posOptions.paymentReference || ''}
                onChange={(e) =>
                  onChangePosOptions({ paymentReference: e.target.value })
                }
                placeholder="SHP-261208-001"
                className="h-8 w-full rounded-lg border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 text-[11px] font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* 3. Progressive Disclosure Actions: + Tambah Diskon & + Nota & Pelanggan */}
        <div className="flex flex-wrap items-center gap-2">
          {showAddDiscountTrigger && (
            <button
              type="button"
              onClick={() =>
                onChangeDiscountState({
                  open: true,
                  touchedManually: false,
                })
              }
              className="btn-press inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--tx-primary-border)] bg-[var(--tx-primary-subtle)] px-3 py-1 text-xs font-bold text-[var(--tx-primary-accent)] transition-colors hover:bg-[var(--tx-primary-light)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
            >
              <Percent className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? '+ Tambah Diskon' : '+ Add Discount'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onToggleNotesSection && onToggleNotesSection(!notesSectionOpen)
            }
            aria-expanded={notesSectionOpen}
            className={`btn-press inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
              notesSectionOpen ||
              posOptions.customerName?.trim() ||
              posOptions.notes?.trim() ||
              posOptions.receiptNumber?.trim()
                ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)]/60 text-[var(--tx-primary-accent)]'
                : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/60 text-[var(--tx-text-secondary)] hover:border-[var(--tx-border-hover)] hover:text-[var(--tx-text-primary)]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {notesSectionOpen
                ? isId
                  ? '− Nota & Pelanggan'
                  : '− Receipt & Customer'
                : isId
                  ? '+ Nota & Pelanggan'
                  : '+ Receipt & Customer'}
            </span>
          </button>
        </div>

        {/* Inline Discount Editor (Obeys 100% Supabase Diskon Kasir & RBAC) */}
        {showDiscountBox && (
          <div className="ai-popover-in space-y-2 rounded-xl border border-[var(--tx-primary-border)]/75 bg-[var(--tx-surface-secondary)]/85 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx-text-primary)]">
                <Percent
                  className="h-3.5 w-3.5 text-[var(--tx-primary-accent)]"
                  aria-hidden="true"
                />
                <span>{isId ? 'Diskon Transaksi' : 'Transaction Discount'}</span>
              </span>

              {discountSummary.canManualEditDiscount ? (
                <button
                  type="button"
                  onClick={handleRemoveDiscount}
                  className="text-[11px] font-bold text-[var(--tx-danger-text)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                >
                  {isId ? 'Hapus' : 'Remove'}
                </button>
              ) : (
                <span className="rounded-md border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--tx-primary-accent)]">
                  {isId ? 'Otomatis' : 'Auto'}
                </span>
              )}
            </div>

            {discountSummary.canManualEditDiscount ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="flex h-9 shrink-0 items-center rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-0.5">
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
                          className={`h-full rounded-lg px-2.5 text-xs font-bold transition-colors ${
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
                    className={`flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-xl border bg-[var(--tx-input-bg)] px-2.5 focus-within:border-[var(--tx-primary-accent)] ${
                      discountSummary.hasDiscountLimitError
                        ? 'border-[var(--tx-danger-text)]'
                        : 'border-[var(--tx-border)]'
                    }`}
                  >
                    {discountSummary.activeMode === 'fixed' && (
                      <span className="text-xs font-bold text-[var(--tx-text-secondary)]">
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
                      <span className="text-xs font-bold text-[var(--tx-text-secondary)]">
                        %
                      </span>
                    )}
                  </div>
                </div>

                {discountSummary.isCashierRole && (
                  <p className="text-[11px] font-medium text-[var(--tx-text-secondary)]">
                    {isId
                      ? `Maksimal diskon Kasir: ${discountSummary.maxCashierPercent}% dari subtotal`
                      : `Max Cashier discount: ${discountSummary.maxCashierPercent}% of subtotal`}
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-lg border border-[var(--tx-border)] bg-[var(--tx-card-bg)]/80 px-2.5 py-1.5 text-[11px] font-medium text-[var(--tx-text-secondary)]">
                {isId
                  ? 'Mengikuti diskon otomatis toko (edit manual kasir dimatikan).'
                  : 'Following automatic store discount (cashier manual edit disabled).'}
              </p>
            )}

            {discountSummary.hasDiscountLimitError && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx-danger-text)]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{discountSummary.discountLimitWarning}</span>
              </p>
            )}
          </div>
        )}

        {/* Collapsible + Nota & Pelanggan (Closed by default) */}
        {notesSectionOpen && (
          <div className="ai-popover-in space-y-2.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/70 p-3">
            {/* Automatic Receipt Number Notice + Optional Manual Override */}
            {!manualReceiptOpen &&
            !posOptions.receiptNumber &&
            !validationErrors.receiptNumber ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--tx-border-soft)] bg-[var(--tx-card-bg)]/85 px-2.5 py-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--tx-text-muted)]">
                  <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isId
                      ? 'Nomor nota dibuat otomatis saat disimpan'
                      : 'Receipt number is auto-generated on save'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (onToggleManualReceipt) onToggleManualReceipt(true);
                    window.requestAnimationFrame(() => {
                      receiptInputRef.current?.focus();
                    });
                  }}
                  className="font-bold text-[var(--tx-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                >
                  {isId ? 'Isi manual?' : 'Manual?'}
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="pos-receipt-number-input"
                    className="text-[11px] font-bold text-[var(--tx-text-secondary)]"
                  >
                    {copy.receiptLabelIncome}{' '}
                    <span className="font-medium text-[var(--tx-text-muted)]">
                      {copy.optionalLabel}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (onToggleManualReceipt) onToggleManualReceipt(false);
                      onChangePosOptions({ receiptNumber: '' });
                      if (onClearValidationError) {
                        onClearValidationError('receiptNumber');
                      }
                    }}
                    className="text-[11px] font-semibold text-[var(--tx-primary-accent)] hover:underline"
                  >
                    {isId ? 'Otomatis' : 'Auto'}
                  </button>
                </div>
                <div className="flex h-9 items-center gap-2 rounded-lg border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 focus-within:border-[var(--tx-primary-accent)]">
                  <Hash
                    className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    ref={receiptInputRef}
                    id="pos-receipt-number-input"
                    type="text"
                    maxLength={40}
                    value={posOptions.receiptNumber || ''}
                    onChange={(e) => {
                      onChangePosOptions({ receiptNumber: e.target.value });
                      if (onClearValidationError) {
                        onClearValidationError('receiptNumber');
                      }
                    }}
                    placeholder={copy.receiptPlaceholder}
                    className="w-full min-w-0 bg-transparent text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                  />
                </div>
              </div>
            )}

            {/* Customer Name (Optional) */}
            <div>
              <label
                htmlFor="pos-customer-name-input"
                className="mb-1 block text-[11px] font-bold text-[var(--tx-text-secondary)]"
              >
                {copy.customerLabelIncome}{' '}
                <span className="font-medium text-[var(--tx-text-muted)]">
                  {copy.optionalLabel}
                </span>
              </label>
              <div className="flex h-9 items-center gap-2 rounded-lg border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 focus-within:border-[var(--tx-primary-accent)]">
                <User
                  className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="pos-customer-name-input"
                  type="text"
                  maxLength={80}
                  value={posOptions.customerName || ''}
                  onChange={(e) =>
                    onChangePosOptions({ customerName: e.target.value })
                  }
                  placeholder={copy.customerPlaceholderIncome}
                  className="w-full min-w-0 bg-transparent text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
                />
              </div>
            </div>

            {/* Additional Notes (Optional) */}
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="pos-notes-input"
                  className="text-[11px] font-bold text-[var(--tx-text-secondary)]"
                >
                  {copy.notesLabel}{' '}
                  <span className="font-medium text-[var(--tx-text-muted)]">
                    {copy.optionalLabel}
                  </span>
                </label>
                <span className="text-[10px] text-[var(--tx-text-muted)] tabular-nums">
                  {notesLength}/300
                </span>
              </div>
              <textarea
                ref={notesTextareaRef}
                id="pos-notes-input"
                rows={2}
                maxLength={300}
                value={posOptions.notes || ''}
                onChange={(e) => {
                  onChangePosOptions({ notes: e.target.value });
                  if (onClearValidationError) {
                    onClearValidationError('notes');
                  }
                }}
                placeholder={copy.notesPlaceholder}
                className="w-full resize-none rounded-lg border border-[var(--tx-border)] bg-[var(--tx-input-bg)] p-2.5 text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Receipt-Style Payment Summary (No Tax / PB1) */}
      <div className="mt-4 rounded-xl border border-[var(--tx-border-soft)] bg-[var(--tx-surface-secondary)] p-3.5 tabular-nums">
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-[var(--tx-text-secondary)]">
              Subtotal
            </span>
            <span className="font-bold text-[var(--tx-text-primary)]">
              {formatRupiah(discountSummary.subtotal, true)}
            </span>
          </div>

          {discountSummary.discountAmount > 0 && (
            <div className="flex items-center justify-between gap-2 text-[var(--tx-primary-accent)]">
              <span className="min-w-0 truncate font-medium">
                {isId ? 'Diskon' : 'Discount'}
                {discountSummary.discountLabel
                  ? ` (${discountSummary.discountLabel})`
                  : ''}
              </span>
              <span className="shrink-0 font-extrabold">
                -{formatRupiah(discountSummary.discountAmount)}
              </span>
            </div>
          )}
        </div>

        <div className="my-2.5 border-t border-dashed border-[var(--tx-border-hover)]" />

        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-extrabold text-[var(--tx-text-primary)]">
            Total
          </span>
          <span className="text-lg font-extrabold tracking-tight text-[var(--tx-text-primary)] sm:text-xl">
            {formatRupiah(discountSummary.finalTotal, true)}
          </span>
        </div>
      </div>

      {/* Bottom Checkout Actions */}
      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSubmitOrder({ openReceiptOnSuccess: false })}
          disabled={!canCheckout}
          className="btn-press inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--tx-primary)] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[var(--tx-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{copy.savingBtn}</span>
            </>
          ) : (
            <span>{copy.saveIncomeBtn}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSubmitOrder({ openReceiptOnSuccess: true })}
          disabled={!canCheckout}
          aria-label={isId ? 'Simpan & Cetak Struk' : 'Save & Print Receipt'}
          title={isId ? 'Simpan & Cetak Struk' : 'Save & Print Receipt'}
          className="btn-press inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3.5 py-2.5 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-primary-subtle)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isId ? 'Cetak' : 'Print'}</span>
        </button>
      </div>
    </section>
  );
}
