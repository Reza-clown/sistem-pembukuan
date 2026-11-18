import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

export default function TransactionTypeSelector({ value, onChange, copy }) {
  const options = [
    {
      id: 'income',
      label: copy.incomeOptionTitle,
      Icon: ArrowDown,
      activeClass:
        'border-[#C24615] bg-[#C24615] text-white shadow-xs dark:border-[#C24615] dark:bg-[#C24615]',
      idleClass:
        'border-slate-200 bg-slate-50/90 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800',
    },
    {
      id: 'expense',
      label: copy.expenseOptionTitle,
      Icon: ArrowUp,
      activeClass:
        'border-rose-600 bg-rose-600 text-white shadow-xs dark:border-rose-600 dark:bg-rose-600',
      idleClass:
        'border-slate-200 bg-slate-50/90 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800',
    },
  ];

  return (
    <div>
      <span
        id="cash-flow-type-label"
        className="mb-2.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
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
              className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-center text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] ${
                isSelected ? option.activeClass : option.idleClass
              }`}
            >
              <IconComponent
                className={`h-4 w-4 shrink-0 ${
                  isSelected ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="leading-snug">{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
