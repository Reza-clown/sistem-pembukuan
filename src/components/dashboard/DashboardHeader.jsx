import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, Download, Plus } from 'lucide-react';
import { PERIOD_OPTIONS } from '../../constants/dashboardData';

export default function DashboardHeader({
  lang,
  copy,
  period,
  onChangePeriod,
  onOpenRecordSale,
  onDownloadReport,
}) {
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  const selectedPeriod =
    PERIOD_OPTIONS.find((item) => item.id === period) || PERIOD_OPTIONS[3];
  const selectedLabel =
    lang === 'ID' ? selectedPeriod.labelId : selectedPeriod.labelEn;

  useEffect(() => {
    if (!periodMenuOpen) return undefined;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setPeriodMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setPeriodMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [periodMenuOpen]);

  return (
    <section
      aria-label={lang === 'ID' ? 'Header Ringkasan' : 'Summary Header'}
      className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
          {copy.greeting}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {copy.greetingSub}
        </p>
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[#D9531E] dark:bg-orange-400"
          />
          <span>{copy.sampleDataNotice}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {/* Period Filter Dropdown */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setPeriodMenuOpen((prev) => !prev)}
            aria-expanded={periodMenuOpen}
            aria-haspopup="listbox"
            aria-label={
              lang === 'ID'
                ? `Filter periode: ${selectedLabel}`
                : `Period filter: ${selectedLabel}`
            }
            className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Calendar
              className="h-4 w-4 text-slate-400 dark:text-slate-400"
              aria-hidden="true"
            />
            <span>{selectedLabel}</span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${
                periodMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {periodMenuOpen && (
            <ul
              role="listbox"
              aria-label={lang === 'ID' ? 'Pilih periode data' : 'Select period'}
              className="absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] z-30 min-w-[196px] rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
            >
              {PERIOD_OPTIONS.map((option) => {
                const label = lang === 'ID' ? option.labelId : option.labelEn;
                const isSelected = option.id === period;
                return (
                  <li key={option.id} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChangePeriod(option.id);
                        setPeriodMenuOpen(false);
                      }}
                      className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{label}</span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Quick Record Transaction Button */}
        <button
          type="button"
          onClick={onOpenRecordSale}
          className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-2xs transition-colors hover:border-[#D9531E]/50 hover:text-[#C24615] focus-visible:outline-2 focus-visible:outline-[#D9531E] dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-200 dark:hover:border-orange-500/50 dark:hover:text-orange-300"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{copy.recordSaleBtn}</span>
        </button>

        {/* Export CSV Button */}
        <button
          type="button"
          onClick={onDownloadReport}
          className="flex h-11 items-center gap-2 rounded-xl bg-[#121621] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1E2436] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9531E] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{copy.downloadReportBtn}</span>
        </button>
      </div>
    </section>
  );
}
