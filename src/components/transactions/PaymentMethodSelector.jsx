import React from 'react';
import { Banknote, Building2, Info, QrCode } from 'lucide-react';
import { NON_CASH_ACCOUNTS, PAYMENT_METHODS } from '../../constants/transactionData';

const ICON_MAP = {
  Banknote,
  QrCode,
};

export default function PaymentMethodSelector({
  paymentMethod,
  paymentAccountId,
  paymentStatus = 'confirmed',
  paymentReference = '',
  flowType,
  onChangeMethod,
  onChangeAccount,
  onChangePaymentStatus,
  onChangePaymentReference,
  error,
  lang,
  copy,
}) {
  const isIncome = flowType === 'income';

  return (
    <div>
      <span
        id="payment-method-group-label"
        className="mb-2 block text-xs font-bold text-[var(--tx-text-primary)]"
      >
        {copy.paymentMethodLabel}
      </span>

      <div
        role="radiogroup"
        aria-labelledby="payment-method-group-label"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {PAYMENT_METHODS.map((method) => {
          const isSelected = paymentMethod === method.id;
          const IconComponent = ICON_MAP[method.icon] || Banknote;
          const label = lang === 'ID' ? method.labelId : method.labelEn;
          const desc =
            lang === 'ID'
              ? isIncome
                ? method.descIncomeId
                : method.descExpenseId
              : isIncome
                ? method.descIncomeEn
                : method.descExpenseEn;

          return (
            <button
              key={method.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChangeMethod(method.id)}
              className={`flex min-h-[72px] items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                isSelected
                  ? 'border-[var(--tx-primary)] bg-[var(--tx-primary-subtle)] ring-1 ring-[var(--app-primary)]/20 dark:border-[var(--tx-primary)] dark:bg-[var(--app-primary-light)]/45 dark:ring-[var(--app-primary-accent)]/20'
                  : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-secondary)]'
              }`}
            >
              {/* Radio indicator circle */}
              <span
                aria-hidden="true"
                className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  isSelected
                    ? 'border-[var(--tx-primary-accent)] bg-[var(--tx-input-bg)]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)]'
                }`}
              >
                {isSelected && (
                  <span className="h-2 w-2 rounded-full bg-[var(--tx-primary-accent)]" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <IconComponent
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 ${
                      isSelected
                        ? 'text-[var(--tx-primary-accent)]'
                        : 'text-[var(--tx-text-muted)]'
                    }`}
                  />
                  <span className="text-xs font-bold text-[var(--tx-text-primary)] sm:text-[13px]">
                    {label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[var(--tx-text-secondary)]">
                  {desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-account channel picker when Transfer / QRIS is selected */}
      {paymentMethod === 'non_cash' && (
        <div className="mt-3 rounded-2xl border border-[var(--tx-info-border)] bg-[var(--tx-info-bg)] p-3.5">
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
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                    active
                      ? 'border-[var(--app-info-solid)] bg-[var(--app-info-solid)] text-white dark:border-[var(--app-info-border)] dark:bg-[var(--app-info-bg)] dark:text-[var(--app-text-primary)]'
                      : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:border-[var(--app-info-border)]'
                  }`}
                >
                  {lang === 'ID' ? acc.labelId : acc.labelEn}
                </button>
              );
            })}
          </div>

          {(onChangePaymentStatus || onChangePaymentReference) && (
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {onChangePaymentStatus && (
                <div>
                  <label
                    htmlFor="digital-payment-status-select"
                    className="mb-1 block text-[11px] font-bold text-[var(--tx-text-primary)]"
                  >
                    {lang === 'ID' ? 'Status Pembayaran Digital' : 'Digital Payment Status'}
                  </label>
                  <select
                    id="digital-payment-status-select"
                    value={paymentStatus}
                    onChange={(e) => onChangePaymentStatus(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--tx-text-primary)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                  >
                    <option value="confirmed">
                      {lang === 'ID'
                        ? 'Terkonfirmasi (Lunas)'
                        : 'Confirmed (Paid)'}
                    </option>
                    <option value="pending">
                      {lang === 'ID'
                        ? 'Menunggu Pembayaran (Pending)'
                        : 'Pending Confirmation'}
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
                    {lang === 'ID'
                      ? 'Referensi Pembayaran (Opsional)'
                      : 'Payment Reference (Optional)'}
                  </label>
                  <input
                    id="digital-payment-ref-input"
                    type="text"
                    value={paymentReference}
                    onChange={(e) => onChangePaymentReference(e.target.value)}
                    placeholder="Contoh: QRIS-REF-9921"
                    className="min-h-[38px] w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          <p className="mt-2.5 flex items-start gap-1.5 text-[11px] font-medium text-[var(--tx-info-text)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.nonCashRuleHint}</span>
          </p>

          {error && (
            <p role="alert" className="mt-1.5 text-xs font-semibold text-[var(--tx-danger-text)]">
              {error}
            </p>
          )}
        </div>
      )}

      {paymentMethod === 'cash' && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[var(--tx-text-secondary)]">
          <Info className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
          <span>{copy.cashRuleHint}</span>
        </p>
      )}
    </div>
  );
}
