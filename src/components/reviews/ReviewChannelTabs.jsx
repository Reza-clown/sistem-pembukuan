import React from 'react';
import { FileUp, ShieldAlert } from 'lucide-react';
import { REVIEW_PLATFORMS } from '../../constants/reviewData';

export default function ReviewChannelTabs({
  activeTab,
  onSelectTab,
  tabCounts,
  openComplaintsCount,
  onOpenManualImport,
  onOpenComplaints,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const fmtNum = (n) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(Number(n) || 0);

  const primaryPlatforms = REVIEW_PLATFORMS.filter((p) => p.showAsPrimaryTab);
  const tabs = [
    {
      id: 'all',
      label: isId ? 'Semua Ulasan' : 'All Reviews',
      count: tabCounts.all ?? 0,
    },
    ...primaryPlatforms.map((p) => ({
      id: p.id,
      label: p.label,
      count: tabCounts[p.id] ?? 0,
    })),
  ];

  if ((tabCounts.manual_import ?? 0) > 0) {
    tabs.push({
      id: 'manual_import',
      label: isId ? 'Manual / Impor' : 'Manual / Import',
      count: tabCounts.manual_import,
    });
  }

  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      {/* Platform Filter Tabs */}
      <div
        role="tablist"
        aria-label={isId ? 'Tab Kanal Ulasan' : 'Review Channel Tabs'}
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
              <span className="tabular-nums opacity-90">({fmtNum(tab.count)})</span>
            </button>
          );
        })}
      </div>

      {/* Quick Fallback Import & Active Complaint Counter Actions */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenManualImport}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.importManualBtn}</span>
        </button>

        <button
          type="button"
          onClick={onOpenComplaints}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-danger-border)] hover:bg-[var(--app-danger-bg)] hover:text-[var(--app-danger-text)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <ShieldAlert className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
          <span>
            {isId ? 'Komplain Aktif' : 'Active Complaints'} ({openComplaintsCount})
          </span>
        </button>
      </div>
    </div>
  );
}
