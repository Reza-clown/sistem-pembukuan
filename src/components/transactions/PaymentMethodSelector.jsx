import React from 'react';
import { Building2 } from 'lucide-react';
import {
  NON_CASH_ACCOUNTS,
  PAYMENT_METHODS,
  SALES_CHANNELS,
} from '../../constants/transactionData';

export default function PaymentMethodSelector({
  flowType = 'income',
  channel = 'Toko Fisik',
  paymentMethod,
  paymentAccountId,
  paymentStatus = 'Lunas',
  paymentReference = '',
  onChangeMethod,
  onChangeAccount,
  onChangePaymentStatus,
  onChangePaymentReference,
  error,
  lang,
  copy,
}) {
  const isIncome = flowType === 'income';
  const activeChannelMeta = SALES_CHANNELS.find((ch) => ch.id === channel);

  const visibleMethods = PAYMENT_METHODS.filter((method) => {
    if (!isIncome) {
      return !method.incomeOnly;
    }
    if (activeChannelMeta?.allowedPaymentMethods?.length) {
      return activeChannelMeta.allowedPaymentMethods.includes(method.id);
    }
    return true;
  });

  const isTransfer = paymentMethod === 'Transfer' || paymentMethod === 'non_cash';
  const isShopee = paymentMethod === 'ShopeePay/Transfer Shopee';

  return (
    <div>
      <span
        id="payment-method-group-label"
        className="mb-1.5 block text-xs font-bold text-[var(--tx-text-secondary)]"
      >
        {copy.paymentMethodLabel}
      </span>

      <div
        role="radiogroup"
        aria-labelledby="payment-method-group-label"
        className={`grid gap-2.5 ${
          visibleMethods.length === 1
            ? 'grid-cols-1'
            : visibleMethods.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {visibleMethods.map((method) => {
          const isSelected = paymentMethod === method.id;
          const label = lang === 'ID' ? method.labelId : method.labelEn;

          return (
            <button
              key={method.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChangeMethod(method.id)}
              className={`flex min-h-[52px] items-center justify-center rounded-xl border px-3 py-2.5 text-center text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] sm:text-[13px] ${
                isSelected
                  ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-text-primary)] ring-1 ring-[var(--tx-primary-accent)]/25'
                  : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-secondary)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {isTransfer && (
        <div className="anim-pop-in mt-3 rounded-2xl border border-[var(--tx-info-border)] bg-[var(--tx-info-bg)] p-3.5">
          <label
            htmlFor="payment-account-select"
            className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--tx-text-primary)]"
          >
            <Building2 className="h-3.5 w-3.5 text-[var(--tx-info-text)]" aria-hidden="true" />
            <span>{copy.nonCashAccountLabel}</span>
          </label>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {NON_CASH_ACCOUNTS.map((acc) => {
              const active = paymentAccountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onChangeAccount(acc.id)}
                  aria-pressed={active}
                  className={`min-h-[40px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                    active
                      ? 'border-[var(--app-info-solid)] bg-[var(--app-info-solid)] text-white'
                      : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:border-[var(--app-info-border)]'
                  }`}
                >
                  {lang === 'ID' ? acc.labelId : acc.labelEn}
                </button>
              );
            })}
          </div>

          {(onChangePaymentStatus || onChangePaymentReference) && (
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {onChangePaymentStatus && (
                <div>
                  <label
                    htmlFor="digital-payment-status-select"
                    className="mb-1 block text-[11px] font-bold text-[var(--tx-text-primary)]"
                  >
                    {lang === 'ID' ? 'Status Pembayaran' : 'Payment Status'}
                  </label>
                  <select
                    id="digital-payment-status-select"
                    value={paymentStatus === 'pending' || paymentStatus === 'Pending' ? 'pending' : 'Lunas'}
                    onChange={(e) => onChangePaymentStatus(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--tx-text-primary)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                  >
                    <option value="Lunas">
                      {lang === 'ID' ? 'Lunas' : 'Paid'}
                    </option>
                    <option value="pending">
                      {lang === 'ID' ? 'Pending' : 'Pending'}
                    </option>
                  </select>
                </div>
              )}

              {onChangePaymentReference && (
                <div>
                  <label
                    htmlFor="digital-payment-ref-input"
                    className="mb-1 block text-[11px] font-bold text-[var(--tx-text-primary)]"
                  >
                    {lang === 'ID' ? 'Referensi (Opsional)' : 'Reference (Optional)'}
                  </label>
                  <input
                    id="digital-payment-ref-input"
                    type="text"
                    value={paymentReference}
                    onChange={(e) => onChangePaymentReference(e.target.value)}
                    placeholder="TRF-BCA-9921"
                    className="min-h-[38px] w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-1.5 text-xs font-semibold text-[var(--tx-danger-text)]">
              {error}
            </p>
          )}
        </div>
      )}

      {isShopee && (
        <div className="anim-pop-in mt-3 rounded-2xl border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)]/50 p-3 text-xs text-[var(--tx-text-primary)]">
          <p className="font-bold">
            {lang === 'ID'
              ? 'Settlement otomatis melalui saldo penjual ShopeePay / Transfer Shopee.'
              : 'Auto-settled via Shopee seller balance / ShopeePay transfer.'}
          </p>
          {onChangePaymentReference && (
            <div className="mt-2">
              <label
                htmlFor="shopee-payment-ref-input"
                className="mb-1 block text-[11px] font-bold text-[var(--tx-text-secondary)]"
              >
                {lang === 'ID' ? 'No. Pesanan Shopee (Opsional)' : 'Shopee Order Ref (Optional)'}
              </label>
              <input
                id="shopee-payment-ref-input"
                type="text"
                value={paymentReference}
                onChange={(e) => onChangePaymentReference(e.target.value)}
                placeholder="SHP-261201-001"
                className="min-h-[38px] w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
