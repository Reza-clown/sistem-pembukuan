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
  canCreateTransaction = true,
  canExportReport = true,
}) {
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  const normalizedPeriodId = period === 'year' ? 'year_2026' : period;
  const selectedPeriod =
    PERIOD_OPTIONS.find((item) => item.id === normalizedPeriodId) ||
    PERIOD_OPTIONS.find((item) => item.id === 'year_2026') ||
    PERIOD_OPTIONS[0];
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
      className="relative z-20 mb-7 flex flex-col gap-5 sm:mb-8 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="min-w-0 anim-fade-in">
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
          {copy.greeting}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--app-text-secondary)]">
          {copy.greetingSub}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 anim-fade-in">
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
            className="btn-press flex h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Calendar
              className="h-4 w-4 text-[var(--app-text-muted)]"
              aria-hidden="true"
            />
            <span>{selectedLabel}</span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--app-text-muted)] transition-transform duration-150 ${
                periodMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {periodMenuOpen && (
            <ul
              role="listbox"
              aria-label={lang === 'ID' ? 'Pilih periode data' : 'Select period'}
              className="anim-pop-in absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] z-30 min-w-[196px] rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-elevated)] p-1.5 shadow-xl"
            >
              {PERIOD_OPTIONS.map((option) => {
                const label = lang === 'ID' ? option.labelId : option.labelEn;
                const isSelected = option.id === normalizedPeriodId;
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

        {canExportReport && (
          <button
            type="button"
            onClick={onDownloadReport}
            className="btn-press flex h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 text-sm font-semibold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Download className="h-4 w-4 text-[var(--app-text-secondary)]" aria-hidden="true" />
            <span>{copy.downloadReportBtn}</span>
          </button>
        )}

        {canCreateTransaction && (
          <button
            type="button"
            onClick={onOpenRecordSale}
            className="btn-press flex h-11 items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 text-sm font-semibold text-white shadow-[0_4px_14px_-3px_rgba(242,92,16,0.32)] transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] dark:shadow-[0_6px_20px_-4px_rgba(242,92,16,0.44)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.recordSaleBtn}</span>
          </button>
        )}
      </div>
    </section>
  );
}
