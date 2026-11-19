import React, { useEffect, useState } from 'react';
import { Plus, Printer, Receipt, Wallet, X } from 'lucide-react';
import { RECEIPT_WIDTH_OPTIONS } from '../../constants/outletSettingsData';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  FieldError,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

export default function PosReceiptSection({
  profile,
  owner,
  pos,
  receipt,
  taxConfig,
  taxExtras,
  errors = {},
  onChangePos,
  onChangeReceipt,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';
  const [newDrawerName, setNewDrawerName] = useState('');
  const [drawerNotice, setDrawerNotice] = useState('');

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
  const serviceAmt = Math.round(
    (sampleSubtotal * (Number(taxExtras?.serviceChargePct) || 0)) / 100,
  );
  const taxRate = Number(taxConfig?.ratePct ?? 10);
  const isInclusiveTax = taxExtras?.taxMode === 'inclusive';
  const taxAmt = isInclusiveTax
    ? Math.round((sampleSubtotal * taxRate) / (100 + taxRate))
    : Math.round(((sampleSubtotal + serviceAmt) * taxRate) / 100);
  const sampleGrandTotal = isInclusiveTax
    ? sampleSubtotal + serviceAmt
    : sampleSubtotal + serviceAmt + taxAmt;

  const isNarrowRoll = receipt.paperWidth === '58mm';

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[#F8FAFC] px-3.5 text-sm font-semibold text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 dark:bg-[#0F1420] dark:text-slate-100 dark:focus:bg-slate-900 ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-600'
        : 'border-slate-200 focus:border-[#C24615] focus:ring-[#C24615]/15 dark:border-slate-700 dark:focus:border-orange-400'
    }`;

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      {/* Left 7 Cols: POS Drawer & Receipt Settings */}
      <div className="space-y-6 xl:col-span-7">
        {/* Card 1: Cashier Drawer & Shift Policies */}
        <SettingsSectionCard
          id="settings-card-pos"
          icon={Wallet}
          title={isId ? 'Aturan Laci Kasir & Shift' : 'Cash Drawers & Shift Policy'}
          subtitle={
            isId
              ? 'Mengatur daftar laci kasir aktif, modal awal shift default, batas selisih opname, serta kontrol pembatalan transaksi.'
              : 'Configure active cash drawers, default shift float, opname tolerance, and void authorization rules.'
          }
        >
          <div className="space-y-5">
            {/* Drawers Manager */}
            <div>
              <label
                htmlFor="settings-pos-new-drawer"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Daftar Laci Kasir Aktif' : 'Active Cash Drawers'}
              </label>
              <div className="mb-2.5 flex flex-wrap gap-2">
                {pos.drawers.map((drawer) => (
                  <span
                    key={drawer}
                    className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <span>{drawer}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDrawer(drawer)}
                      disabled={pos.drawers.length <= 1}
                      aria-label={
                        isId ? `Hapus ${drawer}` : `Remove ${drawer}`
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-700 disabled:opacity-40 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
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
                  placeholder={isId ? 'Contoh: Laci #03 (Takeaway)' : 'e.g. Drawer #03'}
                  className={inputClass(Boolean(errors.posDrawers || drawerNotice))}
                />
                <button
                  type="button"
                  onClick={handleAddDrawer}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#121621] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{isId ? 'Tambah Laci' : 'Add Drawer'}</span>
                </button>
              </div>
              <FieldError
                id="err-pos-drawers"
                message={errors.posDrawers || drawerNotice}
              />
            </div>

            {/* Numeric & Shift Inputs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-pos-opening-cash"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Modal Awal Kas Laci Default (IDR)' : 'Default Opening Cash Float (IDR)'}
                </label>
                <div
                  className={`flex h-11 items-center gap-2 rounded-xl border bg-[#F8FAFC] px-3.5 dark:bg-[#0F1420] ${
                    errors.posOpeningCash
                      ? 'border-rose-400 dark:border-rose-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className="text-xs font-bold text-slate-500">Rp</span>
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
                    className="w-full bg-transparent text-sm font-extrabold text-slate-900 tabular-nums focus:outline-none dark:text-white"
                  />
                </div>
                <FieldError id="err-pos-opening" message={errors.posOpeningCash} />
              </div>

              <div>
                <label
                  htmlFor="settings-pos-shift-close"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Jam Rekap Tutup Shift Harian' : 'Daily Shift Closing Time'}
                </label>
                <input
                  id="settings-pos-shift-close"
                  type="time"
                  value={pos.shiftCloseTime}
                  onChange={(e) => onChangePos({ shiftCloseTime: e.target.value })}
                  onBlur={onBlurValidate}
                  aria-invalid={Boolean(errors.posShiftCloseTime)}
                  aria-describedby={
                    errors.posShiftCloseTime ? 'err-pos-shift-close' : undefined
                  }
                  className={`${inputClass(Boolean(errors.posShiftCloseTime))} tabular-nums`}
                />
                <FieldError
                  id="err-pos-shift-close"
                  message={errors.posShiftCloseTime}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-pos-variance-threshold"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId
                    ? 'Batas Toleransi Selisih Kas Opname (IDR)'
                    : 'Cash Opname Variance Tolerance (IDR)'}
                </label>
                <div
                  className={`flex h-11 items-center gap-2 rounded-xl border bg-[#F8FAFC] px-3.5 dark:bg-[#0F1420] ${
                    errors.posVarianceThreshold
                      ? 'border-rose-400 dark:border-rose-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className="text-xs font-bold text-slate-500">Rp</span>
                  <input
                    id="settings-pos-variance-threshold"
                    type="text"
                    inputMode="numeric"
                    value={formatThousandDots(pos.opnameVarianceThreshold, true)}
                    onChange={(e) =>
                      onChangePos({
                        opnameVarianceThreshold: parseRupiahInput(e.target.value),
                      })
                    }
                    onBlur={onBlurValidate}
                    className="w-full bg-transparent text-sm font-extrabold text-slate-900 tabular-nums focus:outline-none dark:text-white"
                  />
                </div>
                <FieldError
                  id="err-pos-variance"
                  message={errors.posVarianceThreshold}
                />
              </div>

              <div>
                <label
                  htmlFor="settings-pos-station-badge"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Label Terminal Kasir Aktif' : 'Active Station Label'}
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

            {/* POS Guardrail Switches */}
            <div className="space-y-2.5">
              <SettingsToggleSwitch
                id="settings-pos-pin-void"
                label={
                  isId
                    ? 'Wajibkan Persetujuan Supervisor / Owner saat Void Transaksi'
                    : 'Require Supervisor / Owner Approval on Transaction Void'
                }
                description={
                  isId
                    ? 'Mencegah pembatalan nota tanpa otorisasi penanggung jawab shift.'
                    : 'Prevents receipt cancellation without shift supervisor authorization.'
                }
                checked={pos.requirePinForVoid}
                onChange={(val) => onChangePos({ requirePinForVoid: val })}
                lang={lang}
              />
              <SettingsToggleSwitch
                id="settings-pos-void-reason"
                label={
                  isId
                    ? 'Wajibkan Catatan Alasan Pembatalan'
                    : 'Require Mandatory Void Reason Note'
                }
                description={
                  isId
                    ? 'Alasan pembatalan tersimpan permanen di jejak audit riwayat transaksi.'
                    : 'Recorded permanently in the transaction audit trail.'
                }
                checked={pos.requireVoidReason}
                onChange={(val) => onChangePos({ requireVoidReason: val })}
                lang={lang}
              />
              <SettingsToggleSwitch
                id="settings-pos-auto-deduct"
                label={
                  isId
                    ? 'Potong Stok Bahan Resep Otomatis Saat Penjualan Lunas'
                    : 'Auto-Deduct Recipe Ingredients on Completed Sale'
                }
                description={
                  isId
                    ? 'Menyelaraskan transaksi menu POS dengan stok gudang bahan baku.'
                    : 'Synchronizes POS menu items directly with raw ingredient stock.'
                }
                checked={pos.autoDeductRecipeStock}
                onChange={(val) => onChangePos({ autoDeductRecipeStock: val })}
                lang={lang}
              />
            </div>
          </div>
        </SettingsSectionCard>

        {/* Card 2: Receipt Layout & Numbering */}
        <SettingsSectionCard
          id="settings-card-receipt"
          icon={Receipt}
          title={isId ? 'Format Struk Thermal & Penomoran' : 'Thermal Receipt & Numbering'}
          subtitle={
            isId
              ? 'Perubahan pada ukuran kertas, prefix nomor struk, dan catatan kaki langsung terlihat pada preview di samping.'
              : 'Changes to roll width, slip prefixes, and footer notes update the live preview immediately.'
          }
        >
          <div className="space-y-5">
            {/* Paper Width */}
            <div>
              <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Lebar Kertas Thermal' : 'Thermal Paper Roll Width'}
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
                      className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-left text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                        active
                          ? 'border-[#C24615] bg-orange-50/70 text-[#C24615] dark:border-orange-500 dark:bg-orange-950/40 dark:text-orange-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200'
                      }`}
                    >
                      {isId ? opt.labelId : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Prefixes & Header Note */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-receipt-inv-prefix"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Prefix Nomor Struk Penjualan' : 'Sales Invoice Prefix'}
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
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Prefix Slip Pengeluaran Kas' : 'Expense Slip Prefix'}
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
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Tagline Header Struk (Opsional)' : 'Receipt Header Tagline (Optional)'}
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

            {/* Visibility Toggles */}
            <div className="space-y-2">
              <SettingsToggleSwitch
                id="settings-receipt-auto-print"
                label={isId ? 'Buka Dialog Cetak Otomatis Setelah Simpan Transaksi' : 'Auto-Print After Saving Transaction'}
                checked={receipt.autoPrintOnSave}
                onChange={(val) => onChangeReceipt({ autoPrintOnSave: val })}
                lang={lang}
              />
              <SettingsToggleSwitch
                id="settings-receipt-show-logo"
                label={isId ? 'Tampilkan Logo Pumpkinut di Kepala Struk' : 'Show Pumpkinut Logo on Receipt Header'}
                checked={receipt.showLogo}
                onChange={(val) => onChangeReceipt({ showLogo: val })}
                lang={lang}
              />
              <SettingsToggleSwitch
                id="settings-receipt-show-address"
                label={isId ? 'Cetak Alamat & Nomor WhatsApp Gerai' : 'Print Outlet Address & Phone'}
                checked={receipt.showAddressAndPhone}
                onChange={(val) => onChangeReceipt({ showAddressAndPhone: val })}
                lang={lang}
              />
              <SettingsToggleSwitch
                id="settings-receipt-show-cashier"
                label={isId ? 'Cantumkan Nama Kasir Bertugas' : 'Show Assigned Cashier Name'}
                checked={receipt.showCashierName}
                onChange={(val) => onChangeReceipt({ showCashierName: val })}
                lang={lang}
              />
              <SettingsToggleSwitch
                id="settings-receipt-show-tax"
                label={isId ? 'Tampilkan Rincian Tarif Pajak PB1 / Service' : 'Show Tax & Service Line'}
                checked={receipt.showTaxLine}
                onChange={(val) => onChangeReceipt({ showTaxLine: val })}
                lang={lang}
              />
              <SettingsToggleSwitch
                id="settings-receipt-show-social"
                label={isId ? 'Tampilkan Akun Instagram Gerai di Bawah Struk' : 'Show Instagram Handle in Footer'}
                checked={receipt.showSocialHandle}
                onChange={(val) => onChangeReceipt({ showSocialHandle: val })}
                lang={lang}
              />
            </div>

            {/* Footer Note */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="settings-receipt-footer-note"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Catatan Kaki Struk Pelanggan' : 'Customer Receipt Footer Note'}
                </label>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                  {String(receipt.footerNote || '').length}/220
                </span>
              </div>
              <textarea
                id="settings-receipt-footer-note"
                rows={3}
                value={receipt.footerNote}
                onChange={(e) => onChangeReceipt({ footerNote: e.target.value })}
                onBlur={onBlurValidate}
                aria-invalid={Boolean(errors.receiptFooterNote)}
                className={`w-full rounded-xl border bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 dark:bg-[#0F1420] dark:text-slate-100 dark:focus:bg-slate-900 ${
                  errors.receiptFooterNote
                    ? 'border-rose-400 focus:border-rose-500 dark:border-rose-600'
                    : 'border-slate-200 focus:border-[#C24615] dark:border-slate-700'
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
        className="xl:col-span-5 xl:sticky xl:top-6"
      >
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#151B28] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isId ? 'Preview Langsung Struk' : 'Live Receipt Preview'}
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {isId ? `Ukuran kertas: ${receipt.paperWidth}` : `Paper roll: ${receipt.paperWidth}`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestPrint}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-[#C24615]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Uji Cetak Struk' : 'Print Test Slip'}</span>
            </button>
          </div>

          <div className="flex justify-center rounded-2xl bg-slate-100/90 p-4 dark:bg-[#0B0F17]">
            <div
              className={`print-receipt-area w-full rounded-xl border border-dashed border-slate-300 bg-[#FFFEFC] p-4 text-slate-900 shadow-xs transition-[max-width] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${
                isNarrowRoll ? 'max-w-[260px]' : 'max-w-[360px]'
              }`}
            >
              <div className="border-b border-dashed border-slate-300 pb-3 text-center dark:border-slate-700">
                {receipt.showLogo && (
                  <img
                    src="/logo-pumpkinut.png"
                    alt="Logo Pumpkinut"
                    width={36}
                    height={36}
                    className="mx-auto mb-2 h-9 w-9 rounded-lg object-contain"
                  />
                )}
                <p className="text-sm font-extrabold tracking-tight">
                  {profile.displayName || 'PumpkinItuFood Khas Cepu'}
                </p>
                {receipt.headerNote && (
                  <p className="mt-0.5 text-[10px] font-semibold text-[#C24615] dark:text-orange-300">
                    {receipt.headerNote}
                  </p>
                )}
                {receipt.showAddressAndPhone && (
                  <>
                    <p className="mt-1 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                      {profile.address}
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Telp/WA: {profile.phone}
                    </p>
                  </>
                )}
                <p className="mt-1 text-[10px] font-bold tracking-wider text-slate-600 dark:text-slate-300">
                  {isId ? pos.stationBadgeId : pos.stationBadgeEn}
                </p>
              </div>

              <dl className="my-3 space-y-1.5 border-b border-dashed border-slate-300 pb-3 text-[11px] dark:border-slate-700">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {isId ? 'No. Struk' : 'Slip No.'}
                  </dt>
                  <dd className="font-bold tabular-nums">
                    {`${receipt.invoicePrefix || 'INV'}-20261119-001`}
                  </dd>
                </div>
                {receipt.showCashierName && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Kasir' : 'Cashier'}
                    </dt>
                    <dd className="font-semibold">{owner.name}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {isId ? 'Laci' : 'Drawer'}
                  </dt>
                  <dd className="font-semibold">{pos.drawers[0] || 'Laci #01'}</dd>
                </div>
              </dl>

              <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-3 text-[11px] dark:border-slate-700">
                <div className="flex justify-between gap-2 font-semibold">
                  <span>Pie Labu Keju Melt x2</span>
                  <span className="tabular-nums">{formatRupiah(130000, true)}</span>
                </div>
                {serviceAmt > 0 && (
                  <div className="flex justify-between gap-2 text-slate-600 dark:text-slate-300">
                    <span>Service ({taxExtras.serviceChargePct}%)</span>
                    <span className="tabular-nums">{formatRupiah(serviceAmt, true)}</span>
                  </div>
                )}
                {receipt.showTaxLine && (
                  <div className="flex justify-between gap-2 text-slate-600 dark:text-slate-300">
                    <span>
                      {taxConfig?.shortCode || 'PB1'} ({taxRate}%
                      {isInclusiveTax ? (isId ? ', Inklusif' : ', Incl.') : ''})
                    </span>
                    <span className="tabular-nums">{formatRupiah(taxAmt, true)}</span>
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between text-xs font-extrabold">
                <span>TOTAL</span>
                <span className="text-base tabular-nums">
                  {formatRupiah(sampleGrandTotal, true)}
                </span>
              </div>

              {receipt.footerNote && (
                <p className="mt-3 border-t border-dashed border-slate-300 pt-3 text-center text-[10px] leading-relaxed text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  {receipt.footerNote}
                </p>
              )}
              {receipt.showSocialHandle && profile.instagram && (
                <p className="mt-1.5 text-center text-[10px] font-bold text-slate-700 dark:text-slate-200">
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
