import React, { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { AMOUNT_PRESETS } from '../../constants/transactionData';
import { formatThousandDots, parseRupiahInput } from '../../utils/currency';

export default function TransactionAmountInput({
  amount,
  onChangeAmount,
  onClearAmount,
  flowType,
  error,
  lang,
  copy,
}) {
  const inputRef = useRef(null);
  const pendingDigitsBeforeCursorRef = useRef(null);

  const isIncome = flowType === 'income';
  const formattedValue = formatThousandDots(amount);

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

  const inputBorderTheme = error
    ? 'border-[var(--tx-danger-text)] ring-2 ring-[var(--app-danger)]/20'
    : isIncome
      ? 'border-[var(--tx-border)] focus-within:border-[var(--tx-primary-accent)] focus-within:ring-2 focus-within:ring-[var(--app-primary-accent)]/15'
      : 'border-[var(--tx-border)] focus-within:border-[var(--tx-danger-text)] focus-within:ring-2 focus-within:ring-[var(--app-danger)]/15';

  const isId = lang !== 'EN';
  const amountFieldLabel = isIncome
    ? copy.amountLabel
    : isId
      ? 'Total Pengeluaran'
      : 'Total Expense';

  return (
    <div>
      <label
        htmlFor="transaction-amount-input"
        className="mb-2 block text-xs font-bold text-[var(--tx-text-secondary)]"
      >
        {amountFieldLabel}
      </label>

      {/* Prominent Rupiah numeric field */}
      <div
        className={`flex min-h-[58px] items-center gap-2 rounded-2xl border bg-[var(--tx-input-bg)] px-4 py-2 transition-colors ${inputBorderTheme}`}
      >
        <span
          aria-hidden="true"
          className="text-lg font-bold text-[var(--tx-text-secondary)] select-none"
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
          className="w-full min-w-0 bg-transparent text-2xl font-extrabold tracking-tight text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums sm:text-[28px]"
        />
        {amount > 0 && (
          <button
            type="button"
            onClick={() => (onClearAmount ? onClearAmount() : onChangeAmount(0))}
            aria-label={copy.clearAmountLabel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-border)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {error && (
        <p
          id="transaction-amount-error"
          role="alert"
          className="mt-1.5 text-xs font-semibold text-[var(--tx-danger-text)]"
        >
          {error}
        </p>
      )}

      {/* Quick additive nominal buttons (Expense mode / when enabled) */}
      {!isIncome && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {AMOUNT_PRESETS.additive.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => handleAddPreset(preset.value)}
              className="min-h-[32px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3 py-1 text-xs font-semibold text-[var(--tx-text-primary)] transition-colors hover:border-[var(--tx-primary)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] tabular-nums"
            >
              {lang === 'ID' ? preset.labelId : preset.labelEn}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
