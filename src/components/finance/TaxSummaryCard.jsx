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
    authorityId: cfg.authorityId || 'Bapenda Kabupaten Sleman',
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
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
                    ? 'bg-[#C24615] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onDownloadTaxRecap}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
                ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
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
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Dasar Pengenaan (DPP)' : 'Tax Base'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(taxSummary.taxableBase, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? `Kewajiban (${taxSummary.ratePct}%)` : `Liability (${taxSummary.ratePct}%)`}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(taxSummary.estimatedTax, true)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                <p className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                  {isId ? 'Sudah Dibayar' : 'Paid'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-emerald-800 tabular-nums dark:text-emerald-300">
                  {formatRupiah(taxSummary.paidAmount, true)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/30">
                <p className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300">
                  {isId ? 'Sisa Kewajiban' : 'Remaining'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-amber-900 tabular-nums dark:text-amber-200">
                  {formatRupiah(taxSummary.remainingObligation, true)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {isId ? 'Histori Pembayaran & Dokumen SSPD' : 'Payment History & Tax Receipts'}
              </h4>
              {taxSummary.payments?.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  {isId ? 'Belum ada bukti setor pajak tercatat.' : 'No tax payment records yet.'}
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {taxSummary.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/60 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {p.referenceNumber}
                          </span>
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {isId ? 'Terverifikasi' : 'Verified'}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {p.period}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          {isId ? p.taxTypeId : p.taxTypeEn} • SPTPD: {p.reportingRef}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {formatWibDate(p.paymentDate, lang)} •{' '}
                          {isId ? p.paymentMethodId : p.paymentMethodEn}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatRupiah(p.amountPaid, true)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300">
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
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Nominal Setoran Pajak (IDR)' : 'Tax Amount Paid (IDR)'}
                </label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 dark:border-slate-700 dark:bg-slate-900">
                  <span className="text-xs font-bold text-slate-500">Rp</span>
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
                    className="w-full bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none tabular-nums dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tax-pay-ref"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-pay-sptpd"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-pay-method"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Kanal Pembayaran' : 'Payment Channel'}
                </label>
                <select
                  id="tax-pay-method"
                  value={paymentForm.paymentMethodLabel}
                  onChange={(e) =>
                    setPaymentForm((p) => ({ ...p, paymentMethodLabel: e.target.value }))
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="Transfer Bank BCA (•••• 8821)">Transfer Bank BCA (•••• 8821)</option>
                  <option value="Transfer Bank Mandiri (•••• 4410)">Transfer Bank Mandiri (•••• 4410)</option>
                  <option value="Virtual Account Bapenda / QRIS">Virtual Account Bapenda / QRIS</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="tax-pay-notes"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isBusy || !canEditConfig}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-5 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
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
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Skema Pajak Gerai' : 'Outlet Tax Scheme'}
                </label>
                <select
                  id="tax-scheme-select"
                  value={configForm.schemeId}
                  onChange={(e) => handleSelectScheme(e.target.value)}
                  disabled={!canEditConfig}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Nama Jenis Pajak' : 'Tax Label'}
                </label>
                <input
                  id="tax-name-input"
                  type="text"
                  value={configForm.taxNameId}
                  onChange={(e) => setConfigForm((p) => ({ ...p, taxNameId: e.target.value }))}
                  disabled={!canEditConfig}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-rate-input"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
                  className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="tax-base-select"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Dasar Pengenaan Pajak (DPP)' : 'Taxable Base'}
                </label>
                <select
                  id="tax-base-select"
                  value={configForm.taxBaseMode}
                  onChange={(e) => setConfigForm((p) => ({ ...p, taxBaseMode: e.target.value }))}
                  disabled={!canEditConfig}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
                  className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isBusy || !canEditConfig}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-5 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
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
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <FileText className="h-4 w-4" />
          </div>
          <h2
            id="tax-summary-heading"
            className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {copy.taxCardTitle} ({taxSummary.ratePct}%)
          </h2>
        </div>

        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            isCompliant
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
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

      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {isId ? (
          <>
            Kewajiban kas daerah periode berjalan sebesar{' '}
            <strong className="font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(taxSummary.estimatedTax, true)}
            </strong>{' '}
            jatuh tempo{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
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
            <strong className="font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatRupiah(taxSummary.estimatedTax, true)}
            </strong>{' '}
            is due{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {taxSummary.dueDateLabelEn}
            </span>
            .
          </>
        )}
      </p>

      {/* Key Tax Details */}
      <dl className="mt-3 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-[11px] dark:border-slate-800 dark:bg-slate-900/40">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'Dasar Pengenaan (DPP)' : 'Tax Base'}
          </dt>
          <dd className="font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {formatRupiah(taxSummary.taxableBase, true)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'Sudah Disetor' : 'Paid'}
          </dt>
          <dd className="font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatRupiah(taxSummary.paidAmount, true)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">
            {isId ? 'No. Bukti Setor' : 'Receipt Ref'}
          </dt>
          <dd className="font-semibold text-slate-700 tabular-nums dark:text-slate-300">
            {taxSummary.latestReceiptRef}
          </dd>
        </div>
      </dl>

      <div className="mt-3.5 flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenTaxModal}
          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-extrabold text-[#C24615] hover:text-[#D9531E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
        >
          <span>
            {isId
              ? `Lihat Rekap Faktur ${cfg.shortCode || 'PB1'} ->`
              : `View ${cfg.shortCode || 'PB1'} Tax Recap ->`}
          </span>
        </button>
        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
          {cfg.shortCode || 'PB1'} {taxSummary.ratePct}%
        </span>
      </div>
    </section>
  );
}
