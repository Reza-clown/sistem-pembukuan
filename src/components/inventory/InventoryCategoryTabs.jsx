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
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                isActive
                  ? 'bg-[var(--app-primary)] text-white shadow-xs hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]'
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
        className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
      >
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{copy.historyReportBtn}</span>
        <span className="rounded-md bg-[var(--app-surface-secondary)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--app-text-primary)] tabular-nums">
          {movementsCount}
        </span>
      </button>
    </div>
  );
}
