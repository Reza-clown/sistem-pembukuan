import React from 'react';

export default function TransactionTypeSelector({ value, onChange, copy }) {
  const options = [
    {
      id: 'income',
      label: copy.incomeOptionTitle,
      activeClass:
        'bg-[var(--tx-primary)] text-white shadow-2xs',
      idleClass:
        'text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]',
    },
    {
      id: 'expense',
      label: copy.expenseOptionTitle,
      activeClass:
        'bg-[var(--app-danger-solid)] text-white shadow-2xs',
      idleClass:
        'text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]',
    },
  ];

  return (
    <div
      id="cash-flow-type-label"
      role="radiogroup"
      aria-label={copy.cashFlowTypeLabel}
      className="inline-flex items-center rounded-full border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-1"
    >
      {options.map((option) => {
        const isSelected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(option.id)}
            className={`min-h-[34px] rounded-full px-4 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] ${
              isSelected ? option.activeClass : option.idleClass
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
