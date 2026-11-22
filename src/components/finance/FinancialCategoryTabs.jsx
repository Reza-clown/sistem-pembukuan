import React from 'react';
import { BookOpenCheck, FileSpreadsheet, Layers } from 'lucide-react';
import { FINANCIAL_CATEGORY_TABS } from '../../constants/financialData';

export default function FinancialCategoryTabs({
  activeTab,
  onSelectTab,
  tabCounts,
  activeViewMode, // 'ledger' | 'pnl_statement' | 'cash_flow'
  onChangeViewMode,
  onOpenAdjustmentModal,
  canAdjust,
  lang,
}) {
  const isId = lang === 'ID';

  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      {/* 5 Account Category Tabs */}
      <div
        role="tablist"
        aria-label={isId ? 'Kategori Akun Keuangan' : 'Financial Account Categories'}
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
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                isActive
                  ? 'bg-[#C24615] text-white shadow-xs dark:bg-[#D9531E]'
                  : 'border border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <span>{isId ? tab.labelId : tab.labelEn}</span>{' '}
              <span className="tabular-nums opacity-90">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Statement Mode Switchers + Audit Journal Action */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() =>
            onChangeViewMode(activeViewMode === 'pnl_statement' ? 'ledger' : 'pnl_statement')
          }
          aria-pressed={activeViewMode === 'pnl_statement'}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
            activeViewMode === 'pnl_statement'
              ? 'border-[#C24615] bg-[#FFF8F2] text-[#C24615] dark:border-orange-500/60 dark:bg-orange-950/50 dark:text-orange-300'
              : 'border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Struktur Laba Rugi' : 'P&L Statement'}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onChangeViewMode(activeViewMode === 'cash_flow' ? 'ledger' : 'cash_flow')
          }
          aria-pressed={activeViewMode === 'cash_flow'}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
            activeViewMode === 'cash_flow'
              ? 'border-[#C24615] bg-[#FFF8F2] text-[#C24615] dark:border-orange-500/60 dark:bg-orange-950/50 dark:text-orange-300'
              : 'border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Laporan Arus Kas' : 'Cash Flow Report'}</span>
        </button>

        {canAdjust && (
          <button
            type="button"
            onClick={onOpenAdjustmentModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-[#F3C5A8] hover:bg-[#FFF8F2] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? '+ Jurnal Koreksi' : '+ Adjusting Entry'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
