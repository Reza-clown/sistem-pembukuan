import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

export default function TransactionTypeSelector({ value, onChange, copy }) {
  const options = [
    {
      id: 'income',
      label: copy.incomeOptionTitle,
      Icon: ArrowDown,
      activeClass:
        'border-[var(--tx-primary)] bg-[var(--tx-primary)] text-white shadow-2xs hover:bg-[var(--tx-primary-hover)]',
      idleClass:
        'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-secondary)]',
    },
    {
      id: 'expense',
      label: copy.expenseOptionTitle,
      Icon: ArrowUp,
      activeClass:
        'border-[var(--app-danger-solid)] bg-[var(--app-danger-solid)] text-white shadow-2xs hover:bg-[var(--app-danger-solid-hover)]',
      idleClass:
        'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-secondary)]',
    },
  ];

  return (
    <div>
      <span
        id="cash-flow-type-label"
        className="mb-2.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--tx-text-secondary)]"
      >
        {copy.cashFlowTypeLabel}
      </span>

      <div
        role="radiogroup"
        aria-labelledby="cash-flow-type-label"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {options.map((option) => {
          const isSelected = value === option.id;
          const IconComponent = option.Icon;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(option.id)}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-center text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                isSelected ? option.activeClass : option.idleClass
              }`}
            >
              <IconComponent
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 ${
                  isSelected ? 'text-white' : 'text-[var(--tx-text-secondary)]'
                }`}
              />
              <span className="leading-snug">{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
