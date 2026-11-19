import React from 'react';
import { Calculator, FileCheck2 } from 'lucide-react';
import { PAYMENT_CHANNEL_TABS } from '../../constants/paymentData';

export default function PaymentChannelTabs({
  activeTab,
  onSelectTab,
  tabCounts,
  unreconciledCount,
  onOpenReconciliation,
  onOpenMdrCalculator,
  lang,
  copy,
}) {
  const isId = lang === 'ID';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label={isId ? 'Filter kategori saluran pembayaran' : 'Payment channel category tabs'}
        className="flex flex-wrap items-center gap-2"
      >
        {PAYMENT_CHANNEL_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = tabCounts?.[tab.id] ?? 0;
          const label = isId ? tab.labelId : tab.labelEn;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] ${
                isActive
                  ? 'bg-[#C24615] text-white shadow-xs'
                  : 'border border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenMdrCalculator}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Calculator className="h-3.5 w-3.5 text-[#C24615] dark:text-orange-300" aria-hidden="true" />
          <span>{copy.mdrCalculatorBtn}</span>
        </button>

        <button
          type="button"
          onClick={onOpenReconciliation}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <FileCheck2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <span>{copy.reconciliationBtn}</span>
          {unreconciledCount > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 tabular-nums dark:bg-amber-950/70 dark:text-amber-300">
              {unreconciledCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
