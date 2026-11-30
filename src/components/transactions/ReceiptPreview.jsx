import React, { useEffect } from 'react';
import { Printer, Receipt, X } from 'lucide-react';
import { BrandLogoMark } from '../BrandLogo';
import { OUTLET_CASHIER_SESSION } from '../../constants/transactionData';
import { useOutletSettings } from '../../hooks/useOutletSettings';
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

  const { settings: outletSettings, taxConfig } = useOutletSettings();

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
        className="no-print anim-backdrop-in fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-2xl sm:p-6">
        <div className="no-print mb-4 flex items-center justify-between gap-3 border-b border-[var(--app-divider)] pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
            <h3
              id="receipt-preview-title"
              className="text-sm font-extrabold text-[var(--app-text-primary)]"
            >
              {lang === 'ID' ? 'Preview Slip Transaksi' : 'Transaction Slip Preview'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ID' ? 'Tutup preview slip' : 'Close receipt preview'}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Printable Thermal Slip Container */}
        <div
          className={`print-receipt-area mx-auto rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-5 text-[var(--app-text-primary)] ${
            isNarrow58 ? 'max-w-[270px]' : 'w-full'
          }`}
        >
          {/* Draft vs Official vs Voided Badge */}
          <div
            className={`mb-4 rounded-xl border px-3 py-1.5 text-center text-[11px] font-extrabold tracking-wider ${
              isDraft
                ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                : receiptData.status === 'cancelled'
                  ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                  : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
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

          <div className="border-b border-dashed border-[var(--app-border)] pb-3.5 text-center">
            {receiptCfg.showLogo && (
              <BrandLogoMark
                size="md"
                animated={false}
                className="mx-auto mb-2 shadow-none"
              />
            )}
            <p className="text-sm font-extrabold tracking-tight">
              {profileCfg.displayName || OUTLET_CASHIER_SESSION.outletName}
            </p>
            {receiptCfg.headerNote && (
              <p className="mt-0.5 text-[10px] font-semibold text-[var(--app-primary-accent)]">
                {receiptCfg.headerNote}
              </p>
            )}
            {receiptCfg.showAddressAndPhone !== false && (
              <>
                <p className="mt-0.5 text-[10px] leading-snug text-[var(--app-text-secondary)]">
                  {profileCfg.address || OUTLET_CASHIER_SESSION.outletAddress}
                </p>
                {profileCfg.phone && (
                  <p className="mt-0.5 text-[10px] text-[var(--app-text-secondary)]">
                    Telp/WA: {profileCfg.phone}
                  </p>
                )}
              </>
            )}
            <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
              PumpkinutFood Finance (
              {lang === 'ID'
                ? posCfg.stationBadgeId || OUTLET_CASHIER_SESSION.cashierStationBadgeId
                : posCfg.stationBadgeEn || OUTLET_CASHIER_SESSION.cashierStationBadgeEn}
              )
            </p>
            <p className="mt-1 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
              {formattedDate}
            </p>
          </div>

          <dl className="my-3.5 space-y-2 border-b border-dashed border-[var(--app-border)] pb-3.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--app-text-secondary)]">
                {lang === 'ID' ? 'No. Transaksi' : 'Transaction ID'}
              </dt>
              <dd className="font-bold tabular-nums">
                {receiptData.id || 'DRAFT-PREVIEW'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--app-text-secondary)]">
                {lang === 'ID' ? 'Jenis Arus Kas' : 'Cash Flow'}
              </dt>
              <dd
                className={`font-bold ${
                  isExpense
                    ? 'text-[var(--app-danger-text)]'
                    : 'text-[var(--app-success-text)]'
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
              <dt className="text-[var(--app-text-secondary)]">
                {lang === 'ID' ? 'Kategori' : 'Category'}
              </dt>
              <dd className="text-right font-semibold">{categoryLabel || '-'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--app-text-secondary)]">
                {lang === 'ID' ? 'Metode Bayar' : 'Payment Method'}
              </dt>
              <dd className="text-right font-semibold">
                {receiptData.paymentLabel || '-'}
              </dd>
            </div>
            {receiptCfg.showCashierName !== false && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--app-text-secondary)]">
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
              <>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--app-text-secondary)]">
                    {lang === 'ID' ? 'Skema Pajak Gerai' : 'Outlet Tax'}
                  </dt>
                  <dd className="text-right font-semibold">
                    {receiptData.taxSchemeApplied || taxConfig?.shortCode || 'PB1'} (
                    {receiptData.taxRateApplied ?? taxConfig?.ratePct ?? 10}%)
                  </dd>
                </div>
                {(taxConfig?.npwpd || outletSettings?.npwpd) && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--app-text-secondary)]">NPWPD</dt>
                    <dd className="text-right font-semibold tabular-nums">
                      {taxConfig?.npwpd || outletSettings?.npwpd}
                    </dd>
                  </div>
                )}
              </>
            )}
            {receiptData.receiptNumber && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--app-text-secondary)]">
                  {lang === 'ID' ? 'No. Nota Fisik' : 'Physical Slip'}
                </dt>
                <dd className="font-semibold tabular-nums">
                  {receiptData.receiptNumber}
                </dd>
              </div>
            )}
            {receiptData.customerName && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--app-text-secondary)]">
                  {lang === 'ID' ? 'Pembeli / Rekanan' : 'Customer / Vendor'}
                </dt>
                <dd className="text-right font-semibold">
                  {receiptData.customerName}
                </dd>
              </div>
            )}
          </dl>

          <div className="border-b border-dashed border-[var(--app-border)] pb-3.5 text-xs">
            <p className="text-[var(--app-text-secondary)]">
              {lang === 'ID' ? 'Deskripsi' : 'Description'}
            </p>
            <p className="mt-1 font-semibold leading-snug">
              {receiptData.description?.trim() ||
                (lang === 'ID' ? '(Belum diisi)' : '(Not entered yet)')}
            </p>
            {receiptData.notes?.trim() && (
              <p className="mt-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2 text-[11px] text-[var(--app-text-secondary)]">
                {receiptData.notes.trim()}
              </p>
            )}
          </div>

          {!isExpense && (receiptData.subtotalAmount > 0 || receiptData.taxAmount > 0 || receiptData.serviceChargeAmount > 0) && (
            <dl className="mt-3 space-y-1 border-b border-dashed border-[var(--app-border)] pb-2.5 text-[11px]">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--app-text-secondary)]">Subtotal</dt>
                <dd className="font-semibold tabular-nums">
                  {formatRupiah(receiptData.subtotalAmount ?? receiptData.amount, false)}
                </dd>
              </div>
              {Number(receiptData.serviceChargeAmount) > 0 && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-text-secondary)]">Service Charge</dt>
                  <dd className="font-semibold tabular-nums">
                    {formatRupiah(receiptData.serviceChargeAmount, false)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--app-text-secondary)]">
                  {lang === 'ID' ? 'Pajak' : 'Tax'} ({receiptData.taxRateApplied ?? taxConfig?.ratePct ?? 0}%)
                </dt>
                <dd className="font-semibold tabular-nums">
                  {formatRupiah(receiptData.taxAmount || 0, false)}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-3.5 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
              {lang === 'ID' ? 'Total Nominal' : 'Total Amount'}
            </span>
            <span className="text-xl font-extrabold tabular-nums">
              {(receiptData.totalAmount ?? receiptData.amount) > 0
                ? formatSignedRupiah(
                    receiptData.totalAmount ?? receiptData.amount,
                    receiptData.type,
                    false,
                  )
                : formatRupiah(0, false)}
            </span>
          </div>

          {isDraft ? (
            <>
              <p className="mt-4 text-center text-[10px] text-[var(--app-text-muted)]">
                {lang === 'ID'
                  ? 'Slip preview ini belum menjadi bukti pencatatan sah.'
                  : 'This preview slip is not an official ledger record until saved.'}
              </p>
              {receiptCfg.footerNote && (
                <p className="mt-1.5 text-center text-[10px] text-[var(--app-text-secondary)]">
                  {receiptCfg.footerNote}
                </p>
              )}
            </>
          ) : (
            <p className="mt-4 text-center text-[10px] text-[var(--app-text-muted)]">
              {receiptCfg.footerNote ||
                (lang === 'ID'
                  ? 'Terima kasih. Dicatat melalui PumpkinutFood Finance.'
                  : 'Thank you. Recorded via PumpkinutFood Finance.')}
            </p>
          )}
          {receiptCfg.showSocialHandle && profileCfg.instagram && (
            <p className="mt-1 text-center text-[10px] font-bold text-[var(--app-text-secondary)]">
              IG: {profileCfg.instagram}
            </p>
          )}
        </div>

        <div className="no-print mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
          >
            {lang === 'ID' ? 'Tutup' : 'Close'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'ID' ? 'Cetak Struk' : 'Print Receipt'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
