import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Percent, Printer, QrCode, Receipt, Trash2, Upload, Wallet } from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import { BrandLogoMark } from '../BrandLogo';
import { RECEIPT_WIDTH_OPTIONS } from '../../constants/outletSettingsData';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import { removeProductImageByUrl, uploadQrisImage } from '../../utils/productImageUpload';
import {
  FieldError,
  SettingsAccordion,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

const PREVIEW_SAMPLE_ITEMS = [
  { id: 'sample-brownies', name: 'Brownies', qty: 2, unitPrice: 18500 },
  { id: 'sample-eggroll', name: 'Eggroll', qty: 1, unitPrice: 18000 },
];

export default function PosReceiptSection({
  profile = {},
  owner = {},
  pos = {},
  receipt = {},
  discount = {},
  errors = {},
  onChangePos,
  onChangeReceipt,
  onChangeDiscount,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';
  const [isUploadingQris, setIsUploadingQris] = useState(false);
  const [qrisUploadError, setQrisUploadError] = useState('');
  const qrisFileInputRef = useRef(null);

  const handleSelectQrisFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setQrisUploadError('');
    setIsUploadingQris(true);
    try {
      const previousUrl = String(pos.qrisImageUrl || '').trim();
      const { publicUrl } = await uploadQrisImage(file, { lang });
      onChangePos({ qrisImageUrl: publicUrl });
      if (previousUrl && previousUrl !== publicUrl) {
        void removeProductImageByUrl(previousUrl);
      }
    } catch (err) {
      setQrisUploadError(
        translateErrorMessage(err, {
          fallback: 'Gagal mengunggah gambar QRIS toko.',
          context: 'Upload QRIS Image',
        }),
      );
    } finally {
      setIsUploadingQris(false);
    }
  };

  const handleRemoveQrisImage = () => {
    const previousUrl = String(pos.qrisImageUrl || '').trim();
    onChangePos({ qrisImageUrl: '' });
    if (previousUrl) {
      void removeProductImageByUrl(previousUrl);
    }
  };

  const discountEnabled =
    discount.enabled !== undefined
      ? discount.enabled !== false
      : discount.discountEnabled !== false;
  const allowCashierManual =
    discount.allowCashierManual !== undefined
      ? discount.allowCashierManual !== false
      : discount.allowCashierManualDiscount !== false;
  const cashierMaxPercent =
    discount.cashierMaxPercent ?? discount.cashierMaxDiscountPercent ?? 20;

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

  const handleTestPrint = () => {
    document.body.classList.add('has-receipt-preview');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('has-receipt-preview');
    }, 1000);
  };

  const sampleGrandTotal = PREVIEW_SAMPLE_ITEMS.reduce(
    (sum, item) => sum + item.qty * item.unitPrice,
    0,
  );

  const isNarrowRoll = receipt.paperWidth === '58mm';
  const storeDisplayName =
    String(profile.name || profile.displayName || '').trim() ||
    'PumpkinutFood Khas Cepu';
  const storeAddress = String(profile.address || '').trim();
  const storePhone = String(profile.phone || '').trim();
  const storeInstagram = String(profile.instagram || '').trim();
  const cashierName = String(owner.name || '').trim() || 'Owner';

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
      {/* Left 7 Cols: POS & Receipt Settings */}
      <div className="min-w-0 space-y-5 xl:col-span-7">
        {/* Card 1: Cashier Rules */}
        <SettingsSectionCard
          id="settings-card-pos"
          icon={Wallet}
          title={isId ? 'Aturan Kasir' : 'Cashier Rules'}
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="settings-pos-opening-cash"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Modal Awal Kas Default (IDR)' : 'Default Opening Cash Float (IDR)'}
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
              <p className="mt-1.5 text-[11px] text-[var(--app-text-muted)]">
                {isId
                  ? 'Nominal bawaan saat membuka kas harian.'
                  : 'Default amount prefilled when opening the daily cash register.'}
              </p>
              <FieldError id="err-pos-opening" message={errors.posOpeningCash} />
            </div>
          </div>
        </SettingsSectionCard>

        {/* Card 2: Cashier Discount */}
        <SettingsSectionCard
          id="settings-card-discount"
          icon={Percent}
          title={isId ? 'Diskon Kasir' : 'Cashier Discount'}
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
              onChange={(val) =>
                onChangeDiscount?.({
                  enabled: val,
                  discountEnabled: val,
                  defaultValue: 0,
                })
              }
            />

            {discountEnabled && (
              <SettingsAccordion
                id="accordion-discount-advanced"
                title={isId ? 'Batasan Diskon Kasir' : 'Cashier Discount Limits'}
                hasError={Boolean(errors.discountMaxPercent)}
              >
                <div className="space-y-3.5">
                  <SettingsToggleSwitch
                    id="settings-discount-cashier-manual"
                    label={
                      isId
                        ? 'Izinkan kasir ketik diskon manual'
                        : 'Allow cashier manual discount input'
                    }
                    description={
                      isId
                        ? 'Jika aktif, akun Kasir dapat memberi diskon manual hingga batas maksimal. Jika dimatikan, hanya Owner yang dapat mengatur diskon.'
                        : 'When on, Cashiers can enter manual discounts up to the limit. When off, only Owner can apply discounts.'
                    }
                    checked={allowCashierManual}
                    onChange={(val) =>
                      onChangeDiscount?.({
                        allowCashierManual: val,
                        allowCashierManualDiscount: val,
                      })
                    }
                  />

                  <div>
                    <label
                      htmlFor="settings-discount-max-pct"
                      className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
                    >
                      {isId ? 'Maksimal Diskon Kasir (%)' : 'Maximum Cashier Discount (%)'}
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
                        value={
                          cashierMaxPercent === null || cashierMaxPercent === undefined
                            ? ''
                            : cashierMaxPercent
                        }
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            onChangeDiscount?.({
                              cashierMaxPercent: '',
                              cashierMaxDiscountPercent: '',
                            });
                            return;
                          }
                          const parsed = Number(raw);
                          if (!Number.isFinite(parsed)) return;
                          const numVal = Math.max(0, Math.min(100, parsed));
                          onChangeDiscount?.({
                            cashierMaxPercent: numVal,
                            cashierMaxDiscountPercent: numVal,
                          });
                        }}
                        onBlur={onBlurValidate}
                        aria-invalid={Boolean(errors.discountMaxPercent)}
                        aria-describedby={
                          errors.discountMaxPercent ? 'err-discount-max-pct' : undefined
                        }
                        className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums focus:outline-none"
                      />
                      <span className="text-xs font-bold text-[var(--app-text-muted)]">%</span>
                    </div>
                    <FieldError id="err-discount-max-pct" message={errors.discountMaxPercent} />
                    <p className="mt-1.5 text-[11px] text-[var(--app-text-muted)]">
                      {isId
                        ? 'Hanya berlaku untuk akun Kasir. Akun Owner bebas mengatur diskon.'
                        : 'Applies to Cashier accounts only. Owner accounts can set any discount.'}
                    </p>
                  </div>
                </div>
              </SettingsAccordion>
            )}
          </div>
        </SettingsSectionCard>

        {/* Card 3: Store QRIS Payment Image */}
        <SettingsSectionCard
          id="settings-card-qris"
          icon={QrCode}
          title={isId ? 'Pembayaran QRIS Toko' : 'Store QRIS Payment'}
          subtitle={
            isId
              ? 'Unggah gambar kode QRIS resmi toko agar otomatis tampil di modal konfirmasi pembayaran QRIS kasir.'
              : 'Upload your store QRIS code image so it displays automatically in the POS QRIS payment modal.'
          }
        >
          <div className="space-y-3.5">
            <input
              ref={qrisFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSelectQrisFile}
              className="hidden"
              aria-label={isId ? 'Pilih file gambar QRIS' : 'Choose QRIS image file'}
            />

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--app-border)] bg-white p-2 shadow-2xs">
                {pos.qrisImageUrl ? (
                  <img
                    src={pos.qrisImageUrl}
                    alt={isId ? 'Kode QRIS Toko' : 'Store QRIS Code'}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-center text-stone-400">
                    <QrCode className="h-8 w-8" aria-hidden="true" />
                    <span className="text-[10px] font-bold leading-tight">
                      {isId ? 'Belum ada QRIS' : 'No QRIS yet'}
                    </span>
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isUploadingQris}
                    onClick={() => qrisFileInputRef.current?.click()}
                    className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                  >
                    {isUploadingQris ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isUploadingQris
                        ? isId
                          ? 'Mengunggah...'
                          : 'Uploading...'
                        : pos.qrisImageUrl
                          ? isId
                            ? 'Ganti Gambar QRIS'
                            : 'Replace QRIS Image'
                          : isId
                            ? 'Unggah Gambar QRIS'
                            : 'Upload QRIS Image'}
                    </span>
                  </button>

                  {pos.qrisImageUrl && (
                    <button
                      type="button"
                      disabled={isUploadingQris}
                      onClick={handleRemoveQrisImage}
                      className="btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-bold text-[var(--app-danger-text)] transition-colors hover:opacity-90"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Hapus' : 'Remove'}</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] leading-relaxed text-[var(--app-text-muted)]">
                  {isId
                    ? 'Format JPG, PNG, atau WebP (maks. 5 MB). Jangan lupa klik Simpan Pengaturan setelah mengunggah.'
                    : 'JPG, PNG, or WebP format (max 5 MB). Remember to click Save Settings after uploading.'}
                </p>

                {qrisUploadError && (
                  <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
                    {qrisUploadError}
                  </p>
                )}
              </div>
            </div>
          </div>
        </SettingsSectionCard>

        {/* Card 4: Thermal Receipt Format */}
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
              checked={Boolean(receipt.autoPrintOnSave)}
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
                value={receipt.footerNote || ''}
                onChange={(e) => onChangeReceipt({ footerNote: e.target.value })}
                onBlur={onBlurValidate}
                aria-invalid={Boolean(errors.receiptFooterNote)}
                className={`w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--app-text-primary)] transition-colors focus:outline-none focus:ring-2 ${
                  errors.receiptFooterNote
                    ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
                    : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
                }`}
              />
              <FieldError id="err-receipt-footer" message={errors.receiptFooterNote} />
            </div>
          </div>
        </SettingsSectionCard>
      </div>

      {/* Right 5 Cols: Live Thermal Receipt Preview */}
      <aside
        aria-label={isId ? 'Preview Langsung Struk Thermal' : 'Live Thermal Receipt Preview'}
        className="min-w-0 xl:col-span-5 xl:sticky xl:top-6"
      >
        <div className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3.5">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[var(--app-text-primary)]">
                {isId ? 'Preview Struk' : 'Receipt Preview'}
              </h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                {isNarrowRoll ? '58mm' : '80mm'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestPrint}
              className="btn-press inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Uji Cetak' : 'Print Test'}</span>
            </button>
          </div>

          <div className="flex justify-center overflow-x-auto rounded-2xl bg-[var(--app-surface-secondary)] p-3 sm:p-4">
            <div
              data-paper-width={isNarrowRoll ? '58mm' : '80mm'}
              className={`print-receipt-area min-w-0 w-full rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 text-[var(--app-text-primary)] shadow-xs transition-[max-width] ${
                isNarrowRoll ? 'max-w-[240px]' : 'max-w-[340px]'
              }`}
            >
              <div className="border-b border-dashed border-[var(--app-border)] pb-3 text-center">
                <BrandLogoMark
                  size="md"
                  animated={false}
                  className="mx-auto mb-2 shadow-none"
                />
                <p className="break-words text-sm font-extrabold tracking-tight">
                  {storeDisplayName}
                </p>
                {storeAddress && (
                  <p className="mt-1 break-words text-[10px] leading-snug text-[var(--app-text-muted)]">
                    {storeAddress}
                  </p>
                )}
                {storePhone && (
                  <p className="mt-0.5 text-[10px] font-medium text-[var(--app-text-muted)]">
                    Telp/WA: {storePhone}
                  </p>
                )}
              </div>

              <dl className="my-3 space-y-1.5 border-b border-dashed border-[var(--app-border)] pb-3 text-[11px]">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="shrink-0 text-[var(--app-text-muted)]">
                    {isId ? 'No. Struk' : 'Slip No.'}
                  </dt>
                  <dd className="min-w-0 truncate text-right font-bold tabular-nums">
                    INV-20261119-001
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="shrink-0 text-[var(--app-text-muted)]">
                    {isId ? 'Kasir' : 'Cashier'}
                  </dt>
                  <dd className="min-w-0 truncate text-right font-semibold">
                    {cashierName}
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5 border-b border-dashed border-[var(--app-border)] pb-3 text-[11px]">
                {PREVIEW_SAMPLE_ITEMS.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-baseline justify-between gap-2 font-semibold"
                  >
                    <span className="min-w-0 truncate">
                      {item.name} x{item.qty}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatRupiah(item.qty * item.unitPrice, true)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-2 text-xs font-extrabold">
                <span className="shrink-0">TOTAL</span>
                <span className="shrink-0 text-base tabular-nums">
                  {formatRupiah(sampleGrandTotal, true)}
                </span>
              </div>

              {String(receipt.footerNote || '').trim() && (
                <p className="mt-3 break-words border-t border-dashed border-[var(--app-border)] pt-3 text-center text-[10px] leading-relaxed text-[var(--app-text-secondary)]">
                  {receipt.footerNote}
                </p>
              )}
              {storeInstagram && (
                <p className="mt-1.5 break-words text-center text-[10px] font-bold text-[var(--app-text-secondary)]">
                  IG: {storeInstagram}
                </p>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
