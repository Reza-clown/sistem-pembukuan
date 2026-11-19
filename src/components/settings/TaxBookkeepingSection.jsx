import React from 'react';
import { ArrowUpRight, Landmark, Percent } from 'lucide-react';
import { TAX_SCHEME_OPTIONS } from '../../constants/financialData';
import { ROUNDING_MODE_OPTIONS } from '../../constants/outletSettingsData';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import { FieldError, SettingsSectionCard } from './SettingsPrimitives';

export default function TaxBookkeepingSection({
  taxConfig,
  taxExtras,
  bookkeeping,
  plSummary,
  errors = {},
  onChangeTaxConfig,
  onChangeTaxExtras,
  onChangeBookkeeping,
  onBlurValidate,
  onNavigateReports,
  onNavigatePayments,
  lang,
}) {
  const isId = lang === 'ID';

  const handleSelectScheme = (schemeId) => {
    const found = TAX_SCHEME_OPTIONS.find((opt) => opt.id === schemeId);
    if (!found) return;
    onChangeTaxConfig({
      schemeId,
      taxNameId: found.labelId,
      taxNameEn: found.labelEn,
      shortCode:
        schemeId === 'pph_final_umkm'
          ? 'PPh 0.5%'
          : schemeId === 'pbjt_restaurant'
            ? 'PB1'
            : taxConfig.shortCode || 'PB1',
      ratePct: String(found.defaultRatePct),
      taxBaseMode: found.taxBaseMode,
      authorityId: found.authorityId,
      authorityEn: found.authorityEn,
    });
  };

  const handleChangeShuReserve = (rawVal) => {
    const num = Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
    onChangeBookkeeping({
      shuReservePct: num,
      shuDistributionPct: 100 - num,
    });
  };

  const baseDpp =
    taxConfig.taxBaseMode === 'operating_profit'
      ? Math.max(0, Number(plSummary?.operatingProfitBeforeTax || 80140000))
      : Math.max(0, Number(plSummary?.netRevenue || 245450000));
  const liveRate = Math.max(0, Number(taxConfig.ratePct) || 0);
  const simulatedTaxLiability = Math.round((baseDpp * liveRate) / 100);

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[#F8FAFC] px-3.5 text-sm font-semibold text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 dark:bg-[#0F1420] dark:text-slate-100 dark:focus:bg-slate-900 ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-600'
        : 'border-slate-200 focus:border-[#C24615] focus:ring-[#C24615]/15 dark:border-slate-700 dark:focus:border-orange-400'
    }`;

  return (
    <div className="space-y-6">
      {/* Card 1: Regional Tax Scheme & Billing Rules */}
      <SettingsSectionCard
        id="settings-card-tax"
        icon={Percent}
        title={isId ? 'Skema Pajak Daerah & Tarif Penjualan' : 'Regional Tax Scheme & Billing'}
        subtitle={
          isId
            ? 'Tersinkron langsung dengan modul Laporan Keuangan (PB1/PBJT) dan tampilan struk kasir.'
            : 'Synced directly with Financial Reports (PB1/PBJT) and cashier receipt lines.'
        }
        rightAction={
          <button
            type="button"
            onClick={onNavigateReports}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>{isId ? 'Buka Laporan Pajak' : 'Open Tax Reports'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        }
      >
        <div className="space-y-5">
          {/* Live Tax Impact Strip */}
          <div className="rounded-2xl border border-orange-200/80 bg-orange-50/70 p-4 dark:border-orange-900/50 dark:bg-orange-950/25">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C24615] dark:text-orange-300">
                  {isId ? 'Simulasi Dampak Pajak Bulan Berjalan' : 'Live Current-Month Tax Projection'}
                </p>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">
                  {isId
                    ? `Dasar Pengenaan (DPP): ${formatRupiah(baseDpp, true)} x Tarif ${liveRate}% (${taxConfig.shortCode || 'PB1'})`
                    : `Tax Base: ${formatRupiah(baseDpp, true)} x ${liveRate}% Rate (${taxConfig.shortCode || 'PB1'})`}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isId ? 'Estimasi Kewajiban' : 'Estimated Obligation'}
                </p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(simulatedTaxLiability, true)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="settings-tax-scheme"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Pilih Skema Pajak Gerai' : 'Select Outlet Tax Scheme'}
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
                htmlFor="settings-tax-name"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Nama Jenis Pajak' : 'Tax Label'} <span className="text-rose-600">*</span>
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-tax-shortcode"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Kode Singkat' : 'Short Code'}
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
                  htmlFor="settings-tax-rate"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Tarif (%)' : 'Rate (%)'}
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
            </div>

            <div>
              <label
                htmlFor="settings-tax-base"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Dasar Pengenaan Pajak (DPP)' : 'Taxable Base'}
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
                  {isId ? 'Laba Operasional Sebelum Pajak' : 'Operating Profit Before Tax'}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-tax-due-day"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Tanggal Jatuh Tempo Bulanan (1-28)' : 'Monthly Due Day (1-28)'}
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

            <div>
              <label
                htmlFor="settings-tax-authority"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Instansi Pemungut Pajak' : 'Tax Authority'}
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
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'NPWPD / NPWP Gerai' : 'Outlet Tax ID (NPWPD)'}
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

            {/* Pricing & Rounding */}
            <div>
              <label
                htmlFor="settings-tax-mode"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Perhitungan Pajak di Menu POS' : 'Menu Price Tax Mode'}
              </label>
              <select
                id="settings-tax-mode"
                value={taxExtras.taxMode}
                onChange={(e) => onChangeTaxExtras({ taxMode: e.target.value })}
                className={inputClass(false)}
              >
                <option value="exclusive">
                  {isId
                    ? 'Eksklusif (Pajak ditambahkan di luar harga menu)'
                    : 'Exclusive (Tax added on top of menu price)'}
                </option>
                <option value="inclusive">
                  {isId
                    ? 'Inklusif (Harga menu sudah termasuk pajak)'
                    : 'Inclusive (Tax included in menu price)'}
                </option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-tax-service-charge"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Service Charge (%)' : 'Service Charge (%)'}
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
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
          </div>
        </div>
      </SettingsSectionCard>

      {/* Card 2: Bookkeeping Targets & SHU Appropriation */}
      <SettingsSectionCard
        id="settings-card-bookkeeping"
        icon={Landmark}
        title={isId ? 'Target Pembukuan & Alokasi SHU' : 'Bookkeeping Targets & SHU Split'}
        subtitle={
          isId
            ? 'Menentukan target performa harian gerai, ambang peringatan stok inventaris, dan pembagian laba bersih pasca-pajak.'
            : 'Configure daily revenue & margin targets, default stock alert threshold, and post-tax SHU reserve split.'
        }
        rightAction={
          <button
            type="button"
            onClick={onNavigatePayments}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>{isId ? 'Atur Rekening & Settlement' : 'Manage QRIS & Settlement'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-book-daily-target"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Target Omzet Penjualan Harian (IDR)' : 'Daily Sales Revenue Target (IDR)'}
              </label>
              <div
                className={`flex h-11 items-center gap-2 rounded-xl border bg-[#F8FAFC] px-3.5 dark:bg-[#0F1420] ${
                  errors.dailyRevenueTarget
                    ? 'border-rose-400 dark:border-rose-600'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className="text-xs font-bold text-slate-500">Rp</span>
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
                  className="w-full bg-transparent text-sm font-extrabold text-slate-900 tabular-nums focus:outline-none dark:text-white"
                />
              </div>
              <FieldError id="err-daily-target" message={errors.dailyRevenueTarget} />
            </div>

            <div>
              <label
                htmlFor="settings-book-margin-target"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Target Margin Laba Bersih (%)' : 'Net Profit Margin Target (%)'}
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

            <div>
              <label
                htmlFor="settings-book-low-stock"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId
                  ? 'Ambang Peringatan Stok Menipis (%)'
                  : 'Default Low Stock Alert Threshold (%)'}
              </label>
              <input
                id="settings-book-low-stock"
                type="number"
                min="5"
                max="80"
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
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Tanggal Tutup Buku Bulanan (1-28)' : 'Monthly Book Closing Day (1-28)'}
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

          {/* SHU Split Editor */}
          <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-[#0F1420]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                {isId
                  ? 'Pembagian Laba Bersih Pasca-Pajak (Alokasi SHU)'
                  : 'Post-Tax Net Profit Allocation (SHU Split)'}
              </p>
              <span className="text-[11px] font-bold text-slate-500 tabular-nums dark:text-slate-400">
                {Number(bookkeeping.shuReservePct || 0) +
                  Number(bookkeeping.shuDistributionPct || 0)}
                % / 100%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-book-shu-reserve"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Cadangan Kas & Reinvestasi (%)' : 'Expansion Reserve (%)'}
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
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Bagi Hasil Owner & Mitra (%)' : 'Owner & Partner Split (%)'}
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
              className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
            >
              <div
                className="bg-[#121621] transition-[width] dark:bg-slate-400"
                style={{ width: `${Math.min(100, Math.max(0, bookkeeping.shuReservePct))}%` }}
              />
              <div
                className="bg-[#C24615] transition-[width]"
                style={{
                  width: `${Math.min(100, Math.max(0, bookkeeping.shuDistributionPct))}%`,
                }}
              />
            </div>

            <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>
                {isId ? 'Cadangan Ekspansi:' : 'Reserve:'} {bookkeeping.shuReservePct}%
              </span>
              <span>
                {isId ? 'Distribusi Owner:' : 'Owner Share:'} {bookkeeping.shuDistributionPct}%
              </span>
            </div>
            <FieldError id="err-shu-split" message={errors.shuSplit} />
          </div>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
