import React from 'react';
import { ArrowDown, ArrowUp, Check } from 'lucide-react';

export default function TransactionTypeSelector({ value, onChange, copy }) {
  const options = [
    {
      id: 'income',
      label: copy.incomeOptionTitle,
      Icon: ArrowDown,
      activeClass:
        'border-[var(--tx-primary)] bg-[var(--tx-primary-light)] text-[#8A3F18] ring-1 ring-[#B85C2A]/20 dark:text-[#F1F5F9] dark:ring-[#FDBA85]/20',
      activeIconWrapClass: 'bg-[var(--tx-primary)] text-white',
      activeBadgeClass: 'text-[var(--tx-primary-accent)]',
      idleClass:
        'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-secondary)] hover:border-[#CBD5E1] hover:bg-[var(--tx-card-bg)] hover:text-[var(--tx-text-primary)] dark:bg-[var(--tx-input-bg)] dark:hover:border-[#475569] dark:hover:bg-[var(--tx-surface-secondary)]',
    },
    {
      id: 'expense',
      label: copy.expenseOptionTitle,
      Icon: ArrowUp,
      activeClass:
        'border-[#B91C1C]/55 bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)] ring-1 ring-[#B91C1C]/15 dark:border-[var(--tx-danger-border)] dark:text-[#F1F5F9] dark:ring-[#F87171]/20',
      activeIconWrapClass: 'bg-[#B91C1C] text-white',
      activeBadgeClass: 'text-[var(--tx-danger-text)]',
      idleClass:
        'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-secondary)] hover:border-[#CBD5E1] hover:bg-[var(--tx-card-bg)] hover:text-[var(--tx-text-primary)] dark:bg-[var(--tx-input-bg)] dark:hover:border-[#475569] dark:hover:bg-[var(--tx-surface-secondary)]',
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
              className={`flex min-h-[52px] items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                isSelected ? option.activeClass : option.idleClass
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isSelected
                      ? option.activeIconWrapClass
                      : 'border border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-secondary)] dark:bg-[var(--tx-surface-secondary)]'
                  }`}
                >
                  <IconComponent className="h-3.5 w-3.5" />
                </span>
                <span className="leading-snug">{option.label}</span>
              </span>

              {isSelected && (
                <Check
                  aria-hidden="true"
                  className={`h-4 w-4 shrink-0 ${option.activeBadgeClass}`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
