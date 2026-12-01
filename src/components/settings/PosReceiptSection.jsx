import React, { useEffect, useState } from 'react';
import { Percent, Plus, Printer, Receipt, Wallet, X } from 'lucide-react';
import { BrandLogoMark } from '../BrandLogo';
import { RECEIPT_WIDTH_OPTIONS } from '../../constants/outletSettingsData';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  FieldError,
  SettingsAccordion,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

export default function PosReceiptSection({
  profile,
  owner,
  pos,
  receipt,
  discount = {},
  errors = {},
  onChangePos,
  onChangeReceipt,
  onChangeDiscount,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';
  const [newDrawerName, setNewDrawerName] = useState('');
  const [drawerNotice, setDrawerNotice] = useState('');
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetType, setNewPresetType] = useState('percent');
  const [newPresetValue, setNewPresetValue] = useState('');
  const [presetNotice, setPresetNotice] = useState('');

  const discountEnabled = discount.enabled !== false;
  const discountDefaultType = discount.defaultType === 'percent' ? 'percent' : 'fixed';
  const allowCashierManual = discount.allowCashierManual !== false;
  const cashierMaxPercent = discount.cashierMaxPercent ?? 20;
  const cashierMaxAmount = discount.cashierMaxAmount ?? 50000;
  const discountPresets = Array.isArray(discount.presets) ? discount.presets : [];

  const handleAddDiscountPreset = () => {
    const cleanLabel = newPresetLabel.trim();
    const numericVal =
      newPresetType === 'percent'
        ? Number(String(newPresetValue).replace(',', '.'))
        : parseRupiahInput(newPresetValue);

    if (!cleanLabel) {
      setPresetNotice(
        isId ? 'Masukkan label preset diskon terlebih dahulu.' : 'Enter a discount preset label first.',
      );
      return;
    }
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      setPresetNotice(
        isId ? 'Nilai diskon harus lebih besar dari 0.' : 'Discount value must be greater than 0.',
      );
      return;
    }
    if (newPresetType === 'percent' && numericVal > 100) {
      setPresetNotice(
        isId ? 'Preset diskon persentase maksimal 100%.' : 'Percentage preset cannot exceed 100%.',
      );
      return;
    }
    if (
      discountPresets.some(
        (p) => String(p.label || '').toLowerCase() === cleanLabel.toLowerCase(),
      )
    ) {
      setPresetNotice(
        isId ? `Preset "${cleanLabel}" sudah terdaftar.` : `Preset "${cleanLabel}" already exists.`,
      );
      return;
    }

    const nextPreset = {
      id: `disc-${Date.now().toString(36)}`,
      label: cleanLabel,
      type: newPresetType,
      value: newPresetType === 'percent' ? Math.round(numericVal * 100) / 100 : Math.round(numericVal),
    };
    setPresetNotice('');
    onChangeDiscount?.({ presets: [...discountPresets, nextPreset] });
    setNewPresetLabel('');
    setNewPresetValue('');
  };

  const handleRemoveDiscountPreset = (presetId) => {
    setPresetNotice('');
    onChangeDiscount?.({
      presets: discountPresets.filter((p) => p.id !== presetId),
    });
  };

  useEffect(() => {
    const cleanupPrintClass = () => {
      document.body.classList.remove('has-receipt-preview');
    };
    window.addEventListener('afterprint', cleanupPrintClass);
    return () => {
      window.removeEventListener('afterprint', cleanupPrintClass);
      cleanupPrintClass();
    };
  }, []);

  const handleAddDrawer = () => {
    const clean = newDrawerName.trim();
    if (!clean) {
      setDrawerNotice(
        isId ? 'Masukkan nama laci kasir terlebih dahulu.' : 'Enter a drawer name first.',
      );
      return;
    }
    if (pos.drawers.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      setDrawerNotice(
        isId ? `Laci "${clean}" sudah terdaftar.` : `Drawer "${clean}" already exists.`,
      );
      return;
    }
    setDrawerNotice('');
    onChangePos({ drawers: [...pos.drawers, clean] });
    setNewDrawerName('');
  };

  const handleRemoveDrawer = (drawerName) => {
    if (pos.drawers.length <= 1) return;
    setDrawerNotice('');
    onChangePos({
      drawers: pos.drawers.filter((d) => d !== drawerName),
    });
  };

  const handleTestPrint = () => {
    document.body.classList.add('has-receipt-preview');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('has-receipt-preview');
    }, 1000);
  };

  const sampleSubtotal = 130000;
  const sampleGrandTotal = sampleSubtotal;

  const isNarrowRoll = receipt.paperWidth === '58mm';

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
      {/* Left 7 Cols: POS Drawer & Receipt Settings */}
      <div className="space-y-5 xl:col-span-7">
        {/* Card 1: Cashier Drawer & Policies */}
        <SettingsSectionCard
          id="settings-card-pos"
          icon={Wallet}
          title={isId ? 'Laci & Aturan Kasir' : 'Cash Drawers & POS Rules'}
        >
          <div className="space-y-5">
            <div>
              <label
                htmlFor="settings-pos-new-drawer"
                className="mb-2 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Laci Kasir Aktif' : 'Active Drawers'}
              </label>
              <div className="mb-2.5 flex flex-wrap gap-2">
                {pos.drawers.map((drawer) => (
                  <span
                    key={drawer}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1 text-xs font-bold text-[var(--app-text-primary)]"
                  >
                    <span>{drawer}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDrawer(drawer)}
                      disabled={pos.drawers.length <= 1}
                      aria-label={isId ? `Hapus ${drawer}` : `Remove ${drawer}`}
                      className="flex h-5 w-5 items-center justify-center rounded-md text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-danger-bg)] hover:text-[var(--app-danger-text)] disabled:opacity-40"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="settings-pos-new-drawer"
                  type="text"
                  value={newDrawerName}
                  onChange={(e) => {
                    setNewDrawerName(e.target.value);
                    if (drawerNotice) setDrawerNotice('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDrawer();
                    }
                  }}
                  placeholder={isId ? 'Nama laci baru (cth: Laci #03)' : 'New drawer name'}
                  className={inputClass(Boolean(errors.posDrawers || drawerNotice))}
                />
                <button
                  type="button"
                  onClick={handleAddDrawer}
                  className="btn-press inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{isId ? 'Tambah' : 'Add'}</span>
                </button>
              </div>
              <FieldError
                id="err-pos-drawers"
                message={errors.posDrawers || drawerNotice}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-pos-opening-cash"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Modal Awal Kas Default (IDR)' : 'Default Opening Float'}
                </label>
                <div
                  className={`flex h-11 items-center gap-2 rounded-xl border bg-[var(--app-input-bg)] px-3.5 ${
                    errors.posOpeningCash
                      ? 'border-[var(--app-danger-border)]'
                      : 'border-[var(--app-border)]'
                  }`}
                >
                  <span className="text-xs font-bold text-[var(--app-text-muted)]">Rp</span>
                  <input
                    id="settings-pos-opening-cash"
                    type="text"
                    inputMode="numeric"
                    value={formatThousandDots(pos.defaultOpeningCash, true)}
                    onChange={(e) =>
                      onChangePos({
                        defaultOpeningCash: parseRupiahInput(e.target.value),
                      })
                    }
                    onBlur={onBlurValidate}
                    aria-invalid={Boolean(errors.posOpeningCash)}
                    aria-describedby={errors.posOpeningCash ? 'err-pos-opening' : undefined}
                    className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums focus:outline-none"
                  />
                </div>
                <FieldError id="err-pos-opening" message={errors.posOpeningCash} />
              </div>

              <div>
                <label
                  htmlFor="settings-pos-station-badge"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Label Terminal Kasir' : 'Station Label'}
                </label>
                <input
                  id="settings-pos-station-badge"
                  type="text"
                  value={isId ? pos.stationBadgeId : pos.stationBadgeEn}
                  onChange={(e) =>
                    onChangePos(
                      isId
                        ? { stationBadgeId: e.target.value }
                        : { stationBadgeEn: e.target.value },
                    )
                  }
                  placeholder={isId ? 'KASIR AKTIF #01' : 'ACTIVE CASHIER #01'}
                  className={inputClass(false)}
                />
              </div>
            </div>

            <SettingsToggleSwitch
              id="settings-pos-auto-deduct"
              label={
                isId
                  ? 'Potong stok bahan resep otomatis'
                  : 'Auto-deduct recipe stock on sale'
              }
              checked={pos.autoDeductRecipeStock}
              onChange={(val) => onChangePos({ autoDeductRecipeStock: val })}
            />

            <SettingsAccordion
              id="accordion-pos-advanced"
              title={
                isId
                  ? 'Otorisasi Pembatalan Nota (Void)'
                  : 'Void Authorization Rules'
              }
              hasError={false}
            >
              <div className="space-y-2">
                <SettingsToggleSwitch
                  id="settings-pos-pin-void"
                  label={
                    isId
                      ? 'Wajib persetujuan Owner saat void nota'
                      : 'Require Owner approval for void'
                  }
                  checked={pos.requirePinForVoid}
                  onChange={(val) => onChangePos({ requirePinForVoid: val })}
                />
                <SettingsToggleSwitch
                  id="settings-pos-void-reason"
                  label={
                    isId
                      ? 'Wajib isi alasan pembatalan nota'
                      : 'Require void reason note'
                  }
                  checked={pos.requireVoidReason}
                  onChange={(val) => onChangePos({ requireVoidReason: val })}
                />
              </div>
            </SettingsAccordion>
          </div>
        </SettingsSectionCard>

        {/* Card 2: Discount Rules & Quick Presets */}
        <SettingsSectionCard
          id="settings-card-discount"
          icon={Percent}
          title={isId ? 'Aturan & Preset Diskon' : 'Discount Rules & Presets'}
        >
          <div className="space-y-4">
            <SettingsToggleSwitch
              id="settings-discount-enabled"
              label={
                isId
                  ? 'Aktifkan fitur diskon di Catat Transaksi'
                  : 'Enable discount feature in Record Transaction'
              }
              checked={discountEnabled}
              onChange={(val) => onChangeDiscount?.({ enabled: val })}
            />

            {discountEnabled && (
              <div className="space-y-4 border-t border-[var(--app-divider)] pt-4">
                <div>
                  <p className="mb-2 text-xs font-bold text-[var(--app-text-secondary)]">
                    {isId ? 'Mode Input Default' : 'Default Input Mode'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { id: 'fixed', label: isId ? 'Nominal (Rp)' : 'Fixed (Rp)' },
                      { id: 'percent', label: isId ? 'Persentase (%)' : 'Percentage (%)' },
                    ].map((modeOpt) => {
                      const active = discountDefaultType === modeOpt.id;
                      return (
                        <button
                          key={modeOpt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onChangeDiscount?.({ defaultType: modeOpt.id })}
                          className={`btn-press min-h-[42px] rounded-xl border px-4 py-2 text-left text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                            active
                              ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                              : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]'
                          }`}
                        >
                          {modeOpt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <SettingsToggleSwitch
                  id="settings-discount-cashier-manual"
                  label={
                    isId
                      ? 'Izinkan kasir input diskon manual'
                      : 'Allow cashier manual discount input'
                  }
                  description={
                    isId
                      ? 'Jika dimatikan, kasir hanya dapat memilih preset diskon resmi dari Owner.'
                      : 'When off, cashiers can only apply official presets configured by Owner.'
                  }
                  checked={allowCashierManual}
                  onChange={(val) => onChangeDiscount?.({ allowCashierManual: val })}
                />

                <div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="settings-discount-max-pct"
                        className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                      >
                        {isId ? 'Maks. Diskon Kasir (%)' : 'Max Cashier Discount (%)'}
                      </label>
                      <div
                        className={`flex h-11 items-center gap-2 rounded-xl border bg-[var(--app-input-bg)] px-3.5 ${
                          errors.discountMaxPercent
                            ? 'border-[var(--app-danger-border)]'
                            : 'border-[var(--app-border)]'
                        }`}
                      >
                        <input
                          id="settings-discount-max-pct"
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={cashierMaxPercent}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const numVal = raw === '' ? 0 : Math.max(0, Math.min(100, Number(raw) || 0));
                            onChangeDiscount?.({ cashierMaxPercent: numVal });
                          }}
                          onBlur={onBlurValidate}
                          aria-invalid={Boolean(errors.discountMaxPercent)}
                          aria-describedby={errors.discountMaxPercent ? 'err-discount-max-pct' : undefined}
                          className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums focus:outline-none"
                        />
                        <span className="text-xs font-bold text-[var(--app-text-muted)]">%</span>
                      </div>
                      <FieldError id="err-discount-max-pct" message={errors.discountMaxPercent} />
                    </div>

                    <div>
                      <label
                        htmlFor="settings-discount-max-amount"
                        className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                      >
                        {isId ? 'Maks. Diskon Kasir (Rp)' : 'Max Cashier Discount (Rp)'}
                      </label>
                      <div
                        className={`flex h-11 items-center gap-2 rounded-xl border bg-[var(--app-input-bg)] px-3.5 ${
                          errors.discountMaxAmount
                            ? 'border-[var(--app-danger-border)]'
                            : 'border-[var(--app-border)]'
                        }`}
                      >
                        <span className="text-xs font-bold text-[var(--app-text-muted)]">Rp</span>
                        <input
                          id="settings-discount-max-amount"
                          type="text"
                          inputMode="numeric"
                          value={formatThousandDots(cashierMaxAmount, true)}
                          onChange={(e) =>
                            onChangeDiscount?.({
                              cashierMaxAmount: parseRupiahInput(e.target.value),
                            })
                          }
                          onBlur={onBlurValidate}
                          aria-invalid={Boolean(errors.discountMaxAmount)}
                          aria-describedby={errors.discountMaxAmount ? 'err-discount-max-amt' : undefined}
                          className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums focus:outline-none"
                        />
                      </div>
                      <FieldError id="err-discount-max-amt" message={errors.discountMaxAmount} />
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--app-text-muted)]">
                    {isId
                      ? 'Ketik 0 pada batas Rp untuk tanpa batas nominal. Batas ini hanya berlaku untuk akun Kasir. Akun Owner tetap bebas mengatur diskon.'
                      : 'Enter 0 in Rp limit for no nominal cap. Limits apply only to Cashier accounts; Owner accounts stay unrestricted.'}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="settings-discount-preset-label"
                    className="mb-2 block text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Preset Diskon Cepat' : 'Quick Discount Presets'}
                  </label>

                  {discountPresets.length > 0 ? (
                    <div className="mb-2.5 flex flex-wrap gap-2">
                      {discountPresets.map((preset) => (
                        <span
                          key={preset.id}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1 text-xs font-bold text-[var(--app-text-primary)]"
                        >
                          <span>{preset.label}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDiscountPreset(preset.id)}
                            aria-label={isId ? `Hapus ${preset.label}` : `Remove ${preset.label}`}
                            className="flex h-5 w-5 items-center justify-center rounded-md text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-danger-bg)] hover:text-[var(--app-danger-text)]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mb-2.5 text-xs text-[var(--app-text-muted)]">
                      {isId
                        ? 'Belum ada preset diskon cepat.'
                        : 'No quick discount presets yet.'}
                    </p>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      id="settings-discount-preset-label"
                      type="text"
                      maxLength={32}
                      value={newPresetLabel}
                      onChange={(e) => {
                        setNewPresetLabel(e.target.value);
                        if (presetNotice) setPresetNotice('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddDiscountPreset();
                        }
                      }}
                      placeholder={isId ? 'Label (cth: Member 15%)' : 'Label (e.g. Member 15%)'}
                      className={`${inputClass(Boolean(presetNotice))} sm:flex-1`}
                    />

                    <div className="flex items-center gap-2">
                      <div className="flex h-11 shrink-0 items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1">
                        {[
                          { id: 'fixed', label: 'Rp' },
                          { id: 'percent', label: '%' },
                        ].map((typeOpt) => {
                          const active = newPresetType === typeOpt.id;
                          return (
                            <button
                              key={typeOpt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setNewPresetType(typeOpt.id);
                                setNewPresetValue('');
                                if (presetNotice) setPresetNotice('');
                              }}
                              className={`h-full rounded-lg px-2.5 text-xs font-bold transition-colors ${
                                active
                                  ? 'bg-[var(--app-card-bg)] text-[var(--app-primary-accent)] shadow-2xs'
                                  : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                              }`}
                            >
                              {typeOpt.label}
                            </button>
                          );
                        })}
                      </div>

                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          newPresetType === 'fixed' && newPresetValue
                            ? formatThousandDots(parseRupiahInput(newPresetValue), true)
                            : newPresetValue
                        }
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (newPresetType === 'percent') {
                            setNewPresetValue(raw.replace(/[^0-9.,]/g, '').slice(0, 5));
                          } else {
                            setNewPresetValue(String(parseRupiahInput(raw) || ''));
                          }
                          if (presetNotice) setPresetNotice('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDiscountPreset();
                          }
                        }}
                        placeholder={newPresetType === 'percent' ? '15' : '10.000'}
                        aria-label={isId ? 'Nilai preset diskon' : 'Preset discount value'}
                        className="h-11 w-24 shrink-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-sm font-bold text-[var(--app-text-primary)] tabular-nums placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary)] focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={handleAddDiscountPreset}
                        className="btn-press inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>{isId ? 'Tambah' : 'Add'}</span>
                      </button>
                    </div>
                  </div>
                  <FieldError id="err-discount-presets" message={presetNotice} />
                </div>
              </div>
            )}
          </div>
        </SettingsSectionCard>

        {/* Card 3: Receipt Layout & Numbering */}
        <SettingsSectionCard
          id="settings-card-receipt"
          icon={Receipt}
          title={isId ? 'Format Struk Thermal' : 'Thermal Receipt Format'}
        >
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Ukuran Kertas' : 'Paper Width'}
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {RECEIPT_WIDTH_OPTIONS.map((opt) => {
                  const active = receipt.paperWidth === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeReceipt({ paperWidth: opt.id })}
                      className={`btn-press min-h-[42px] rounded-xl border px-4 py-2 text-left text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                        active
                          ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]'
                      }`}
                    >
                      {isId ? opt.labelId : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <SettingsToggleSwitch
              id="settings-receipt-auto-print"
              label={
                isId
                  ? 'Cetak struk otomatis setelah simpan'
                  : 'Auto-print slip after saving'
              }
              checked={receipt.autoPrintOnSave}
              onChange={(val) => onChangeReceipt({ autoPrintOnSave: val })}
            />

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="settings-receipt-footer-note"
                  className="block text-xs font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Catatan Kaki Struk' : 'Receipt Footer Note'}
                </label>
                <span className="text-[11px] font-semibold text-[var(--app-text-muted)] tabular-nums">
                  {String(receipt.footerNote || '').length}/220
                </span>
              </div>
              <textarea
                id="settings-receipt-footer-note"
                rows={2}
                value={receipt.footerNote}
                onChange={(e) => onChangeReceipt({ footerNote: e.target.value })}
                onBlur={onBlurValidate}
                aria-invalid={Boolean(errors.receiptFooterNote)}
                className={`w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--app-text-primary)] transition-colors focus:outline-none focus:ring-2 ${
                  errors.receiptFooterNote
                    ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)]'
                    : 'border-[var(--app-border)] focus:border-[var(--app-primary)]'
                }`}
              />
              <FieldError id="err-receipt-footer" message={errors.receiptFooterNote} />
            </div>

            <SettingsAccordion
              id="accordion-receipt-advanced"
              title={
                isId
                  ? 'Kode Nomor Nota & Tampilan Struk'
                  : 'Slip Prefixes & Printed Elements'
              }
              hasError={Boolean(
                errors.receiptInvoicePrefix || errors.receiptExpensePrefix,
              )}
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="settings-receipt-inv-prefix"
                      className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Prefix Penjualan' : 'Sales Prefix'}
                    </label>
                    <input
                      id="settings-receipt-inv-prefix"
                      type="text"
                      maxLength={6}
                      value={receipt.invoicePrefix}
                      onChange={(e) =>
                        onChangeReceipt({ invoicePrefix: e.target.value.toUpperCase() })
                      }
                      onBlur={onBlurValidate}
                      placeholder="INV"
                      className={`${inputClass(Boolean(errors.receiptInvoicePrefix))} uppercase tabular-nums`}
                    />
                    <FieldError
                      id="err-receipt-inv"
                      message={errors.receiptInvoicePrefix}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="settings-receipt-exp-prefix"
                      className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Prefix Pengeluaran' : 'Expense Prefix'}
                    </label>
                    <input
                      id="settings-receipt-exp-prefix"
                      type="text"
                      maxLength={6}
                      value={receipt.expensePrefix}
                      onChange={(e) =>
                        onChangeReceipt({ expensePrefix: e.target.value.toUpperCase() })
                      }
                      onBlur={onBlurValidate}
                      placeholder="EXP"
                      className={`${inputClass(Boolean(errors.receiptExpensePrefix))} uppercase tabular-nums`}
                    />
                    <FieldError
                      id="err-receipt-exp"
                      message={errors.receiptExpensePrefix}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="settings-receipt-header-note"
                      className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Tagline Struk' : 'Header Tagline'}
                    </label>
                    <input
                      id="settings-receipt-header-note"
                      type="text"
                      value={receipt.headerNote}
                      onChange={(e) => onChangeReceipt({ headerNote: e.target.value })}
                      placeholder={isId ? 'Oleh-Oleh Labu Madu & Kopi Khas Cepu' : 'Signature Pumpkin Bakery & Coffee'}
                      className={inputClass(false)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <SettingsToggleSwitch
                    id="settings-receipt-show-logo"
                    label={isId ? 'Logo Pumpkinut di struk' : 'Show logo'}
                    checked={receipt.showLogo}
                    onChange={(val) => onChangeReceipt({ showLogo: val })}
                  />
                  <SettingsToggleSwitch
                    id="settings-receipt-show-address"
                    label={isId ? 'Alamat & WhatsApp gerai' : 'Outlet address & phone'}
                    checked={receipt.showAddressAndPhone}
                    onChange={(val) => onChangeReceipt({ showAddressAndPhone: val })}
                  />
                  <SettingsToggleSwitch
                    id="settings-receipt-show-cashier"
                    label={isId ? 'Nama kasir bertugas' : 'Cashier name'}
                    checked={receipt.showCashierName}
                    onChange={(val) => onChangeReceipt({ showCashierName: val })}
                  />
                  <SettingsToggleSwitch
                    id="settings-receipt-show-social"
                    label={isId ? 'Akun Instagram di bawah struk' : 'Instagram footer'}
                    checked={receipt.showSocialHandle}
                    onChange={(val) => onChangeReceipt({ showSocialHandle: val })}
                  />
                </div>
              </div>
            </SettingsAccordion>
          </div>
        </SettingsSectionCard>
      </div>

      {/* Right 5 Cols: Live Thermal Receipt Preview */}
      <aside
        aria-label={isId ? 'Preview Langsung Struk Thermal' : 'Live Thermal Receipt Preview'}
        className="xl:col-span-5 xl:sticky xl:top-6"
      >
        <div className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3.5">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--app-text-primary)]">
                {isId ? 'Preview Struk' : 'Receipt Preview'}
              </h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                {receipt.paperWidth}
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestPrint}
              className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Uji Cetak' : 'Print Test'}</span>
            </button>
          </div>

          <div className="flex justify-center rounded-2xl bg-[var(--app-surface-secondary)] p-4">
            <div
              className={`print-receipt-area w-full rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 text-[var(--app-text-primary)] shadow-xs transition-[max-width] ${
                isNarrowRoll ? 'max-w-[260px]' : 'max-w-[360px]'
              }`}
            >
              <div className="border-b border-dashed border-[var(--app-border)] pb-3 text-center">
                {receipt.showLogo && (
                  <BrandLogoMark
                    size="md"
                    animated={false}
                    className="mx-auto mb-2 shadow-none"
                  />
                )}
                <p className="text-sm font-extrabold tracking-tight">
                  {profile.displayName || 'PumpkinutFood Khas Cepu'}
                </p>
                {receipt.headerNote && (
                  <p className="mt-0.5 text-[10px] font-semibold text-[var(--app-primary-accent)]">
                    {receipt.headerNote}
                  </p>
                )}
                {receipt.showAddressAndPhone && (
                  <>
                    <p className="mt-1 text-[10px] leading-snug text-[var(--app-text-muted)]">
                      {profile.address}
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-[var(--app-text-muted)]">
                      Telp/WA: {profile.phone}
                    </p>
                  </>
                )}
                <p className="mt-1 text-[10px] font-bold tracking-wider text-[var(--app-text-secondary)]">
                  {isId ? pos.stationBadgeId : pos.stationBadgeEn}
                </p>
              </div>

              <dl className="my-3 space-y-1.5 border-b border-dashed border-[var(--app-border)] pb-3 text-[11px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-text-muted)]">
                    {isId ? 'No. Struk' : 'Slip No.'}
                  </dt>
                  <dd className="font-bold tabular-nums">
                    {`${receipt.invoicePrefix || 'INV'}-20261119-001`}
                  </dd>
                </div>
                {receipt.showCashierName && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--app-text-muted)]">
                      {isId ? 'Kasir' : 'Cashier'}
                    </dt>
                    <dd className="font-semibold">{owner.name}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-text-muted)]">
                    {isId ? 'Laci' : 'Drawer'}
                  </dt>
                  <dd className="font-semibold">{pos.drawers[0] || 'Laci #01'}</dd>
                </div>
              </dl>

              <div className="space-y-1.5 border-b border-dashed border-[var(--app-border)] pb-3 text-[11px]">
                <div className="flex justify-between gap-2 font-semibold">
                  <span>Brownies x2</span>
                  <span className="tabular-nums">{formatRupiah(37000, true)}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs font-extrabold">
                <span>TOTAL</span>
                <span className="text-base tabular-nums">
                  {formatRupiah(sampleGrandTotal, true)}
                </span>
              </div>

              {receipt.footerNote && (
                <p className="mt-3 border-t border-dashed border-[var(--app-border)] pt-3 text-center text-[10px] leading-relaxed text-[var(--app-text-secondary)]">
                  {receipt.footerNote}
                </p>
              )}
              {receipt.showSocialHandle && profile.instagram && (
                <p className="mt-1.5 text-center text-[10px] font-bold text-[var(--app-text-secondary)]">
                  IG: {profile.instagram}
                </p>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
