import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  getDaysInMonth,
  getMonthBoundsYmd,
  getWibTodayYmd,
  getYearBoundsYmd,
  resolvePeriodDisplayLabel,
  shiftWibYmd,
} from '../../utils/transactionFilters';

const MONTHS_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTHS_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseYmdParts(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map((v) => Number.parseInt(v, 10));
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { year: y, month: m, day: d };
}

function detectPeriodMode(period, customStartDate, customEndDate) {
  if (period === 'all') return 'all';
  if (period === 'today') return 'day';
  if (period === 'month') return 'month';
  if (period === 'year' || /^(year_)?\d{4}$/.test(String(period || ''))) {
    return 'year';
  }
  if (period === 'custom') {
    const s = parseYmdParts(customStartDate);
    const e = parseYmdParts(customEndDate);
    if (s && e) {
      if (customStartDate === customEndDate) return 'day';
      if (
        s.year === e.year &&
        s.month === 1 &&
        s.day === 1 &&
        e.month === 12 &&
        e.day === 31
      ) {
        return 'year';
      }
      if (
        s.year === e.year &&
        s.month === e.month &&
        s.day === 1 &&
        e.day === getDaysInMonth(s.year, s.month)
      ) {
        return 'month';
      }
    }
    return 'custom';
  }
  return 'all';
}

export default function PeriodDropdown({
  period,
  onChangePeriod,
  customStartDate = '',
  onChangeCustomStartDate,
  customEndDate = '',
  onChangeCustomEndDate,
  availableYears = [],
  dateRangeError = '',
  lang = 'ID',
  align = 'left',
  className = '',
  triggerClassName = '',
  buttonId,
  compact = false,
  variant = 'popover',
}) {
  const isId = lang === 'ID';
  const isInline = variant === 'inline';
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const todayYmd = getWibTodayYmd();
  const todayParts = parseYmdParts(todayYmd) || { year: 2026, month: 12, day: 11 };

  const [activeTab, setActiveTab] = useState(() =>
    detectPeriodMode(period, customStartDate, customEndDate),
  );
  const [dayValue, setDayValue] = useState(() =>
    period === 'custom' && customStartDate && customStartDate === customEndDate
      ? customStartDate
      : todayYmd,
  );
  const [pickerYear, setPickerYear] = useState(() => {
    if (period === 'year_2025' || period === '2025') return 2025;
    if (/^(year_)?(\d{4})$/.test(String(period || ''))) {
      return Number.parseInt(String(period).replace('year_', ''), 10);
    }
    const s = parseYmdParts(customStartDate);
    return s?.year || todayParts.year;
  });
  const [yearWindowEnd, setYearWindowEnd] = useState(todayParts.year);
  const [draftStart, setDraftStart] = useState(() => customStartDate || todayYmd);
  const [draftEnd, setDraftEnd] = useState(() => customEndDate || todayYmd);
  const [localError, setLocalError] = useState('');
  const [popoverCoords, setPopoverCoords] = useState(null);

  const syncDraftsFromProps = useCallback(() => {
    const latestToday = getWibTodayYmd();
    const latestParts = parseYmdParts(latestToday) || { year: 2026, month: 12, day: 11 };
    const mode = detectPeriodMode(period, customStartDate, customEndDate);
    setActiveTab(mode);
    setLocalError('');

    if (period === 'today') {
      setDayValue(latestToday);
    } else if (
      period === 'custom' &&
      customStartDate &&
      customStartDate === customEndDate
    ) {
      setDayValue(customStartDate);
    } else {
      setDayValue(latestToday);
    }

    const s = parseYmdParts(customStartDate);
    if (period === 'year_2025' || period === '2025') {
      setPickerYear(2025);
    } else if (/^(year_)?(\d{4})$/.test(String(period || ''))) {
      setPickerYear(Number.parseInt(String(period).replace('year_', ''), 10));
    } else if (s?.year) {
      setPickerYear(s.year);
    } else {
      setPickerYear(latestParts.year);
    }

    setYearWindowEnd(latestParts.year);
    setDraftStart(customStartDate || latestToday);
    setDraftEnd(customEndDate || customStartDate || latestToday);
  }, [period, customStartDate, customEndDate]);

  const updatePopoverPosition = useCallback(() => {
    if (typeof window === 'undefined' || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popW = Math.min(296, Math.max(256, window.innerWidth - 16));
    let left = align === 'right' ? rect.right - popW : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - popW - 8));

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openAbove = spaceBelow < 270 && spaceAbove > spaceBelow;

    setPopoverCoords({
      left,
      width: popW,
      top: openAbove ? undefined : Math.min(rect.bottom + 6, window.innerHeight - 16),
      bottom: openAbove ? Math.max(8, window.innerHeight - rect.top + 6) : undefined,
    });
  }, [align]);

  useEffect(() => {
    if (isInline || !open) return undefined;

    updatePopoverPosition();

    const handleOutside = (event) => {
      const target = event.target;
      const inTrigger = rootRef.current && rootRef.current.contains(target);
      const inPopover = popoverRef.current && popoverRef.current.contains(target);
      if (!inTrigger && !inPopover) {
        setOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    const handleReposition = () => updatePopoverPosition();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isInline, open, updatePopoverPosition]);

  const triggerLabel = useMemo(
    () =>
      resolvePeriodDisplayLabel({
        period,
        customStartDate,
        customEndDate,
        lang,
      }),
    [period, customStartDate, customEndDate, lang],
  );

  const monthLabels = isId ? MONTHS_SHORT_ID : MONTHS_SHORT_EN;

  const yearOptions = useMemo(() => {
    const set = new Set([
      yearWindowEnd - 2,
      yearWindowEnd - 1,
      yearWindowEnd,
    ]);
    for (const y of availableYears || []) {
      const num = Number.parseInt(String(y), 10);
      if (Number.isFinite(num) && num >= 2000 && num <= 2100) {
        set.add(num);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [yearWindowEnd, availableYears]);

  const applySingleDay = (targetYmd) => {
    if (!parseYmdParts(targetYmd)) return;
    setDayValue(targetYmd);
    setDraftStart(targetYmd);
    setDraftEnd(targetYmd);
    onChangeCustomStartDate?.(targetYmd);
    onChangeCustomEndDate?.(targetYmd);
    onChangePeriod(targetYmd === todayYmd ? 'today' : 'custom');
  };

  const applyMonthSelection = (year, month) => {
    const { startDate, endDate } = getMonthBoundsYmd(year, month);
    setDraftStart(startDate);
    setDraftEnd(endDate);
    onChangeCustomStartDate?.(startDate);
    onChangeCustomEndDate?.(endDate);
    onChangePeriod('custom');
    if (!isInline) {
      setOpen(false);
    }
  };

  const applyYearSelection = (year) => {
    const { startDate, endDate } = getYearBoundsYmd(year);
    setDraftStart(startDate);
    setDraftEnd(endDate);
    onChangeCustomStartDate?.(startDate);
    onChangeCustomEndDate?.(endDate);
    onChangePeriod('custom');
    if (!isInline) {
      setOpen(false);
    }
  };

  const applyCustomRange = () => {
    if (!draftStart || !draftEnd) {
      setLocalError(
        isId ? 'Isi tanggal Dari dan Sampai.' : 'Fill both From and To dates.',
      );
      return;
    }
    if (draftEnd < draftStart) {
      setLocalError(
        isId
          ? 'Tanggal Sampai tidak boleh sebelum Dari.'
          : 'End date cannot precede start date.',
      );
      return;
    }
    setLocalError('');
    onChangeCustomStartDate?.(draftStart);
    onChangeCustomEndDate?.(draftEnd);
    onChangePeriod(
      draftStart === todayYmd && draftEnd === todayYmd ? 'today' : 'custom',
    );
    setOpen(false);
  };

  const activeMode = detectPeriodMode(period, customStartDate, customEndDate);
  const activeStartParts = parseYmdParts(customStartDate);
  const activeMonthYear =
    period === 'month'
      ? { year: todayParts.year, month: todayParts.month }
      : activeMode === 'month' && activeStartParts
        ? { year: activeStartParts.year, month: activeStartParts.month }
        : null;
  const activeYearValue =
    period === 'year'
      ? todayParts.year
      : /^(year_)?(\d{4})$/.test(String(period || ''))
        ? Number.parseInt(String(period).replace('year_', ''), 10)
        : activeMode === 'year' && activeStartParts
          ? activeStartParts.year
          : null;

  const tabs = [
    { id: 'all', label: isId ? 'Semua' : 'All' },
    { id: 'day', label: isId ? 'Hari' : 'Day' },
    { id: 'month', label: isId ? 'Bulan' : 'Month' },
    { id: 'year', label: isId ? 'Tahun' : 'Year' },
    { id: 'custom', label: isId ? 'Atur' : 'Range' },
  ];

  const heightClass = compact ? 'h-10 min-h-[40px]' : 'h-11 min-h-[44px]';

  const handleSelectTab = (tabId) => {
    setLocalError('');
    if (tabId === 'all') {
      setActiveTab('all');
      onChangePeriod('all');
      if (!isInline) {
        setOpen(false);
      }
      return;
    }

    setActiveTab(tabId);
    if (tabId === 'day') {
      const targetDay =
        period === 'custom' &&
        customStartDate &&
        customStartDate === customEndDate
          ? customStartDate
          : todayYmd;
      setDayValue(targetDay);
      applySingleDay(targetDay);
      return;
    }

    if (isInline) {
      if (tabId === 'month' && !activeMonthYear) {
        const y = pickerYear || todayParts.year;
        setPickerYear(y);
        applyMonthSelection(y, todayParts.month);
      } else if (tabId === 'year' && !activeYearValue) {
        applyYearSelection(pickerYear || todayParts.year);
      } else if (tabId === 'custom') {
        const nextStart = draftStart || customStartDate || todayYmd;
        const nextEnd = draftEnd || customEndDate || nextStart;
        setDraftStart(nextStart);
        setDraftEnd(nextEnd);
        onChangeCustomStartDate?.(nextStart);
        onChangeCustomEndDate?.(nextEnd);
        onChangePeriod('custom');
      }
    }
  };

  const panelBody = (
    <>
      {/* Mode Body */}
      {activeTab === 'day' && (
        <div className={isInline ? 'space-y-2' : 'mt-2.5 space-y-2'}>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applySingleDay(shiftWibYmd(dayValue, -1))}
              aria-label={isId ? 'Hari sebelumnya' : 'Previous day'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label={isId ? 'Pilih tanggal' : 'Pick date'}
              value={dayValue}
              onChange={(e) => {
                if (e.target.value) {
                  applySingleDay(e.target.value);
                }
              }}
              className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-bold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => applySingleDay(shiftWibYmd(dayValue, 1))}
              aria-label={isId ? 'Hari berikutnya' : 'Next day'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            {isInline && (
              <button
                type="button"
                onClick={() => applySingleDay(todayYmd)}
                className={`h-9 shrink-0 rounded-xl border px-2.5 text-[11px] font-bold transition-colors ${
                  dayValue === todayYmd
                    ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                    : 'border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:border-[var(--app-primary-border)]'
                }`}
              >
                {isId ? 'Hari Ini' : 'Today'}
              </button>
            )}
          </div>
          {!isInline && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  applySingleDay(todayYmd);
                  setOpen(false);
                }}
                className={`min-h-[30px] rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${
                  dayValue === todayYmd
                    ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:border-[var(--app-primary-border)]'
                }`}
              >
                {isId ? 'Hari Ini' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[30px] rounded-lg bg-[var(--app-primary)] px-3 text-[11px] font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
              >
                {isId ? 'Selesai' : 'Done'}
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'month' && (
        <div className={isInline ? 'space-y-2' : 'mt-2.5 space-y-2'}>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPickerYear((y) => y - 1)}
              aria-label={isId ? 'Tahun sebelumnya' : 'Previous year'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {pickerYear}
            </span>
            <button
              type="button"
              onClick={() => setPickerYear((y) => y + 1)}
              aria-label={isId ? 'Tahun berikutnya' : 'Next year'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {monthLabels.map((mLabel, idx) => {
              const monthNum = idx + 1;
              const isActiveMonth =
                activeMonthYear &&
                activeMonthYear.year === pickerYear &&
                activeMonthYear.month === monthNum;
              return (
                <button
                  key={mLabel}
                  type="button"
                  onClick={() => applyMonthSelection(pickerYear, monthNum)}
                  className={`min-h-[32px] rounded-lg text-xs font-bold transition-colors ${
                    isActiveMonth
                      ? 'bg-[var(--app-primary)] text-white shadow-2xs'
                      : isInline
                        ? 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)]'
                        : 'bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)]'
                  }`}
                >
                  {mLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'year' && (
        <div className={isInline ? 'space-y-2' : 'mt-2.5 space-y-2'}>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setYearWindowEnd((y) => y - 1)}
              aria-label={isId ? 'Geser tahun lebih lama' : 'Older years'}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="text-[11px] font-bold text-[var(--app-text-secondary)]">
              {isId ? 'Pilih Tahun' : 'Select Year'}
            </span>
            <button
              type="button"
              onClick={() => setYearWindowEnd((y) => y + 1)}
              aria-label={isId ? 'Geser tahun lebih baru' : 'Newer years'}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {yearOptions.map((yVal) => {
              const isActiveYear = activeYearValue === yVal;
              return (
                <button
                  key={yVal}
                  type="button"
                  onClick={() => applyYearSelection(yVal)}
                  className={`min-h-[34px] rounded-xl text-xs font-extrabold tabular-nums transition-colors ${
                    isActiveYear
                      ? 'bg-[var(--app-primary)] text-white shadow-2xs'
                      : isInline
                        ? 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)]'
                        : 'bg-[var(--app-surface-secondary)] text-[var(--app-text-primary)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)]'
                  }`}
                >
                  {yVal}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'custom' && (
        <div className={isInline ? 'space-y-2' : 'mt-2.5 space-y-2.5'}>
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label
                htmlFor={`${buttonId || 'period'}-start`}
                className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Dari' : 'From'}
              </label>
              <input
                id={`${buttonId || 'period'}-start`}
                type="date"
                value={draftStart}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setDraftStart(nextStart);
                  setLocalError('');
                  if (isInline) {
                    onChangeCustomStartDate?.(nextStart);
                    onChangePeriod('custom');
                  }
                }}
                className="h-9 w-full min-w-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-[11px] font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor={`${buttonId || 'period'}-end`}
                className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Sampai' : 'To'}
              </label>
              <input
                id={`${buttonId || 'period'}-end`}
                type="date"
                value={draftEnd}
                onChange={(e) => {
                  const nextEnd = e.target.value;
                  setDraftEnd(nextEnd);
                  setLocalError('');
                  if (isInline) {
                    onChangeCustomEndDate?.(nextEnd);
                    onChangePeriod('custom');
                  }
                }}
                className="h-9 w-full min-w-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2 text-[11px] font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>
          </div>

          {(localError || dateRangeError) && (
            <p
              role="alert"
              className="text-[11px] font-semibold text-[var(--app-danger-text)]"
            >
              {localError || dateRangeError}
            </p>
          )}

          {!isInline && (
            <button
              type="button"
              onClick={applyCustomRange}
              className="flex min-h-[36px] w-full items-center justify-center rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
            >
              {isId ? 'Terapkan' : 'Apply'}
            </button>
          )}
        </div>
      )}
    </>
  );

  if (isInline) {
    return (
      <div className={`min-w-0 space-y-2 ${className}`}>
        <div
          id={buttonId}
          role="group"
          aria-label={isId ? 'Pilih periode' : 'Select period'}
          className="grid grid-cols-5 gap-1 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectTab(tab.id)}
                className={`min-h-[36px] min-w-0 rounded-xl px-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] sm:text-xs ${
                  isSelected
                    ? 'bg-[var(--app-primary)] text-white shadow-xs'
                    : 'text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab !== 'all' && (
          <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-2.5">
            {panelBody}
          </div>
        )}
      </div>
    );
  }

  const popoverNode = open ? (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={isId ? 'Filter periode' : 'Period filter'}
      style={
        popoverCoords
          ? {
              position: 'fixed',
              left: `${popoverCoords.left}px`,
              width: `${popoverCoords.width}px`,
              top:
                popoverCoords.top !== undefined
                  ? `${popoverCoords.top}px`
                  : undefined,
              bottom:
                popoverCoords.bottom !== undefined
                  ? `${popoverCoords.bottom}px`
                  : undefined,
            }
          : { position: 'fixed', visibility: 'hidden' }
      }
      className="anim-pop-in z-[120] rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-2.5 shadow-xl"
    >
      {/* 5 Mode Tabs */}
      <div
        role="tablist"
        aria-label={isId ? 'Mode periode' : 'Period mode'}
        className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--app-surface-secondary)] p-1"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectTab(tab.id)}
              className={`min-h-[30px] rounded-lg px-1.5 text-[11px] font-bold transition-colors ${
                isSelected
                  ? 'bg-[var(--app-primary)] text-white shadow-2xs'
                  : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {panelBody}
    </div>
  ) : null;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={buttonId}
        type="button"
        onClick={() => {
          if (open) {
            setOpen(false);
            return;
          }
          syncDraftsFromProps();
          updatePopoverPosition();
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          isId ? `Periode: ${triggerLabel}` : `Period: ${triggerLabel}`
        }
        className={`btn-press inline-flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${heightClass} ${triggerClassName}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Calendar
            className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]"
            aria-hidden="true"
          />
          <span className="truncate">{triggerLabel}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {popoverNode && typeof document !== 'undefined'
        ? createPortal(popoverNode, document.body)
        : null}
    </div>
  );
}
