import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Download,
  ExternalLink,
  History,
  Loader2,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import { formatWibDate, formatWibDateTime } from '../../utils/dateFormatter';
import { getFinancialAuditLogs } from '../../services/financialService';
import { getAccountSourceTransactions } from '../../services/profitLossService';

export function AdjustingJournalModal({
  accounts,
  initialAccountId = 'ACC-001',
  onSubmitJournal,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [form, setForm] = useState(() => ({
    accountId: initialAccountId || accounts[0]?.id || 'ACC-001',
    direction: 'increase',
    amount: 0,
    referenceNo: `ADJ-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`,
    reason: '',
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setError('');
    setIsSaving(true);
    try {
      await onSubmitJournal({ ...form, lang });
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal mencatat jurnal penyesuaian.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="adjusting-journal-title"
      title={isId ? 'Catat Jurnal Penyesuaian (Audit Trail)' : 'Record Adjusting Journal Entry'}
      subtitle={
        isId
          ? 'Nilai laporan agregasi tidak diubah secara langsung. Koreksi dilakukan melalui jurnal resmi dengan alasan & identitas pencatat.'
          : 'Aggregated ledger totals cannot be edited directly. Corrections require an auditable adjusting journal entry.'
      }
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="adj-account-select"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            {isId ? 'Pilih Pos Akun Keuangan' : 'Target Financial Account'}
          </label>
          <select
            id="adj-account-select"
            value={form.accountId}
            onChange={(e) => setForm((p) => ({ ...p, accountId: e.target.value }))}
            className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.displayCode} ({a.code}) - {isId ? a.nameId : a.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="adj-direction-select"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Arah Penyesuaian' : 'Adjustment Type'}
            </label>
            <select
              id="adj-direction-select"
              value={form.direction}
              onChange={(e) => setForm((p) => ({ ...p, direction: e.target.value }))}
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="increase">{isId ? 'Tambah Nilai Pos (+)' : 'Increase Account (+)'}</option>
              <option value="decrease">{isId ? 'Kurangi Nilai Pos (-)' : 'Decrease Account (-)'}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="adj-amount-input"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Nominal Koreksi (IDR)' : 'Adjustment Amount (IDR)'}
            </label>
            <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 dark:border-slate-700 dark:bg-slate-900">
              <span className="text-xs font-bold text-slate-500">Rp</span>
              <input
                id="adj-amount-input"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(form.amount, true)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, amount: parseRupiahInput(e.target.value) }))
                }
                className="w-full bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none tabular-nums dark:text-white"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="adj-ref-input"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            {isId ? 'Nomor Referensi Dokumen' : 'Reference Voucher'}
          </label>
          <input
            id="adj-ref-input"
            type="text"
            value={form.referenceNo}
            onChange={(e) => setForm((p) => ({ ...p, referenceNo: e.target.value }))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="adj-reason-input"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            {isId ? 'Alasan Koreksi (Wajib untuk Audit)' : 'Audit Reason (Required)'}
          </label>
          <textarea
            id="adj-reason-input"
            rows={2}
            value={form.reason}
            onChange={(e) => {
              setForm((p) => ({ ...p, reason: e.target.value }));
              setError('');
            }}
            placeholder={
              isId
                ? 'Contoh: Penyesuaian selisih settlement QRIS akhir bulan atau akrual tagihan listrik.'
                : 'e.g. Month-end QRIS settlement timing adjustment or utility accrual.'
            }
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {error && (
          <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-5 text-xs font-bold text-white hover:bg-[#D9531E]"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isId ? 'Simpan Jurnal Penyesuaian' : 'Post Adjusting Entry'}</span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}

export default function FinancialDetailDrawer({
  account,
  initialTab = 'overview',
  periodLabel,
  allTransactions,
  stockMovements,
  goodsReceipts = [],
  adjustments,
  canAdjust,
  onOpenAdjustmentForAccount,
  onUpdateAccountMeta,
  onNavigateTransactions,
  onExportAccountDetail,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [statusChoice, setStatusChoice] = useState(account?.status || 'balanced');
  const [subCategoryNote, setSubCategoryNote] = useState(
    isId ? account?.subCategoryLabelId || '' : account?.subCategoryLabelEn || '',
  );
  const [savingMeta, setSavingMeta] = useState(false);

  if (!account) return null;

  const sourceData = getAccountSourceTransactions(
    account,
    allTransactions,
    stockMovements,
    adjustments,
    goodsReceipts,
  );
  const auditLogs = getFinancialAuditLogs(account.id);
  const isIncome = account.accountType === 'income';

  const handleSaveCategoryMeta = async (e) => {
    e.preventDefault();
    if (savingMeta) return;
    setSavingMeta(true);
    try {
      await onUpdateAccountMeta(account.id, {
        status: statusChoice,
        ...(isId
          ? { subCategoryLabelId: subCategoryNote }
          : { subCategoryLabelEn: subCategoryNote }),
      });
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="financial-detail-modal-title"
      title={isId ? 'Detail Pos Keuangan' : 'Financial Account Detail'}
      subtitle={`${account.displayCode} (${account.code}) • ${
        isId ? account.nameId : account.nameEn
      }`}
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Drawer Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3 dark:border-slate-800">
          {[
            { id: 'overview', label: isId ? 'Ringkasan Pos' : 'Account Summary' },
            {
              id: 'sources',
              label: `${isId ? 'Transaksi Sumber' : 'Source Records'} (${
                sourceData.transactions.length +
                sourceData.stockMovements.length +
                (sourceData.goodsReceipts?.length || 0) +
                sourceData.adjustments.length
              })`,
            },
            {
              id: 'history',
              label: `${isId ? 'Riwayat & Kategori' : 'Audit & Category'} (${auditLogs.length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-4">
            {/* Core Ledger Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Saldo Awal' : 'Opening'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(account.openingBalance || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Total Debit' : 'Total Debit'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(account.debitAmount || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Total Kredit' : 'Total Credit'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(account.creditAmount || 0, true)}
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  isIncome
                    ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30'
                    : 'border-rose-200 bg-rose-50/70 dark:border-rose-900/50 dark:bg-rose-950/30'
                }`}
              >
                <p className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">
                  {isId ? 'Nilai Akhir' : 'Ending Value'}
                </p>
                <p
                  className={`mt-1 text-sm font-extrabold tabular-nums ${
                    isIncome
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {isIncome ? '+' : '-'}
                  {formatRupiah(account.amount, true)}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 p-4 text-xs dark:border-slate-800 sm:grid-cols-2">
              <div>
                <dt className="text-[11px] text-slate-500">{isId ? 'Kode & ID Akun' : 'Code & ID'}</dt>
                <dd className="font-bold text-slate-900 dark:text-white">
                  {account.displayCode} (COA {account.code})
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">{isId ? 'Kategori & Sub-Akun' : 'Category'}</dt>
                <dd className="font-bold text-slate-900 dark:text-white">
                  {isId ? account.categoryLabelId : account.categoryLabelEn} /{' '}
                  {isId ? account.subCategoryLabelId : account.subCategoryLabelEn}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">{isId ? 'Periode Aktif' : 'Period'}</dt>
                <dd className="font-bold text-slate-900 dark:text-white">{periodLabel}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">{isId ? 'Frekuensi & Rasio' : 'Frequency & Ratio'}</dt>
                <dd className="font-bold text-slate-900 tabular-nums dark:text-white">
                  {isId ? account.frequencyLabelId : account.frequencyLabelEn} (
                  {isId ? account.ratioSuffixId : account.ratioSuffixEn})
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[11px] text-slate-500">{isId ? 'Catatan Pembukuan' : 'Accounting Notes'}</dt>
                <dd className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-300">
                  {isId ? account.notesId : account.notesEn}
                </dd>
              </div>
            </dl>

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                {isId
                  ? 'Demi integritas pembukuan, nominal agregasi tidak dapat diedit langsung di tabel. Gunakan Transaksi Sumber atau Jurnal Penyesuaian ber-audit trail.'
                  : 'For ledger integrity, aggregated values cannot be edited inline. Use Source Transactions or an auditable Adjusting Journal.'}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'sources' && (
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {sourceData.transactions.length === 0 &&
            sourceData.stockMovements.length === 0 &&
            (sourceData.goodsReceipts?.length || 0) === 0 &&
            sourceData.adjustments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {isId
                  ? 'Pos ini merupakan rekap periodik atau alokasi akuntansi. Gunakan Catat Transaksi atau Jurnal Penyesuaian untuk menambah entri terperinci.'
                  : 'This account represents a periodic summary or accounting allocation.'}
              </p>
            ) : (
              <>
                {sourceData.transactions.map((trx) => (
                  <div
                    key={trx.id}
                    className="flex flex-col gap-1.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {trx.description}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {trx.id} • {formatWibDate(trx.transactionDate || trx.createdAt, lang)} •{' '}
                        {trx.cashierName || '-'} • {trx.paymentLabel}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatRupiah(trx.amount, true)}
                      </p>
                      <span
                        className={`text-[10px] font-bold ${
                          trx.status === 'cancelled'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {trx.status === 'cancelled'
                          ? isId
                            ? 'Dibatalkan (Tidak Dihitung)'
                            : 'Voided (Excluded)'
                          : isId
                            ? 'Terverifikasi'
                            : 'Verified'}
                      </span>
                    </div>
                  </div>
                ))}

                {sourceData.stockMovements.map((mov) => (
                  <div
                    key={mov.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {mov.itemName} ({mov.quantity} {mov.unit})
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {mov.id} • {mov.reason}
                      </p>
                    </div>
                    <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300">
                      {isId ? 'Pemakaian Produksi' : 'Production Usage'}
                    </span>
                  </div>
                ))}

                {(sourceData.goodsReceipts || []).map((grn) => (
                  <div
                    key={grn.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs dark:border-emerald-900/40 dark:bg-emerald-950/20"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900 dark:text-white">
                        {grn.receiptNumber} ({grn.poNumber}) • {grn.supplierName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatWibDateTime(grn.receivedAt, lang)} • {grn.actor}
                      </p>
                    </div>
                    <span className="shrink-0 font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatRupiah(grn.totalAmount, true)}
                    </span>
                  </div>
                ))}

                {sourceData.adjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs dark:border-amber-900/40 dark:bg-amber-950/20"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {adj.id}: {adj.reason}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatWibDateTime(adj.createdAt, lang)} • {adj.createdBy}
                      </p>
                    </div>
                    <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {adj.direction === 'decrease' ? '-' : '+'}
                      {formatRupiah(adj.amount, true)}
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-4">
            {canAdjust && (
              <form
                onSubmit={handleSaveCategoryMeta}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50 sm:grid-cols-3"
              >
                <div>
                  <label
                    htmlFor="detail-status-select"
                    className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
                  >
                    {isId ? 'Status Rekonsiliasi Pos' : 'Reconciliation Status'}
                  </label>
                  <select
                    id="detail-status-select"
                    value={statusChoice}
                    onChange={(e) => setStatusChoice(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="balanced">{isId ? 'Seimbang' : 'Balanced'}</option>
                    <option value="unreconciled">{isId ? 'Belum Direkonsiliasi' : 'Unreconciled'}</option>
                    <option value="needs_review">{isId ? 'Perlu Pemeriksaan' : 'Needs Review'}</option>
                    <option value="pending_payment">{isId ? 'Menunggu Pembayaran' : 'Pending Payment'}</option>
                    <option value="paid">{isId ? 'Sudah Dibayar' : 'Paid'}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="detail-subcat-input"
                    className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
                  >
                    {isId ? 'Label Sub-Kategori Akun' : 'Sub-Category Label'}
                  </label>
                  <input
                    id="detail-subcat-input"
                    type="text"
                    value={subCategoryNote}
                    onChange={(e) => setSubCategoryNote(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingMeta}
                    className="h-9 w-full rounded-xl bg-[#121621] px-3 text-xs font-bold text-white hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
                  >
                    {savingMeta
                      ? isId
                        ? 'Menyimpan...'
                        : 'Saving...'
                      : isId
                        ? 'Simpan Kategori'
                        : 'Update Category'}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {auditLogs.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-4">
                  {isId ? 'Belum ada catatan audit khusus untuk akun ini.' : 'No specific audit logs for this account yet.'}
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {isId ? log.noteId : log.noteEn}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {log.actor} • {formatWibDateTime(log.at, lang)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onNavigateTransactions}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Lihat Transaksi' : 'View Transactions'}</span>
            </button>
            <button
              type="button"
              onClick={() => onExportAccountDetail(account, sourceData)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Ekspor Rincian' : 'Export Detail'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Cetak Detail' : 'Print Detail'}</span>
            </button>
          </div>

          {canAdjust && (
            <button
              type="button"
              onClick={() => onOpenAdjustmentForAccount(account.id)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Buat Jurnal Koreksi' : 'Post Adjustment'}</span>
            </button>
          )}
        </div>
      </div>
    </InventoryModalShell>
  );
}
