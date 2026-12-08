import React, { useEffect } from 'react';
import { Printer, Receipt, X } from 'lucide-react';
import { BrandLogoMark } from '../BrandLogo';
import { OUTLET_CASHIER_SESSION } from '../../constants/transactionData';
import { useOutletSettings } from '../../hooks/useOutletSettings';
import { normalizeTransactionDiscount } from '../../lib/supabaseMappers';
import { formatRupiah } from '../../utils/currency';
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

  const { settings: outletSettings } = useOutletSettings();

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
          data-paper-width={isNarrow58 ? '58mm' : '80mm'}
          className={`print-receipt-area mx-auto rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-5 text-[var(--app-text-primary)] ${
            isNarrow58 ? 'max-w-[260px]' : 'max-w-[360px] w-full'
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
                {lang === 'ID' ? 'No. Transaksi' : 'Transaction No.'}
              </dt>
              <dd className="font-bold tabular-nums">
                {receiptData.invoiceNumber ||
                  receiptData.transactionCode ||
                  receiptData.receiptNumber ||
                  receiptData.id ||
                  (lang === 'ID'
                    ? 'Otomatis dibuat saat disimpan'
                    : 'Auto-generated on save')}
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
            {!isExpense && receiptData.channel && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--app-text-secondary)]">
                  {lang === 'ID' ? 'Channel' : 'Channel'}
                </dt>
                <dd className="text-right font-semibold">{receiptData.channel}</dd>
              </div>
            )}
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

          {(() => {
            const {
              discountAmount: discountAmt,
              discountLabel: rawDiscountLabel,
              subtotal: normalizedSubtotal,
              finalAmount: finalAmt,
            } = normalizeTransactionDiscount(receiptData);

            const rawLines =
              !isExpense && Array.isArray(receiptData.menuItems) && receiptData.menuItems.length > 0
                ? receiptData.menuItems
                : !isExpense && receiptData.productName && Number(receiptData.qty) > 0
                  ? [
                      {
                        productId: receiptData.menuItemId || receiptData.productName,
                        productName: receiptData.productName,
                        quantity: Number(receiptData.qty) || 1,
                        unitPrice:
                          Number(receiptData.unitPrice) > 0
                            ? Number(receiptData.unitPrice)
                            : Math.round(
                                normalizedSubtotal / Math.max(1, Number(receiptData.qty) || 1),
                              ),
                      },
                    ]
                  : [];

            const itemizedLines = rawLines
              .map((line) => {
                const quantity = Math.max(1, Math.round(Number(line.quantity ?? line.qty) || 1));
                const unitPrice = Math.max(0, Math.round(Number(line.unitPrice ?? line.price) || 0));
                const lineSubtotal =
                  Number(line.lineSubtotal) > 0
                    ? Math.round(Number(line.lineSubtotal))
                    : unitPrice * quantity;
                return {
                  key: `${line.productId || line.productName}-${quantity}`,
                  productName: line.productName || '-',
                  quantity,
                  unitPrice,
                  lineSubtotal,
                };
              })
              .filter((line) => line.productName && line.lineSubtotal >= 0);

            const computedLinesSubtotal = itemizedLines.reduce(
              (acc, line) => acc + line.lineSubtotal,
              0,
            );
            const subtotalAmt =
              !isExpense && computedLinesSubtotal > 0
                ? computedLinesSubtotal
                : normalizedSubtotal;

            const showIncomeSubtotalRow =
              !isExpense && (itemizedLines.length > 0 || discountAmt > 0);
            const hasDiscountRow = !isExpense && discountAmt > 0;

            const receiptDiscountLabel = rawDiscountLabel
              ? /^(diskon|discount|potongan)/i.test(rawDiscountLabel)
                ? rawDiscountLabel
                : `${lang === 'ID' ? 'Diskon' : 'Discount'} (${rawDiscountLabel})`
              : lang === 'ID'
                ? 'Diskon'
                : 'Discount';

            return (
              <>
                {itemizedLines.length > 0 ? (
                  <div className="border-b border-dashed border-[var(--app-border)] pb-3.5 text-xs">
                    <p className="mb-2 text-[11px] font-bold text-[var(--app-text-secondary)]">
                      {lang === 'ID' ? 'Rincian Item' : 'Order Items'}
                    </p>
                    <div className="space-y-2 font-mono tabular-nums">
                      {itemizedLines.map((line, idx) => (
                        <div key={`${line.key}-${idx}`}>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="min-w-0 truncate font-sans text-xs font-bold text-[var(--app-text-primary)]">
                              {line.productName}
                            </span>
                            <span className="shrink-0 text-xs font-semibold text-[var(--app-text-primary)]">
                              {formatRupiah(line.lineSubtotal, false)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                            {line.quantity} x {formatRupiah(line.unitPrice, false)}
                          </p>
                        </div>
                      ))}
                    </div>
                    {receiptData.notes?.trim() && (
                      <p className="mt-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2 text-[11px] text-[var(--app-text-secondary)]">
                        {receiptData.notes.trim()}
                      </p>
                    )}
                  </div>
                ) : (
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
                )}

                {showIncomeSubtotalRow && (
                  <div className="mt-3 space-y-1.5 border-b border-dashed border-[var(--app-border)] pb-3 font-mono text-xs tabular-nums">
                    <div className="flex items-baseline justify-between gap-2 text-[var(--app-text-secondary)]">
                      <span className="shrink-0">Subtotal</span>
                      <span className="shrink-0 font-semibold text-[var(--app-text-primary)]">
                        {formatRupiah(subtotalAmt, false)}
                      </span>
                    </div>
                    {hasDiscountRow && (
                      <div className="flex items-baseline justify-between gap-2 text-[var(--app-primary-accent)]">
                        <span className="min-w-0 truncate" title={receiptDiscountLabel}>
                          {receiptDiscountLabel}
                        </span>
                        <span className="shrink-0 font-bold">
                          -{formatRupiah(discountAmt, false)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3.5 flex items-baseline justify-between gap-2 font-mono">
                  <span className="shrink-0 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                    TOTAL
                  </span>
                  <span className="shrink-0 text-lg font-extrabold tabular-nums">
                    {finalAmt > 0 || discountAmt > 0
                      ? isExpense
                        ? `-${formatRupiah(finalAmt, false)}`
                        : formatRupiah(finalAmt, false)
                      : formatRupiah(0, false)}
                  </span>
                </div>
              </>
            );
          })()}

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
