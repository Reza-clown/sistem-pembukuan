import React from 'react';
import { ArrowUpRight, Landmark, Percent } from 'lucide-react';
import { TAX_SCHEME_OPTIONS } from '../../constants/financialData';
import { ROUNDING_MODE_OPTIONS } from '../../constants/outletSettingsData';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  FieldError,
  SettingsAccordion,
  SettingsSectionCard,
} from './SettingsPrimitives';

export default function TaxBookkeepingSection({
  taxConfig,
  taxExtras,
  bookkeeping,
  plSummary,
  monthlyTaxableIncome = null,
  errors = {},
  onChangeTaxConfig,
  onChangeTaxExtras,
  onChangeBookkeeping,
  onBlurValidate,
  onNavigateReports,
  lang,
}) {
  const isId = lang === 'ID';

  const handleSelectScheme = (schemeId) => {
    const found = TAX_SCHEME_OPTIONS.find((opt) => opt.id === schemeId);
    if (!found) return;
    const nextShortCode =
      found.shortCode ||
      (schemeId === 'pph_final_umkm'
        ? 'PPh 0.5%'
        : schemeId === 'pbjt_restaurant'
          ? 'PB1'
          : taxConfig.shortCode || 'PB1');
    onChangeTaxConfig({
      schemeId,
      taxNameId: found.labelId,
      taxNameEn: found.labelEn,
      shortCode: nextShortCode,
      ratePct: String(found.defaultRatePct),
      taxBaseMode: found.taxBaseMode,
      authorityId: found.authorityId,
      authorityEn: found.authorityEn,
    });
    if (onChangeTaxExtras) {
      onChangeTaxExtras({
        taxEnabled: schemeId !== 'non_taxable',
        taxScheme: found.dbScheme || 'PBJT',
        taxLabel: nextShortCode,
        taxRate: found.defaultRatePct,
      });
    }
  };

  const handleChangeShuReserve = (rawVal) => {
    const num = Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
    onChangeBookkeeping({
      shuReservePct: num,
      shuDistributionPct: 100 - num,
    });
  };

  const actualMonthlyIncome =
    monthlyTaxableIncome !== null && monthlyTaxableIncome !== undefined
      ? Math.max(0, Number(monthlyTaxableIncome) || 0)
      : Math.max(0, Number(plSummary?.netRevenue) || 0);

  const baseDpp =
    taxConfig.taxBaseMode === 'operating_profit'
      ? Math.max(0, Number(plSummary?.operatingProfitBeforeTax) || 0)
      : actualMonthlyIncome;
  const isNonTaxable = taxConfig.schemeId === 'non_taxable';
  const liveRate = isNonTaxable ? 0 : Math.max(0, Number(taxConfig.ratePct) || 0);
  const isInclusiveMode = taxExtras?.taxMode === 'inclusive';
  const simulatedTaxLiability =
    liveRate <= 0
      ? 0
      : isInclusiveMode
        ? Math.round((baseDpp * liveRate) / (100 + liveRate))
        : Math.round((baseDpp * liveRate) / 100);

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="space-y-5">
      {/* Card 1: Regional Tax Scheme & Billing Rules */}
      <SettingsSectionCard
        id="settings-card-tax"
        icon={Percent}
        title={isId ? 'Pajak Penjualan' : 'Sales Tax'}
        rightAction={
          <button
            type="button"
            onClick={onNavigateReports}
            className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]"
          >
            <span>{isId ? 'Laporan Pajak' : 'Tax Reports'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        }
      >
        <div className="space-y-5">
          {/* Compact Live Tax Impact Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] px-4 py-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-primary-accent)]">
                {isId ? 'Estimasi Pajak Bulan Ini' : 'Est. Monthly Tax'}
              </p>
              <p className="mt-0.5 text-xs text-[var(--app-text-secondary)] tabular-nums">
                {formatRupiah(baseDpp, true)} × {liveRate}% ({taxConfig.shortCode || 'PB1'})
                {isInclusiveMode && liveRate > 0 && (
                  <span className="ml-1.5 text-[11px] font-medium text-[var(--app-primary-accent)]">
                    • {isId ? 'Mode Harga Inklusif (pajak termasuk harga jual)' : 'Inclusive price mode'}
                  </span>
                )}
              </p>
            </div>
            <p className="text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(simulatedTaxLiability, true)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="settings-tax-scheme"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Skema Pajak' : 'Tax Scheme'}
              </label>
              <select
                id="settings-tax-scheme"
                value={taxConfig.schemeId}
                onChange={(e) => handleSelectScheme(e.target.value)}
                className={inputClass(false)}
              >
                {TAX_SCHEME_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isId ? opt.labelId : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-tax-rate"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Tarif Pajak (%)' : 'Tax Rate (%)'}
              </label>
              <input
                id="settings-tax-rate"
                type="number"
                step="0.1"
                min="0"
                max="50"
                value={taxConfig.ratePct}
                onChange={(e) => onChangeTaxConfig({ ratePct: e.target.value })}
                onBlur={onBlurValidate}
                className={`${inputClass(Boolean(errors.ratePct))} tabular-nums`}
              />
              <FieldError id="err-tax-rate" message={errors.ratePct} />
            </div>

            <div>
              <label
                htmlFor="settings-tax-due-day"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Tanggal Jatuh Tempo (1–28)' : 'Due Day (1–28)'}
              </label>
              <input
                id="settings-tax-due-day"
                type="number"
                min="1"
                max="28"
                value={taxConfig.dueDayOfMonth}
                onChange={(e) => onChangeTaxConfig({ dueDayOfMonth: e.target.value })}
                onBlur={onBlurValidate}
                className={`${inputClass(Boolean(errors.dueDayOfMonth))} tabular-nums`}
              />
              <FieldError id="err-tax-due" message={errors.dueDayOfMonth} />
            </div>
          </div>

          <SettingsAccordion
            id="accordion-tax-advanced"
            title={
              isId
                ? 'NPWPD, Mode Harga & Service Charge'
                : 'Tax ID, Price Mode & Service Charge'
            }
            hasError={Boolean(errors.taxNameId || errors.serviceChargePct)}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-tax-name"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Nama Pajak' : 'Tax Label'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <input
                  id="settings-tax-name"
                  type="text"
                  value={taxConfig.taxNameId}
                  onChange={(e) =>
                    onChangeTaxConfig({
                      taxNameId: e.target.value,
                      taxNameEn: e.target.value,
                    })
                  }
                  onBlur={onBlurValidate}
                  className={inputClass(Boolean(errors.taxNameId))}
                />
                <FieldError id="err-tax-name" message={errors.taxNameId} />
              </div>

              <div>
                <label
                  htmlFor="settings-tax-shortcode"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Kode di Struk' : 'Short Code'}
                </label>
                <input
                  id="settings-tax-shortcode"
                  type="text"
                  maxLength={10}
                  value={taxConfig.shortCode}
                  onChange={(e) =>
                    onChangeTaxConfig({ shortCode: e.target.value.toUpperCase() })
                  }
                  className={`${inputClass(false)} uppercase`}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-tax-base"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Dasar Hitung (DPP)' : 'Taxable Base'}
                </label>
                <select
                  id="settings-tax-base"
                  value={taxConfig.taxBaseMode}
                  onChange={(e) => onChangeTaxConfig({ taxBaseMode: e.target.value })}
                  className={inputClass(false)}
                >
                  <option value="gross_sales">
                    {isId ? 'Omzet Penjualan Bersih' : 'Net Sales Turnover'}
                  </option>
                  <option value="operating_profit">
                    {isId ? 'Laba Operasional' : 'Operating Profit'}
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="settings-tax-mode"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Mode Harga Menu' : 'Menu Price Mode'}
                </label>
                <select
                  id="settings-tax-mode"
                  value={taxExtras.taxMode}
                  onChange={(e) => onChangeTaxExtras({ taxMode: e.target.value })}
                  className={inputClass(false)}
                >
                  <option value="exclusive">
                    {isId ? 'Eksklusif (Tambah di luar harga)' : 'Exclusive'}
                  </option>
                  <option value="inclusive">
                    {isId ? 'Inklusif (Termasuk harga menu)' : 'Inclusive'}
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="settings-tax-authority"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Instansi Pemungut' : 'Tax Authority'}
                </label>
                <input
                  id="settings-tax-authority"
                  type="text"
                  value={taxConfig.authorityId}
                  onChange={(e) =>
                    onChangeTaxConfig({
                      authorityId: e.target.value,
                      authorityEn: e.target.value,
                    })
                  }
                  className={inputClass(false)}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-tax-npwpd"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'NPWPD / NPWP' : 'Tax ID (NPWPD)'}
                </label>
                <input
                  id="settings-tax-npwpd"
                  type="text"
                  value={taxConfig.npwpd}
                  onChange={(e) => onChangeTaxConfig({ npwpd: e.target.value })}
                  placeholder="P.2.0041928.11.04"
                  className={`${inputClass(false)} tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-tax-service-charge"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  Service Charge (%)
                </label>
                <input
                  id="settings-tax-service-charge"
                  type="number"
                  step="0.5"
                  min="0"
                  max="25"
                  value={taxExtras.serviceChargePct}
                  onChange={(e) =>
                    onChangeTaxExtras({ serviceChargePct: e.target.value })
                  }
                  onBlur={onBlurValidate}
                  className={`${inputClass(Boolean(errors.serviceChargePct))} tabular-nums`}
                />
                <FieldError
                  id="err-service-charge"
                  message={errors.serviceChargePct}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-tax-rounding"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Pembulatan Struk' : 'Bill Rounding'}
                </label>
                <select
                  id="settings-tax-rounding"
                  value={taxExtras.roundingMode}
                  onChange={(e) =>
                    onChangeTaxExtras({ roundingMode: e.target.value })
                  }
                  className={inputClass(false)}
                >
                  {ROUNDING_MODE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {isId ? opt.labelId : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </SettingsAccordion>
        </div>
      </SettingsSectionCard>

      {/* Card 2: Bookkeeping Targets & SHU Appropriation */}
      <SettingsSectionCard
        id="settings-card-bookkeeping"
        icon={Landmark}
        title={isId ? 'Target & Pembukuan' : 'Targets & Bookkeeping'}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-book-daily-target"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Target Omzet Harian (IDR)' : 'Daily Sales Target (IDR)'}
              </label>
              <div
                className={`flex h-11 items-center gap-2 rounded-xl border bg-[var(--app-input-bg)] px-3.5 ${
                  errors.dailyRevenueTarget
                    ? 'border-[var(--app-danger-border)]'
                    : 'border-[var(--app-border)]'
                }`}
              >
                <span className="text-xs font-bold text-[var(--app-text-muted)]">Rp</span>
                <input
                  id="settings-book-daily-target"
                  type="text"
                  inputMode="numeric"
                  value={formatThousandDots(bookkeeping.dailyRevenueTarget, true)}
                  onChange={(e) =>
                    onChangeBookkeeping({
                      dailyRevenueTarget: parseRupiahInput(e.target.value),
                    })
                  }
                  onBlur={onBlurValidate}
                  className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums focus:outline-none"
                />
              </div>
              <FieldError id="err-daily-target" message={errors.dailyRevenueTarget} />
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
                min="0"
                max="100"
                value={bookkeeping.netMarginTargetPct}
                onChange={(e) =>
                  onChangeBookkeeping({ netMarginTargetPct: e.target.value })
                }
                onBlur={onBlurValidate}
                className={`${inputClass(Boolean(errors.netMarginTargetPct))} tabular-nums`}
              />
              <FieldError id="err-margin-target" message={errors.netMarginTargetPct} />
            </div>
          </div>

          <SettingsAccordion
            id="accordion-bookkeeping-advanced"
            title={
              isId
                ? 'Tutup Buku, Ambang Stok & Pembagian SHU'
                : 'Closing Day, Stock Alert & SHU Split'
            }
            hasError={Boolean(
              errors.lowStockThresholdPct ||
                errors.closingDayOfMonth ||
                errors.shuSplit,
            )}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-book-low-stock"
                    className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Ambang Stok Menipis' : 'Low Stock Threshold'}
                  </label>
                  <input
                    id="settings-book-low-stock"
                    type="number"
                    min="1"
                    max="100"
                    value={bookkeeping.lowStockThresholdPct}
                    onChange={(e) =>
                      onChangeBookkeeping({ lowStockThresholdPct: e.target.value })
                    }
                    onBlur={onBlurValidate}
                    className={`${inputClass(Boolean(errors.lowStockThresholdPct))} tabular-nums`}
                  />
                  <FieldError id="err-low-stock" message={errors.lowStockThresholdPct} />
                </div>

                <div>
                  <label
                    htmlFor="settings-book-closing-day"
                    className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Tanggal Tutup Buku (1–28)' : 'Closing Day (1–28)'}
                  </label>
                  <input
                    id="settings-book-closing-day"
                    type="number"
                    min="1"
                    max="28"
                    value={bookkeeping.closingDayOfMonth}
                    onChange={(e) =>
                      onChangeBookkeeping({ closingDayOfMonth: e.target.value })
                    }
                    onBlur={onBlurValidate}
                    className={`${inputClass(Boolean(errors.closingDayOfMonth))} tabular-nums`}
                  />
                  <FieldError id="err-closing-day" message={errors.closingDayOfMonth} />
                </div>
              </div>

              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--app-text-primary)]">
                    {isId ? 'Alokasi Laba Bersih (SHU)' : 'Net Profit Split (SHU)'}
                  </p>
                  <span className="text-[11px] font-bold text-[var(--app-text-muted)] tabular-nums">
                    {Number(bookkeeping.shuReservePct || 0) +
                      Number(bookkeeping.shuDistributionPct || 0)}
                    % / 100%
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="settings-book-shu-reserve"
                      className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Cadangan Kas (%)' : 'Cash Reserve (%)'}
                    </label>
                    <input
                      id="settings-book-shu-reserve"
                      type="number"
                      min="0"
                      max="100"
                      value={bookkeeping.shuReservePct}
                      onChange={(e) => handleChangeShuReserve(e.target.value)}
                      className={`${inputClass(Boolean(errors.shuSplit))} tabular-nums`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-book-shu-dist"
                      className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Bagi Hasil Owner (%)' : 'Owner Share (%)'}
                    </label>
                    <input
                      id="settings-book-shu-dist"
                      type="number"
                      min="0"
                      max="100"
                      value={bookkeeping.shuDistributionPct}
                      onChange={(e) => {
                        const num = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                        onChangeBookkeeping({
                          shuDistributionPct: num,
                          shuReservePct: 100 - num,
                        });
                      }}
                      className={`${inputClass(Boolean(errors.shuSplit))} tabular-nums`}
                    />
                  </div>
                </div>

                <div
                  aria-hidden="true"
                  className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[var(--app-divider)]"
                >
                  <div
                    className="bg-[var(--app-text-secondary)] transition-[width]"
                    style={{ width: `${Math.min(100, Math.max(0, bookkeeping.shuReservePct))}%` }}
                  />
                  <div
                    className="bg-[var(--app-primary)] transition-[width]"
                    style={{
                      width: `${Math.min(100, Math.max(0, bookkeeping.shuDistributionPct))}%`,
                    }}
                  />
                </div>
                <FieldError id="err-shu-split" message={errors.shuSplit} />
              </div>
            </div>
          </SettingsAccordion>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
