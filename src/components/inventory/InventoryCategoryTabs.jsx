import React from 'react';
import { History } from 'lucide-react';

export default function InventoryCategoryTabs({
  activeTab,
  onSelectTab,
  counts,
  movementsCount,
  onOpenStockReport,
  copy,
}) {
  const tabs = [
    { id: 'all', label: copy.tabAll, count: counts.all },
    { id: 'menu', label: copy.tabMenu, count: counts.menu },
    { id: 'raw_material', label: copy.tabRaw, count: counts.raw_material },
    { id: 'packaging', label: copy.tabPackaging, count: counts.packaging },
  ];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div
        role="tablist"
        aria-label={copy.catalogTitle}
        className="flex flex-wrap items-center gap-2"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                isActive
                  ? 'bg-[#E65F2B] text-white shadow-xs dark:bg-[#D9531E]'
                  : 'border border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>{' '}
              <span className="tabular-nums opacity-90">({tab.count})</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onOpenStockReport}
        className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:border-[#F3C5A8] hover:bg-[#FFF8F2] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:border-orange-500/40 dark:hover:bg-orange-950/30 dark:hover:text-orange-300"
      >
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{copy.historyReportBtn}</span>
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-extrabold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
          {movementsCount}
        </span>
      </button>
    </div>
  );
}
