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
  flowType,
  onChangeMethod,
  onChangeAccount,
  error,
  lang,
  copy,
}) {
  const isIncome = flowType === 'income';

  return (
    <div>
      <span
        id="payment-method-group-label"
        className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              className={`flex min-h-[72px] items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] ${
                isSelected
                  ? 'border-[#C24615] bg-[#FFF8F2] ring-1 ring-[#C24615]/30 dark:border-orange-400 dark:bg-orange-950/30 dark:ring-orange-400/20'
                  : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-slate-900/70 dark:hover:border-slate-600 dark:hover:bg-slate-800/80'
              }`}
            >
              {/* Radio indicator circle */}
              <span
                aria-hidden="true"
                className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  isSelected
                    ? 'border-[#C24615] dark:border-orange-400'
                    : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                }`}
              >
                {isSelected && (
                  <span className="h-2 w-2 rounded-full bg-[#C24615] dark:bg-orange-400" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <IconComponent
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 ${
                      isSelected
                        ? 'text-[#C24615] dark:text-orange-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-white sm:text-[13px]">
                    {label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-account channel picker when Transfer / QRIS is selected */}
      {paymentMethod === 'non_cash' && (
        <div className="mt-3 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3.5 dark:border-sky-800/60 dark:bg-sky-950/30">
          <label
            htmlFor="payment-account-select"
            className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200"
          >
            <Building2 className="h-3.5 w-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
            <span>{copy.nonCashAccountLabel}</span>
          </label>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {NON_CASH_ACCOUNTS.map((acc) => {
              const active = paymentAccountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onChangeAccount(acc.id)}
                  aria-pressed={active}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                    active
                      ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-600'
                      : 'border-sky-200 bg-white text-slate-700 hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-600'
                  }`}
                >
                  {lang === 'ID' ? acc.labelId : acc.labelEn}
                </button>
              );
            })}
          </div>

          <p className="mt-2.5 flex items-start gap-1.5 text-[11px] font-medium text-sky-800 dark:text-sky-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.nonCashRuleHint}</span>
          </p>

          {error && (
            <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
              {error}
            </p>
          )}
        </div>
      )}

      {paymentMethod === 'cash' && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span>{copy.cashRuleHint}</span>
        </p>
      )}
    </div>
  );
}
