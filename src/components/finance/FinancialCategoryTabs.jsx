import React from 'react';
import { BookOpenCheck, FileSpreadsheet, Layers } from 'lucide-react';
import { FINANCIAL_CATEGORY_TABS } from '../../constants/financialData';

export default function FinancialCategoryTabs({
  activeTab,
  onSelectTab,
  tabCounts,
  activeViewMode,
  onChangeViewMode,
  onOpenAdjustmentModal,
  canAdjust,
  hasAccounts = false,
  lang,
}) {
  const isId = lang === 'ID';

  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      {/* 3 Real Category Tabs: Semua, Pemasukan, Pengeluaran */}
      <div
        role="tablist"
        aria-label={isId ? 'Filter Kategori Pos Keuangan' : 'Financial Category Filter'}
        className="flex flex-wrap items-center gap-2"
      >
        {FINANCIAL_CATEGORY_TABS.map((tab) => {
          const isActive = activeTab === tab.id && activeViewMode === 'ledger';
          const count = tabCounts[tab.id] ?? 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                onSelectTab(tab.id);
                if (activeViewMode !== 'ledger') {
                  onChangeViewMode('ledger');
                }
              }}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                isActive
                  ? 'bg-[var(--app-primary)] text-white shadow-xs hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              <span>{isId ? tab.labelId : tab.labelEn}</span>{' '}
              <span className="tabular-nums opacity-90">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Statement Mode Switchers + Adjustment Action */}
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onChangeViewMode(
              activeViewMode === 'pnl_statement' ? 'ledger' : 'pnl_statement',
            )
          }
          aria-pressed={activeViewMode === 'pnl_statement'}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
            activeViewMode === 'pnl_statement'
              ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
              : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Laba Rugi' : 'P&L Statement'}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onChangeViewMode(
              activeViewMode === 'cash_flow' ? 'ledger' : 'cash_flow',
            )
          }
          aria-pressed={activeViewMode === 'cash_flow'}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
            activeViewMode === 'cash_flow'
              ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
              : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Arus Kas' : 'Cash Flow'}</span>
        </button>

        {canAdjust && hasAccounts && (
          <button
            type="button"
            onClick={onOpenAdjustmentModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? '+ Koreksi' : '+ Adjust'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
