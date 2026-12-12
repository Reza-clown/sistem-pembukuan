import React from 'react';
import { Percent, Target } from 'lucide-react';
import {
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  FieldError,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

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
              {isId ? 'Target Pendapatan Bulanan (IDR)' : 'Monthly Revenue Target (IDR)'}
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
              {isId ? 'Target Margin Profit (%)' : 'Net Margin Target (%)'}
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
                ? 'Batas minimal persentase profit yang dianggap sehat.'
                : 'Minimum net profit percentage considered healthy.'}
            </p>
            <FieldError id="err-margin-target" message={errors.netMarginTargetPct} />
          </div>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id="settings-card-tax"
        icon={Percent}
        title={isId ? 'Pajak Penjualan (PPN / PB1)' : 'Sales Tax (VAT / PB1)'}
        subtitle={
          isId
            ? 'Atur apakah transaksi POS kasir otomatis menambahkan persentase pajak PPN pada total tagihan.'
            : 'Configure whether POS transactions automatically apply sales tax to the order total.'
        }
      >
        <div className="space-y-4">
          <SettingsToggleSwitch
            id="settings-book-tax-enabled"
            label={
              isId
                ? 'Aktifkan perhitungan pajak PPN di Kasir (POS)'
                : 'Enable sales tax calculation in POS'
            }
            description={
              isId
                ? 'Jika aktif, PPN dihitung otomatis dari subtotal setelah diskon pada panel Catat Transaksi.'
                : 'When enabled, sales tax is calculated automatically from the post-discount subtotal in POS.'
            }
            checked={Boolean(bookkeeping.taxEnabled)}
            onChange={(val) => onChangeBookkeeping({ taxEnabled: val })}
          />

          {Boolean(bookkeeping.taxEnabled) && (
            <div className="max-w-xs">
              <label
                htmlFor="settings-book-tax-rate"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Tarif Pajak PPN (%)' : 'Sales Tax Rate (%)'}
              </label>
              <div
                className={`flex h-11 items-center gap-2 rounded-xl border bg-[var(--app-input-bg)] px-3.5 ${
                  errors.taxRate
                    ? 'border-[var(--app-danger-border)]'
                    : 'border-[var(--app-border)]'
                }`}
              >
                <input
                  id="settings-book-tax-rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={bookkeeping.taxRate ?? 11}
                  onChange={(e) =>
                    onChangeBookkeeping({ taxRate: e.target.value })
                  }
                  onBlur={onBlurValidate}
                  className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums focus:outline-none"
                />
                <span className="text-xs font-bold text-[var(--app-text-muted)]">%</span>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--app-text-muted)]">
                {isId
                  ? 'Contoh: 11 untuk PPN 11%, atau 10 untuk PB1 restoran 10%.'
                  : 'Example: 11 for 11% VAT, or 10 for 10% restaurant tax.'}
              </p>
              <FieldError id="err-tax-rate" message={errors.taxRate} />
            </div>
          )}
        </div>
      </SettingsSectionCard>
    </div>
  );
}
