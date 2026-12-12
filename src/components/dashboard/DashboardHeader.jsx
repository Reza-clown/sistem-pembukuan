import React from 'react';
import { Download, Plus } from 'lucide-react';
import { PERIOD_OPTIONS } from '../../constants/dashboardData';
import PeriodDropdown from '../common/PeriodDropdown';

export default function DashboardHeader({
  lang,
  copy,
  period,
  onChangePeriod,
  customStartDate = '',
  onChangeCustomStartDate,
  customEndDate = '',
  onChangeCustomEndDate,
  dateRangeError = '',
  onOpenRecordSale,
  onDownloadReport,
  canCreateTransaction = true,
  canExportReport = true,
}) {
  return (
    <header
      aria-label={lang === 'ID' ? 'Header Ringkasan' : 'Summary Header'}
      className="relative z-20 mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="min-w-0 anim-fade-in">
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] sm:text-[28px]">
          {copy.greeting}
        </h1>
        {copy.greetingSub ? (
          <p className="mt-1 text-sm text-[var(--app-text-secondary)]">
            {copy.greetingSub}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2.5 anim-fade-in">
        <PeriodDropdown
          buttonId="dashboard-period-dropdown"
          period={period}
          onChangePeriod={onChangePeriod}
          periodOptions={PERIOD_OPTIONS}
          customStartDate={customStartDate}
          onChangeCustomStartDate={onChangeCustomStartDate}
          customEndDate={customEndDate}
          onChangeCustomEndDate={onChangeCustomEndDate}
          dateRangeError={dateRangeError}
          lang={lang}
          align="right"
          className="min-w-[145px]"
        />

        {canExportReport && (
          <button
            type="button"
            onClick={onDownloadReport}
            className="btn-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Download className="h-4 w-4 text-[var(--app-text-secondary)]" aria-hidden="true" />
            <span>{copy.downloadReportBtn}</span>
          </button>
        )}

        {canCreateTransaction && (
          <button
            type="button"
            onClick={onOpenRecordSale}
            className="btn-press inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.recordSaleBtn}</span>
          </button>
        )}
      </div>
    </header>
  );
}
