import React from 'react';
import { CalendarClock, ClipboardCheck } from 'lucide-react';
import { STAFF_CATEGORY_TABS } from '../../constants/staffData';

export default function StaffCategoryTabs({
  activeTab,
  onSelectTab,
  counts,
  todayShiftCount,
  todayPresentCount,
  onOpenScheduleModal,
  onOpenAttendanceModal,
  lang,
}) {
  const isId = lang === 'ID';

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div
        role="tablist"
        aria-label={isId ? 'Kategori Tim Gerai' : 'Team Department Categories'}
        className="flex flex-wrap items-center gap-2"
      >
        {STAFF_CATEGORY_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = counts[tab.id] ?? 0;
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
              <span>{isId ? tab.labelId : tab.labelEn}</span>{' '}
              <span className="tabular-nums opacity-90">({count})</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenScheduleModal}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:border-[#F3C5A8] hover:bg-[#FFF8F2] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:border-orange-500/40 dark:hover:bg-orange-950/30 dark:hover:text-orange-300"
        >
          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Jadwal Shift' : 'Shift Schedule'}</span>
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-extrabold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
            {todayShiftCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenAttendanceModal}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-colors hover:border-[#F3C5A8] hover:bg-[#FFF8F2] hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-[#151B28] dark:text-slate-200 dark:hover:border-orange-500/40 dark:hover:bg-orange-950/30 dark:hover:text-orange-300"
        >
          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Presensi Harian' : 'Daily Attendance'}</span>
          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-extrabold text-emerald-800 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
            {todayPresentCount}
          </span>
        </button>
      </div>
    </div>
  );
}
