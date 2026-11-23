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
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
          {copy.greeting}
        </h1>
        <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
          {copy.greetingSub}
        </p>
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--app-text-muted)]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[var(--app-primary-accent)]"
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
            className="flex h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Calendar
              className="h-4 w-4 text-[var(--app-text-muted)]"
              aria-hidden="true"
            />
            <span>{selectedLabel}</span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--app-text-muted)] transition-transform ${
                periodMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {periodMenuOpen && (
            <ul
              role="listbox"
              aria-label={lang === 'ID' ? 'Pilih periode data' : 'Select period'}
              className="absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] z-30 min-w-[196px] rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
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
                          ? 'bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                          : 'text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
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
          className="flex h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-subtle)] hover:text-[var(--app-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{copy.recordSaleBtn}</span>
        </button>

        {/* Export CSV Button */}
        <button
          type="button"
          onClick={onDownloadReport}
          className="flex h-11 items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{copy.downloadReportBtn}</span>
        </button>
      </div>
    </section>
  );
}
