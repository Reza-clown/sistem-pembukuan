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

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenScheduleModal}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Jadwal Shift' : 'Shift Schedule'}</span>
          <span className="rounded-md bg-[var(--app-surface-secondary)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {todayShiftCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenAttendanceModal}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isId ? 'Presensi Harian' : 'Daily Attendance'}</span>
          <span className="rounded-md bg-[var(--app-success-bg)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--app-success-text)] tabular-nums">
            {todayPresentCount}
          </span>
        </button>
      </div>
    </div>
  );
}
