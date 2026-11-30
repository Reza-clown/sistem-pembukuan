import React from 'react';
import { Landmark } from 'lucide-react';
import {
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  FieldError,
  SettingsAccordion,
  SettingsSectionCard,
} from './SettingsPrimitives';

export default function TaxBookkeepingSection({
  bookkeeping,
  errors = {},
  onChangeBookkeeping,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';

  const handleChangeShuReserve = (rawVal) => {
    const num = Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
    onChangeBookkeeping({
      shuReservePct: num,
      shuDistributionPct: 100 - num,
    });
  };

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="space-y-5">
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
                        const num = Math.max(
                          0,
                          Math.min(100, Math.round(Number(e.target.value) || 0)),
                        );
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
                    style={{
                      width: `${Math.min(100, Math.max(0, bookkeeping.shuReservePct))}%`,
                    }}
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
