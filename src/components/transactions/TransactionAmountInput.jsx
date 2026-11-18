import React, { useLayoutEffect, useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { AMOUNT_PRESETS } from '../../constants/transactionData';
import { formatThousandDots, parseRupiahInput } from '../../utils/currency';

export default function TransactionAmountInput({
  amount,
  onChangeAmount,
  flowType,
  error,
  lang,
  copy,
}) {
  const inputRef = useRef(null);
  const pendingDigitsBeforeCursorRef = useRef(null);

  const isIncome = flowType === 'income';
  const formattedValue = formatThousandDots(amount);
  const defaultPreset = AMOUNT_PRESETS.quickDefault[flowType] || AMOUNT_PRESETS.quickDefault.income;

  useLayoutEffect(() => {
    const targetCount = pendingDigitsBeforeCursorRef.current;
    const input = inputRef.current;
    if (targetCount === null || !input) return;

    pendingDigitsBeforeCursorRef.current = null;
    if (document.activeElement !== input) return;

    let digitsSeen = 0;
    let nextPos = 0;
    const currentText = input.value;
    while (nextPos < currentText.length && digitsSeen < targetCount) {
      if (/\d/.test(currentText[nextPos])) {
        digitsSeen += 1;
      }
      nextPos += 1;
    }
    input.setSelectionRange(nextPos, nextPos);
  }, [formattedValue]);

  const handleInputChange = (event) => {
    const raw = event.target.value;
    const cursor = event.target.selectionStart ?? raw.length;
    const digitsBefore = raw.slice(0, cursor).replace(/\D/g, '').length;
    pendingDigitsBeforeCursorRef.current = digitsBefore;
    onChangeAmount(parseRupiahInput(raw));
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'Backspace') return;
    const input = inputRef.current;
    if (!input) return;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    if (start !== end || start === 0) return;

    const currentText = input.value;
    if (currentText[start - 1] === '.') {
      event.preventDefault();
      const leftDigits = currentText.slice(0, start - 1).replace(/\D/g, '');
      const rightDigits = currentText.slice(start).replace(/\D/g, '');
      const nextDigits = leftDigits.slice(0, -1) + rightDigits;
      pendingDigitsBeforeCursorRef.current = Math.max(0, leftDigits.length - 1);
      onChangeAmount(parseRupiahInput(nextDigits));
    }
  };

  const handleAddPreset = (delta) => {
    const current = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    onChangeAmount(Math.min(500000000, current + delta));
  };

  const containerTheme = isIncome
    ? 'border-[#FDE2CE] bg-[#FFF8F2] dark:border-orange-500/30 dark:bg-[#1C1815]'
    : 'border-rose-200 bg-[#FFF5F5] dark:border-rose-500/30 dark:bg-[#1E1518]';

  const inputBorderTheme = error
    ? 'border-rose-500 ring-2 ring-rose-500/20 dark:border-rose-400'
    : isIncome
      ? 'border-[#E8C5B0] focus-within:border-[#C24615] focus-within:ring-2 focus-within:ring-[#C24615]/15 dark:border-orange-500/40 dark:focus-within:border-orange-400'
      : 'border-rose-300 focus-within:border-rose-600 focus-within:ring-2 focus-within:ring-rose-500/15 dark:border-rose-500/40 dark:focus-within:border-rose-400';

  const badgeTheme = isIncome
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60'
    : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60';

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 transition-colors ${containerTheme}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="transaction-amount-input"
          className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
        >
          {copy.amountLabel}
        </label>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${badgeTheme}`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              isIncome ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          <span>{isIncome ? copy.cashInBadge : copy.cashOutBadge}</span>
        </span>
      </div>

      {/* Prominent Rupiah numeric field */}
      <div
        className={`flex min-h-[64px] items-center gap-2 rounded-2xl border bg-white px-4 py-2 transition-colors dark:bg-[#121722] ${inputBorderTheme}`}
      >
        <span
          aria-hidden="true"
          className="text-lg font-extrabold text-slate-700 select-none dark:text-slate-300 sm:text-xl"
        >
          Rp
        </span>
        <input
          ref={inputRef}
          id="transaction-amount-input"
          name="amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={formattedValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="0"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'transaction-amount-error' : undefined}
          className="w-full min-w-0 bg-transparent text-2xl font-extrabold tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none tabular-nums dark:text-white dark:placeholder:text-slate-600 sm:text-[30px]"
        />
        {amount > 0 && (
          <button
            type="button"
            onClick={() => onChangeAmount(0)}
            aria-label={copy.clearAmountLabel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {error && (
        <p
          id="transaction-amount-error"
          role="alert"
          className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-400"
        >
          {error}
        </p>
      )}

      {/* Quick additive nominal buttons */}
      <div className="mt-3.5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {copy.quickPresetLabel}
          </span>
          {AMOUNT_PRESETS.additive.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => handleAddPreset(preset.value)}
              className="min-h-[34px] rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-[#C24615] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] tabular-nums dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-200 dark:hover:border-orange-400 dark:hover:text-orange-300"
            >
              {lang === 'ID' ? preset.labelId : preset.labelEn}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeAmount(defaultPreset.value)}
            className="min-h-[32px] rounded-xl border border-[#F3C5A8] bg-[#FFEFE5] px-3 py-1 text-xs font-bold text-[#9A3412] transition-colors hover:bg-[#FDE2CE] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-orange-500/40 dark:bg-orange-950/60 dark:text-orange-300 dark:hover:bg-orange-950"
          >
            {lang === 'ID' ? defaultPreset.labelId : defaultPreset.labelEn}
          </button>
          {amount !== 0 && (
            <button
              type="button"
              onClick={() => onChangeAmount(0)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>{lang === 'ID' ? 'Nolkan' : 'Zero'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
