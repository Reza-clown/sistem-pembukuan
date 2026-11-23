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
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] ${
                isActive
                  ? 'bg-[var(--app-primary)] text-white shadow-xs'
                  : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]'
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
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
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <Calculator className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
          <span>{copy.mdrCalculatorBtn}</span>
        </button>

        <button
          type="button"
          onClick={onOpenReconciliation}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <FileCheck2 className="h-3.5 w-3.5 text-[var(--app-info-text)]" aria-hidden="true" />
          <span>{copy.reconciliationBtn}</span>
          {unreconciledCount > 0 && (
            <span className="rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--app-warning-text)] tabular-nums">
              {unreconciledCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
