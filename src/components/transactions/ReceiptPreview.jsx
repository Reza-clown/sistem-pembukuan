import React, { useEffect, useMemo } from 'react';
import { Printer, Receipt, X } from 'lucide-react';
import { OUTLET_CASHIER_SESSION } from '../../constants/transactionData';
import { getOutletSettings } from '../../services/outletSettingsService';
import { getTaxConfig } from '../../services/taxService';
import { formatRupiah, formatSignedRupiah } from '../../utils/currency';
import { formatWibDateTimeDisplay } from '../../utils/transactionValidation';

export default function ReceiptPreview({
  receiptData,
  isDraft = true,
  categoryLabel,
  onClose,
  lang,
}) {
  useEffect(() => {
    document.body.classList.add('has-receipt-preview');
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('has-receipt-preview');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const outletSettings = useMemo(() => getOutletSettings(), []);
  const taxConfig = useMemo(() => getTaxConfig(), []);

  if (!receiptData) return null;

  const isExpense = receiptData.type === 'expense';
  const formattedDate = formatWibDateTimeDisplay(
    receiptData.transactionDate,
    lang,
  );
  const receiptCfg = outletSettings?.receipt || {};
  const profileCfg = outletSettings?.profile || {};
  const posCfg = outletSettings?.pos || {};
  const isNarrow58 = receiptCfg.paperWidth === '58mm';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
    >
      <div
        className="no-print fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6">
        <div className="no-print mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#C24615] dark:text-orange-300" aria-hidden="true" />
            <h3
              id="receipt-preview-title"
              className="text-sm font-extrabold text-slate-900 dark:text-white"
            >
              {lang === 'ID' ? 'Preview Slip Transaksi' : 'Transaction Slip Preview'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ID' ? 'Tutup preview slip' : 'Close receipt preview'}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Printable Thermal Slip Container */}
        <div
          className={`print-receipt-area mx-auto rounded-2xl border border-dashed border-slate-300 bg-[#FFFEFC] p-5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${
            isNarrow58 ? 'max-w-[270px]' : 'w-full'
          }`}
        >
          {/* Draft vs Official vs Voided Badge */}
          <div
            className={`mb-4 rounded-xl border px-3 py-1.5 text-center text-[11px] font-extrabold tracking-wider ${
              isDraft
                ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : receiptData.status === 'cancelled'
                  ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
            }`}
          >
            {isDraft
              ? lang === 'ID'
                ? 'DRAFT PREVIEW (BELUM TERSIMPAN)'
                : 'DRAFT PREVIEW (NOT YET SAVED)'
              : receiptData.status === 'cancelled'
                ? lang === 'ID'
                  ? 'TRANSAKSI DIBATALKAN (VOID)'
                  : 'VOIDED TRANSACTION SLIP'
                : lang === 'ID'
                  ? 'BUKTI TRANSAKSI TERCATAT'
                  : 'RECORDED TRANSACTION SLIP'}
          </div>

          <div className="border-b border-dashed border-slate-300 pb-3.5 text-center dark:border-slate-700">
            {receiptCfg.showLogo && (
              <img
                src="/logo-pumpkinut.png"
                alt="Logo Pumpkinut"
                width={36}
                height={36}
                className="mx-auto mb-2 h-9 w-9 rounded-lg object-contain"
              />
            )}
            <p className="text-sm font-extrabold tracking-tight">
              {profileCfg.displayName || OUTLET_CASHIER_SESSION.outletName}
            </p>
            {receiptCfg.headerNote && (
              <p className="mt-0.5 text-[10px] font-semibold text-[#C24615] dark:text-orange-300">
                {receiptCfg.headerNote}
              </p>
            )}
            {receiptCfg.showAddressAndPhone !== false && (
              <>
                <p className="mt-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                  {profileCfg.address || OUTLET_CASHIER_SESSION.outletAddress}
                </p>
                {profileCfg.phone && (
                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    Telp/WA: {profileCfg.phone}
                  </p>
                )}
              </>
            )}
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              PumpkinItuFood Finance (
              {lang === 'ID'
                ? posCfg.stationBadgeId || OUTLET_CASHIER_SESSION.cashierStationBadgeId
                : posCfg.stationBadgeEn || OUTLET_CASHIER_SESSION.cashierStationBadgeEn}
              )
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {formattedDate}
            </p>
          </div>

          <dl className="my-3.5 space-y-2 border-b border-dashed border-slate-300 pb-3.5 text-xs dark:border-slate-700">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">
                {lang === 'ID' ? 'No. Transaksi' : 'Transaction ID'}
              </dt>
              <dd className="font-bold tabular-nums">
                {receiptData.id || 'DRAFT-PREVIEW'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">
                {lang === 'ID' ? 'Jenis Arus Kas' : 'Cash Flow'}
              </dt>
              <dd
                className={`font-bold ${
                  isExpense
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {isExpense
                  ? lang === 'ID'
                    ? 'Pengeluaran'
                    : 'Expense'
                  : lang === 'ID'
                    ? 'Pemasukan'
                    : 'Income'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">
                {lang === 'ID' ? 'Kategori' : 'Category'}
              </dt>
              <dd className="text-right font-semibold">{categoryLabel || '-'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">
                {lang === 'ID' ? 'Metode Bayar' : 'Payment Method'}
              </dt>
              <dd className="text-right font-semibold">
                {receiptData.paymentLabel || '-'}
              </dd>
            </div>
            {receiptCfg.showCashierName !== false && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'Kasir' : 'Cashier'}
                </dt>
                <dd className="text-right font-semibold">
                  {receiptData.cashierName ||
                    outletSettings?.owner?.name ||
                    OUTLET_CASHIER_SESSION.cashierName}
                </dd>
              </div>
            )}
            {receiptCfg.showTaxLine !== false && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'Skema Pajak Gerai' : 'Outlet Tax'}
                </dt>
                <dd className="text-right font-semibold">
                  {taxConfig?.shortCode || 'PB1'} ({taxConfig?.ratePct ?? 10}%)
                </dd>
              </div>
            )}
            {receiptData.receiptNumber && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'No. Nota Fisik' : 'Physical Slip'}
                </dt>
                <dd className="font-semibold tabular-nums">
                  {receiptData.receiptNumber}
                </dd>
              </div>
            )}
            {receiptData.customerName && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">
                  {lang === 'ID' ? 'Pembeli / Rekanan' : 'Customer / Vendor'}
                </dt>
                <dd className="text-right font-semibold">
                  {receiptData.customerName}
                </dd>
              </div>
            )}
          </dl>

          <div className="border-b border-dashed border-slate-300 pb-3.5 text-xs dark:border-slate-700">
            <p className="text-slate-500 dark:text-slate-400">
              {lang === 'ID' ? 'Deskripsi' : 'Description'}
            </p>
            <p className="mt-1 font-semibold leading-snug">
              {receiptData.description?.trim() ||
                (lang === 'ID' ? '(Belum diisi)' : '(Not entered yet)')}
            </p>
            {receiptData.notes?.trim() && (
              <p className="mt-2 rounded-lg bg-slate-100/80 p-2 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                {receiptData.notes.trim()}
              </p>
            )}
          </div>

          <div className="mt-3.5 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {lang === 'ID' ? 'Total Nominal' : 'Total Amount'}
            </span>
            <span className="text-xl font-extrabold tabular-nums">
              {receiptData.amount > 0
                ? formatSignedRupiah(receiptData.amount, receiptData.type, false)
                : formatRupiah(0, false)}
            </span>
          </div>

          {isDraft ? (
            <>
              <p className="mt-4 text-center text-[10px] text-slate-500 dark:text-slate-400">
                {lang === 'ID'
                  ? 'Slip preview ini belum menjadi bukti pencatatan sah.'
                  : 'This preview slip is not an official ledger record until saved.'}
              </p>
              {receiptCfg.footerNote && (
                <p className="mt-1.5 text-center text-[10px] text-slate-600 dark:text-slate-300">
                  {receiptCfg.footerNote}
                </p>
              )}
            </>
          ) : (
            <p className="mt-4 text-center text-[10px] text-slate-500 dark:text-slate-400">
              {receiptCfg.footerNote ||
                (lang === 'ID'
                  ? 'Terima kasih. Dicatat melalui PumpkinItuFood Finance.'
                  : 'Thank you. Recorded via PumpkinItuFood Finance.')}
            </p>
          )}
          {receiptCfg.showSocialHandle && profileCfg.instagram && (
            <p className="mt-1 text-center text-[10px] font-bold text-slate-600 dark:text-slate-300">
              IG: {profileCfg.instagram}
            </p>
          )}
        </div>

        <div className="no-print mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {lang === 'ID' ? 'Tutup' : 'Close'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Cetak Struk' : 'Print Receipt'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
