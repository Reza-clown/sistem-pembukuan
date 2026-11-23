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
    ? 'border-[var(--tx-border)] bg-[var(--tx-primary-subtle)] dark:border-[var(--tx-border)] dark:bg-[var(--tx-surface-secondary)]'
    : 'border-[var(--tx-danger-border)] bg-[#FEF2F2]/45 dark:border-[var(--tx-danger-border)] dark:bg-[var(--tx-surface-secondary)]';

  const inputBorderTheme = error
    ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/20 dark:border-[#F87171] dark:ring-[#F87171]/20'
    : isIncome
      ? 'border-[var(--tx-border)] focus-within:border-[var(--tx-primary)] focus-within:ring-2 focus-within:ring-[#B85C2A]/15 dark:focus-within:border-[var(--tx-primary-accent)] dark:focus-within:ring-[#FDBA85]/15'
      : 'border-[var(--tx-border)] focus-within:border-[#B91C1C] focus-within:ring-2 focus-within:ring-[#B91C1C]/15 dark:focus-within:border-[#F87171] dark:focus-within:ring-[#F87171]/15';

  const badgeTheme = isIncome
    ? 'border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] text-[var(--tx-success-text)]'
    : 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]';

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 transition-colors ${containerTheme}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="transaction-amount-input"
          className="text-[11px] font-bold uppercase tracking-wider text-[var(--tx-text-secondary)]"
        >
          {copy.amountLabel}
        </label>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${badgeTheme}`}
        >
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-current"
          />
          <span>{isIncome ? copy.cashInBadge : copy.cashOutBadge}</span>
        </span>
      </div>

      {/* Prominent Rupiah numeric field */}
      <div
        className={`flex min-h-[64px] items-center gap-2 rounded-2xl border bg-[var(--tx-input-bg)] px-4 py-2 transition-colors ${inputBorderTheme}`}
      >
        <span
          aria-hidden="true"
          className="text-lg font-extrabold text-[var(--tx-text-secondary)] select-none sm:text-xl"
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
          className="w-full min-w-0 bg-transparent text-2xl font-extrabold tracking-tight text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums sm:text-[30px]"
        />
        {amount > 0 && (
          <button
            type="button"
            onClick={() => onChangeAmount(0)}
            aria-label={copy.clearAmountLabel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-border)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {error && (
        <p
          id="transaction-amount-error"
          role="alert"
          className="mt-2 text-xs font-semibold text-[var(--tx-danger-text)]"
        >
          {error}
        </p>
      )}

      {/* Quick additive nominal buttons */}
      <div className="mt-3.5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--tx-text-secondary)]">
            {copy.quickPresetLabel}
          </span>
          {AMOUNT_PRESETS.additive.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => handleAddPreset(preset.value)}
              className="min-h-[34px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tx-text-primary)] transition-colors hover:border-[var(--tx-primary)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] tabular-nums"
            >
              {lang === 'ID' ? preset.labelId : preset.labelEn}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeAmount(defaultPreset.value)}
            className="min-h-[32px] rounded-xl border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] px-3 py-1 text-xs font-bold text-[var(--tx-primary-accent)] transition-colors hover:bg-[#FFE5D0] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] dark:hover:bg-[#5A3527]"
          >
            {lang === 'ID' ? defaultPreset.labelId : defaultPreset.labelEn}
          </button>
          {amount !== 0 && (
            <button
              type="button"
              onClick={() => onChangeAmount(0)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-2.5 py-1 text-xs font-medium text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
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
