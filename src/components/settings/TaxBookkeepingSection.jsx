import React from 'react';
import { Target } from 'lucide-react';
import {
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import { FieldError, SettingsSectionCard } from './SettingsPrimitives';

export default function TaxBookkeepingSection({
  bookkeeping,
  errors = {},
  onChangeBookkeeping,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';

  const monthlyTargetValue =
    bookkeeping.monthlyRevenueTarget ?? bookkeeping.dailyRevenueTarget ?? 8000000;

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        id="settings-card-bookkeeping"
        icon={Target}
        title={isId ? 'Target Usaha' : 'Business Targets'}
        subtitle={
          isId
            ? 'Patokan target ini digunakan sebagai acuan indikator pada halaman Ringkasan Usaha.'
            : 'These target benchmarks are used as reference indicators on the Dashboard.'
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-book-monthly-target"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Target Omzet Bulanan (IDR)' : 'Monthly Revenue Target (IDR)'}
            </label>
            <div
              className={`flex h-11 items-center gap-2 rounded-xl border bg-[var(--app-input-bg)] px-3.5 transition-colors focus-within:ring-2 ${
                errors.dailyRevenueTarget || errors.monthlyRevenueTarget
                  ? 'border-[var(--app-danger-border)] focus-within:border-[var(--app-danger)] focus-within:ring-[var(--app-danger)]/20'
                  : 'border-[var(--app-border)] focus-within:border-[var(--app-primary)] focus-within:ring-[var(--app-primary)]/15'
              }`}
            >
              <span className="text-xs font-bold text-[var(--app-text-muted)]">Rp</span>
              <input
                id="settings-book-monthly-target"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(monthlyTargetValue, true)}
                onChange={(e) => {
                  const nextAmount = parseRupiahInput(e.target.value);
                  onChangeBookkeeping({
                    monthlyRevenueTarget: nextAmount,
                    dailyRevenueTarget: nextAmount,
                  });
                }}
                onBlur={onBlurValidate}
                className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--app-text-muted)]">
              {isId
                ? 'Rata-rata target penjualan per bulan (misal Rp 8.000.000).'
                : 'Average monthly sales target (e.g. Rp 8,000,000).'}
            </p>
            <FieldError
              id="err-monthly-target"
              message={errors.monthlyRevenueTarget || errors.dailyRevenueTarget}
            />
          </div>

          <div>
            <label
              htmlFor="settings-book-margin-target"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Target Margin Bersih (%)' : 'Net Margin Target (%)'}
            </label>
            <input
              id="settings-book-margin-target"
              type="number"
              step="0.5"
              min="1"
              max="100"
              value={bookkeeping.netMarginTargetPct}
              onChange={(e) =>
                onChangeBookkeeping({ netMarginTargetPct: e.target.value })
              }
              onBlur={onBlurValidate}
              className={`${inputClass(Boolean(errors.netMarginTargetPct))} tabular-nums`}
            />
            <p className="mt-1.5 text-[11px] text-[var(--app-text-muted)]">
              {isId
                ? 'Batas minimal persentase laba bersih yang dianggap sehat.'
                : 'Minimum net profit percentage considered healthy.'}
            </p>
            <FieldError id="err-margin-target" message={errors.netMarginTargetPct} />
          </div>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
