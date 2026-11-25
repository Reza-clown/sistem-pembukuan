import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plus,
  Settings2,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { TAX_SCHEME_OPTIONS } from '../../constants/financialData';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import { formatWibDate } from '../../utils/dateFormatter';

export function TaxManagementModal({
  taxSummary,
  canEditConfig,
  onSaveTaxConfig,
  onRecordPayment,
  onDownloadTaxRecap,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const cfg = taxSummary.config || {};
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'pay' | 'config'
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [paymentForm, setPaymentForm] = useState(() => ({
    amountPaid: taxSummary.remainingObligation || taxSummary.estimatedTax || 0,
    referenceNumber: `SSPD-${taxSummary.periodKey?.replace('-', '') || '202611'}-`,
    reportingRef: `e-SPTPD-${taxSummary.periodKey?.replace('-', '') || '202611'}`,
    paymentMethodLabel: 'Transfer Bank BCA (•••• 8821)',
    notes: '',
  }));

  const [configForm, setConfigForm] = useState(() => ({
    schemeId: cfg.schemeId || 'pbjt_restaurant',
    taxNameId: cfg.taxNameId || 'Pajak Restoran Daerah (PB1)',
    shortCode: cfg.shortCode || 'PB1',
    ratePct: String(cfg.ratePct ?? 10),
    taxBaseMode: cfg.taxBaseMode || 'gross_sales',
    authorityId: cfg.authorityId || 'Bapenda Kabupaten Blora',
    dueDayOfMonth: String(cfg.dueDayOfMonth ?? 15),
    npwpd: cfg.npwpd || '',
  }));

  const handleSelectScheme = (schemeId) => {
    const found = TAX_SCHEME_OPTIONS.find((s) => s.id === schemeId);
    if (!found) return;
    setConfigForm((prev) => ({
      ...prev,
      schemeId,
      taxNameId: found.labelId,
      shortCode: schemeId === 'pph_final_umkm' ? 'PPh 0.5%' : 'PB1',
      ratePct: String(found.defaultRatePct),
      taxBaseMode: found.taxBaseMode,
      authorityId: found.authorityId,
    }));
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      await onRecordPayment({
        ...paymentForm,
        period: taxSummary.periodKey,
        taxBaseAmount: taxSummary.taxableBase,
        lang,
      });
      setFeedback({
        type: 'success',
        text: isId
          ? 'Bukti setor pajak berhasil dicatat dan diverifikasi.'
          : 'Tax payment receipt recorded and verified.',
      });
      setActiveTab('overview');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mencatat pembayaran pajak.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmitConfig = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      await onSaveTaxConfig({ ...configForm, lang });
      setFeedback({
        type: 'success',
        text: isId
          ? 'Konfigurasi tarif dan dasar pengenaan pajak gerai diperbarui.'
          : 'Outlet tax rate and tax base configuration updated.',
      });
      setActiveTab('overview');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan konfigurasi pajak.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="tax-management-modal-title"
      title={isId ? 'Rekap Faktur & Kewajiban Pajak Gerai' : 'Tax Invoices & Obligation Ledger'}
      subtitle={
        isId
          ? `${cfg.taxNameId || 'Pajak Restoran (PB1)'} • NPWPD: ${cfg.npwpd || '-'}`
          : `${cfg.taxNameEn || 'Restaurant Tax (PB1)'} • Tax ID: ${cfg.npwpd || '-'}`
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Modal Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'overview', label: isId ? 'Ringkasan & Bukti Setor' : 'Summary & History' },
              { id: 'pay', label: isId ? '+ Catat Setoran Pajak' : '+ Record Payment' },
              { id: 'config', label: isId ? 'Konfigurasi Tarif' : 'Tax Configuration' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
                  activeTab === item.id
                    ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                    : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onDownloadTaxRecap}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Unduh Rekap Pajak' : 'Download Tax Recap'}</span>
          </button>
        </div>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Dasar Pengenaan (DPP)' : 'Tax Base'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(taxSummary.taxableBase, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? `Kewajiban (${taxSummary.ratePct}%)` : `Liability (${taxSummary.ratePct}%)`}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(taxSummary.estimatedTax, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-success-text)]">
                  {isId ? 'Sudah Dibayar' : 'Paid'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-success-text)] tabular-nums">
                  {formatRupiah(taxSummary.paidAmount, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-warning-text)]">
                  {isId ? 'Sisa Kewajiban' : 'Remaining'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-warning-text)] tabular-nums">
                  {formatRupiah(taxSummary.remainingObligation, true)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId ? 'Histori Pembayaran & Dokumen SSPD' : 'Payment History & Tax Receipts'}
              </h4>
              {taxSummary.payments?.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--app-border)] py-6 text-center text-xs text-[var(--app-text-secondary)]">
                  {isId ? 'Belum ada bukti setor pajak tercatat.' : 'No tax payment records yet.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {taxSummary.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[var(--app-text-primary)]">
                            {p.referenceNumber}
                          </span>
                          <span className="rounded-md bg-[var(--app-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-success-text)]">
                            {isId ? 'Terverifikasi' : 'Verified'}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
                            {p.period}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                          {isId ? p.taxTypeId : p.taxTypeEn} • SPTPD: {p.reportingRef}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                          {formatWibDate(p.paymentDate, lang)} •{' '}
                          {isId ? p.paymentMethodId : p.paymentMethodEn}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                        {formatRupiah(p.amountPaid, true)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
              {isId ? cfg.disclaimerId : cfg.disclaimerEn}
            </p>
          </div>
        )}

        {activeTab === 'pay' && (
          <form onSubmit={handleSubmitPayment} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tax-pay-amount"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Nominal Setoran Pajak (IDR)' : 'Tax Amount Paid (IDR)'}
                </label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3">
                  <span className="text-xs font-bold text-[var(--app-text-secondary)]">Rp</span>
                  <input
                    id="tax-pay-amount"
                    type="text"
                    inputMode="numeric"
                    value={formatThousandDots(paymentForm.amountPaid, true)}
                    onChange={(e) =>
                      setPaymentForm((p) => ({
                        ...p,
                        amountPaid: parseRupiahInput(e.target.value),
                      }))
                    }
                    className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tax-pay-ref"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Nomor Bukti Bayar (SSPD / NTPN)' : 'Payment Reference (SSPD / NTPN)'}
                </label>
                <input
                  id="tax-pay-ref"
                  type="text"
                  value={paymentForm.referenceNumber}
                  onChange={(e) =>
                    setPaymentForm((p) => ({ ...p, referenceNumber: e.target.value }))
                  }
                  placeholder="SSPD-202611-0093"
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-pay-sptpd"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Referensi Pelaporan e-SPTPD' : 'Tax Filing Reference'}
                </label>
                <input
                  id="tax-pay-sptpd"
                  type="text"
                  value={paymentForm.reportingRef}
                  onChange={(e) =>
                    setPaymentForm((p) => ({ ...p, reportingRef: e.target.value }))
                  }
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-pay-method"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Kanal Pembayaran' : 'Payment Channel'}
                </label>
                <select
                  id="tax-pay-method"
                  value={paymentForm.paymentMethodLabel}
                  onChange={(e) =>
                    setPaymentForm((p) => ({ ...p, paymentMethodLabel: e.target.value }))
                  }
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
                >
                  <option value="Transfer Bank BCA (•••• 8821)">Transfer Bank BCA (•••• 8821)</option>
                  <option value="Transfer Bank Mandiri (•••• 4410)">Transfer Bank Mandiri (•••• 4410)</option>
                  <option value="Virtual Account Bapenda / Transfer Bank">Virtual Account Bapenda / Transfer Bank</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="tax-pay-notes"
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Catatan Pelaporan (Opsional)' : 'Filing Notes (Optional)'}
              </label>
              <textarea
                id="tax-pay-notes"
                rows={2}
                value={paymentForm.notes}
                onChange={(e) => setPaymentForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder={
                  isId
                    ? 'Contoh: Setoran pajak PB1 bulan berjalan via e-Billing daerah.'
                    : 'e.g. Monthly PB1 payment remitted via regional e-Billing.'
                }
                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--app-divider)] pt-3">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isBusy || !canEditConfig}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isId ? 'Simpan Bukti Setor Pajak' : 'Record Tax Payment'}</span>
              </button>
            </div>
          </form>
        )}

        {activeTab === 'config' && (
          <form onSubmit={handleSubmitConfig} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="tax-scheme-select"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Skema Pajak Gerai' : 'Outlet Tax Scheme'}
                </label>
                <select
                  id="tax-scheme-select"
                  value={configForm.schemeId}
                  onChange={(e) => handleSelectScheme(e.target.value)}
                  disabled={!canEditConfig}
                  className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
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
                  htmlFor="tax-name-input"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Nama Jenis Pajak' : 'Tax Label'}
                </label>
                <input
                  id="tax-name-input"
                  type="text"
                  value={configForm.taxNameId}
                  onChange={(e) => setConfigForm((p) => ({ ...p, taxNameId: e.target.value }))}
                  disabled={!canEditConfig}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-rate-input"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Tarif Pajak (%)' : 'Tax Rate (%)'}
                </label>
                <input
                  id="tax-rate-input"
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={configForm.ratePct}
                  onChange={(e) => setConfigForm((p) => ({ ...p, ratePct: e.target.value }))}
                  disabled={!canEditConfig}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-base-select"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Dasar Pengenaan Pajak (DPP)' : 'Taxable Base'}
                </label>
                <select
                  id="tax-base-select"
                  value={configForm.taxBaseMode}
                  onChange={(e) => setConfigForm((p) => ({ ...p, taxBaseMode: e.target.value }))}
                  disabled={!canEditConfig}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
                >
                  <option value="gross_sales">
                    {isId ? 'Pendapatan Bersih / Omzet Penjualan' : 'Net Sales Turnover'}
                  </option>
                  <option value="operating_profit">
                    {isId ? 'Laba Operasional Sebelum Pajak' : 'Operating Profit Before Tax'}
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="tax-due-day-input"
                  className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Tanggal Jatuh Tempo Bulanan' : 'Monthly Due Day'}
                </label>
                <input
                  id="tax-due-day-input"
                  type="number"
                  min="1"
                  max="28"
                  value={configForm.dueDayOfMonth}
                  onChange={(e) => setConfigForm((p) => ({ ...p, dueDayOfMonth: e.target.value }))}
                  disabled={!canEditConfig}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--app-divider)] pt-3">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isBusy || !canEditConfig}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isId ? 'Simpan Konfigurasi Pajak' : 'Save Tax Settings'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </InventoryModalShell>
  );
}

export default function TaxSummaryCard({
  taxSummary,
  onOpenTaxModal,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const cfg = taxSummary.config || {};
  const isCompliant = taxSummary.complianceStatus === 'compliant';

  return (
    <section
      aria-labelledby="tax-summary-heading"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <FileText className="h-4 w-4" />
          </div>
          <h2
            id="tax-summary-heading"
            className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
          >
            {copy.taxCardTitle} ({taxSummary.ratePct}%)
          </h2>
        </div>

        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
            isCompliant
              ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
          }`}
        >
          {isCompliant
            ? isId
              ? 'Lunas'
              : 'Paid'
            : isId
              ? 'Belum Lunas'
              : 'Pending'}
        </span>
      </div>

      <p className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
        {isId ? (
          <>
            Kewajiban kas daerah periode berjalan sebesar{' '}
            <strong className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(taxSummary.estimatedTax, true)}
            </strong>{' '}
            jatuh tempo{' '}
            <span className="font-semibold text-[var(--app-text-primary)]">
              {taxSummary.dueDateLabelId}
            </span>
            .{' '}
            {isCompliant
              ? 'Bukti setor terarsip.'
              : `Sisa setor ${formatRupiah(taxSummary.remainingObligation, true)}.`}
          </>
        ) : (
          <>
            Local tax obligation of{' '}
            <strong className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {formatRupiah(taxSummary.estimatedTax, true)}
            </strong>{' '}
            is due{' '}
            <span className="font-semibold text-[var(--app-text-primary)]">
              {taxSummary.dueDateLabelEn}
            </span>
            .
          </>
        )}
      </p>

      {/* Key Tax Details */}
      <dl className="mt-3 space-y-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Dasar Pengenaan (DPP)' : 'Tax Base'}
          </dt>
          <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(taxSummary.taxableBase, true)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'Sudah Disetor' : 'Paid'}
          </dt>
          <dd className="font-bold text-[var(--app-success-text)] tabular-nums">
            {formatRupiah(taxSummary.paidAmount, true)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--app-text-secondary)]">
            {isId ? 'No. Bukti Setor' : 'Receipt Ref'}
          </dt>
          <dd className="font-semibold text-[var(--app-text-primary)] tabular-nums">
            {taxSummary.latestReceiptRef}
          </dd>
        </div>
      </dl>

      <div className="mt-3.5 flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenTaxModal}
          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-extrabold text-[var(--app-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <span>
            {isId
              ? `Lihat Rekap Faktur ${cfg.shortCode || 'PB1'} ->`
              : `View ${cfg.shortCode || 'PB1'} Tax Recap ->`}
          </span>
        </button>
        <span className="text-[10px] font-semibold text-[var(--app-text-muted)]">
          {cfg.shortCode || 'PB1'} {taxSummary.ratePct}%
        </span>
      </div>
    </section>
  );
}
