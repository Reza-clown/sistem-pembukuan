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
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                isActive
                  ? 'bg-[#C24615] text-white shadow-xs dark:bg-[#D9531E]'
                  : 'border border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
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
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-[#F3C5A8] hover:bg-[#FFF8F2] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.importManualBtn}</span>
        </button>

        <button
          type="button"
          onClick={onOpenComplaints}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50/70 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ShieldAlert className="h-3.5 w-3.5 text-[#C24615] dark:text-orange-400" aria-hidden="true" />
          <span>
            {isId ? 'Komplain Aktif' : 'Active Complaints'} ({openComplaintsCount})
          </span>
        </button>
      </div>
    </div>
  );
}
