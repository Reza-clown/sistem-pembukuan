import React, { useMemo, useState } from 'react';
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

const ACCOUNT_OPTGROUPS = [
  {
    key: '4',
    labelId: 'Pemasukan (Penjualan)',
    labelEn: 'Revenue (Sales)',
    shortId: 'Pemasukan',
    shortEn: 'Revenue',
  },
  {
    key: '5',
    labelId: 'Bahan Baku & Kemasan',
    labelEn: 'Ingredients & Packaging',
    shortId: 'Bahan Baku & Kemasan',
    shortEn: 'Ingredients & Packaging',
  },
  {
    key: '6',
    labelId: 'Biaya Operasional Toko',
    labelEn: 'Store Operating Expenses',
    shortId: 'Biaya Operasional Toko',
    shortEn: 'Store Operating Expenses',
  },
  {
    key: '7',
    labelId: 'Pajak',
    labelEn: 'Tax',
    shortId: 'Pajak',
    shortEn: 'Tax',
  },
  {
    key: '8',
    labelId: 'Laba & Cadangan Kas',
    labelEn: 'Profit & Cash Reserves',
    shortId: 'Laba & Cadangan Kas',
    shortEn: 'Profit & Cash Reserves',
  },
];

function resolveAccountGroupKey(account) {
  const firstDigit = String(account?.code ?? '').trim().charAt(0);
  if (['4', '5', '6', '7', '8'].includes(firstDigit)) {
    return firstDigit;
  }
  if (account?.categoryGroup === 'revenue' || account?.accountType === 'income') {
    return '4';
  }
  if (account?.categoryGroup === 'cogs') {
    return '5';
  }
  if (account?.categoryGroup === 'opex') {
    return '6';
  }
  if (account?.accountType === 'tax') {
    return '7';
  }
  if (account?.accountType === 'shu' || account?.categoryGroup === 'tax_shu') {
    return '8';
  }
  return 'other';
}

export function AdjustingJournalModal({
  accounts = [],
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
    referenceNo: '',
    reason: '',
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const groupedAccounts = useMemo(() => {
    const buckets = new Map();
    for (const acc of accounts) {
      const groupKey = resolveAccountGroupKey(acc);
      if (!buckets.has(groupKey)) buckets.set(groupKey, []);
      buckets.get(groupKey).push(acc);
    }

    const ordered = [];
    for (const meta of ACCOUNT_OPTGROUPS) {
      const items = buckets.get(meta.key);
      if (items?.length) {
        ordered.push({ ...meta, items });
        buckets.delete(meta.key);
      }
    }

    for (const [key, items] of buckets.entries()) {
      if (items?.length) {
        ordered.push({
          key,
          labelId: 'Kategori Lainnya',
          labelEn: 'Other Categories',
          shortId: 'Kategori Lainnya',
          shortEn: 'Other Categories',
          items,
        });
      }
    }
    return ordered;
  }, [accounts]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === form.accountId) || accounts[0] || null,
    [accounts, form.accountId],
  );
  const selectedGroupMeta = useMemo(() => {
    if (!selectedAccount) return null;
    const key = resolveAccountGroupKey(selectedAccount);
    return ACCOUNT_OPTGROUPS.find((g) => g.key === key) || null;
  }, [selectedAccount]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setError('');
    setIsSaving(true);
    try {
      await onSubmitJournal({ ...form, lang });
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          (isId
            ? 'Gagal menyimpan koreksi catatan keuangan.'
            : 'Failed to save financial correction.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="adjusting-journal-title"
      title={isId ? 'Koreksi Catatan Keuangan' : 'Financial Record Correction'}
      subtitle={
        isId
          ? 'Catat koreksi jika ada selisih angka pada laporan. Riwayat perubahan otomatis tersimpan beserta nama pencatat.'
          : 'Record a correction if any figures differ in the report. Change history is saved automatically with your name.'
      }
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="adj-account-select"
            className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Pilih Kategori Keuangan' : 'Select Financial Category'}
          </label>
          <select
            id="adj-account-select"
            value={form.accountId}
            onChange={(e) => setForm((p) => ({ ...p, accountId: e.target.value }))}
            className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
          >
            {groupedAccounts.map((group) => (
              <optgroup
                key={group.key}
                label={isId ? group.labelId : group.labelEn}
              >
                {group.items.map((a) => (
                  <option key={a.id} value={a.id}>
                    {isId ? a.nameId : a.nameEn}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {selectedAccount && (
            <p className="mt-1.5 text-[11px] font-medium text-[var(--app-text-muted)]">
              {isId
                ? `Info akun: ${selectedGroupMeta?.shortId || selectedAccount.categoryLabelId || 'Kategori Keuangan'}${selectedAccount.code ? ` • Kode ${selectedAccount.code}` : ''}`
                : `Account info: ${selectedGroupMeta?.shortEn || selectedAccount.categoryLabelEn || 'Financial Category'}${selectedAccount.code ? ` • Code ${selectedAccount.code}` : ''}`}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="adj-direction-select"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Jenis Koreksi' : 'Correction Type'}
            </label>
            <select
              id="adj-direction-select"
              value={form.direction}
              onChange={(e) => setForm((p) => ({ ...p, direction: e.target.value }))}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]"
            >
              <option value="increase">{isId ? 'Tambah Nominal (+)' : 'Increase Amount (+)'}</option>
              <option value="decrease">{isId ? 'Kurangi Nominal (-)' : 'Decrease Amount (-)'}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="adj-amount-input"
              className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
            >
              {isId ? 'Nominal Koreksi (Rp)' : 'Correction Amount (IDR)'}
            </label>
            <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3">
              <span className="text-xs font-bold text-[var(--app-text-secondary)]">Rp</span>
              <input
                id="adj-amount-input"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(form.amount, true)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, amount: parseRupiahInput(e.target.value) }))
                }
                className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] focus:outline-none tabular-nums"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="adj-ref-input"
            className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Nomor Bukti / Referensi' : 'Reference Number'}
          </label>
          <input
            id="adj-ref-input"
            type="text"
            value={form.referenceNo}
            onChange={(e) => setForm((p) => ({ ...p, referenceNo: e.target.value }))}
            placeholder={
              isId
                ? 'Otomatis dibuat saat disimpan (ADJ-YYYYMMDD-XXXX)'
                : 'Auto-generated on save (ADJ-YYYYMMDD-XXXX)'
            }
            className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:font-normal placeholder:text-[var(--app-text-muted)]"
          />
        </div>

        <div>
          <label
            htmlFor="adj-reason-input"
            className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Alasan Koreksi (Wajib)' : 'Correction Reason (Required)'}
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
                ? 'Contoh: Selisih transfer masuk akhir bulan atau tagihan listrik susulan.'
                : 'e.g. Month-end bank transfer difference or late utility bill.'
            }
            className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
          />
        </div>

        {error && (
          <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-[var(--app-danger-text)]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-[var(--app-divider)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isId ? 'Simpan Koreksi' : 'Save Correction'}</span>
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
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--app-divider)] pb-3">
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
                  ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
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
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Saldo Awal' : 'Opening'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(account.openingBalance || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Total Debit' : 'Total Debit'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(account.debitAmount || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Total Kredit' : 'Total Credit'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(account.creditAmount || 0, true)}
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  isIncome
                    ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)]'
                    : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)]'
                }`}
              >
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Nilai Akhir' : 'Ending Value'}
                </p>
                <p
                  className={`mt-1 text-sm font-extrabold tabular-nums ${
                    isIncome
                      ? 'text-[var(--app-success-text)]'
                      : 'text-[var(--app-danger-text)]'
                  }`}
                >
                  {isIncome ? '+' : '-'}
                  {formatRupiah(account.amount, true)}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[var(--app-border)] p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[11px] text-[var(--app-text-secondary)]">{isId ? 'Kode & ID Akun' : 'Code & ID'}</dt>
                <dd className="font-bold text-[var(--app-text-primary)]">
                  {account.displayCode} (COA {account.code})
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--app-text-secondary)]">{isId ? 'Kategori & Sub-Akun' : 'Category'}</dt>
                <dd className="font-bold text-[var(--app-text-primary)]">
                  {isId ? account.categoryLabelId : account.categoryLabelEn} /{' '}
                  {isId ? account.subCategoryLabelId : account.subCategoryLabelEn}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--app-text-secondary)]">{isId ? 'Periode Aktif' : 'Period'}</dt>
                <dd className="font-bold text-[var(--app-text-primary)]">{periodLabel}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--app-text-secondary)]">{isId ? 'Frekuensi & Rasio' : 'Frequency & Ratio'}</dt>
                <dd className="font-bold text-[var(--app-text-primary)] tabular-nums">
                  {isId ? account.frequencyLabelId : account.frequencyLabelEn} (
                  {isId ? account.ratioSuffixId : account.ratioSuffixEn})
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[11px] text-[var(--app-text-secondary)]">{isId ? 'Catatan Pembukuan' : 'Accounting Notes'}</dt>
                <dd className="mt-0.5 leading-relaxed text-[var(--app-text-secondary)]">
                  {isId ? account.notesId : account.notesEn}
                </dd>
              </div>
            </dl>

            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3.5 py-2.5 text-[11px] text-[var(--app-warning-text)]">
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
              <p className="rounded-xl border border-dashed border-[var(--app-border)] py-8 text-center text-xs text-[var(--app-text-secondary)]">
                {isId
                  ? 'Pos ini merupakan rekap periodik atau alokasi akuntansi. Gunakan Catat Transaksi atau Jurnal Penyesuaian untuk menambah entri terperinci.'
                  : 'This account represents a periodic summary or accounting allocation.'}
              </p>
            ) : (
              <>
                {sourceData.transactions.map((trx) => (
                  <div
                    key={trx.id}
                    className="flex flex-col gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--app-text-primary)]">
                        {trx.description}
                      </p>
                      <p className="text-[11px] text-[var(--app-text-secondary)]">
                        {trx.id} • {formatWibDate(trx.transactionDate || trx.createdAt, lang)} •{' '}
                        {trx.cashierName || '-'} • {trx.paymentLabel}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
                        {formatRupiah(trx.amount, true)}
                      </p>
                      <span
                        className={`text-[10px] font-bold ${
                          trx.status === 'cancelled'
                            ? 'text-[var(--app-danger-text)]'
                            : 'text-[var(--app-success-text)]'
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
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[var(--app-text-primary)]">
                        {mov.itemName} ({mov.quantity} {mov.unit})
                      </p>
                      <p className="text-[11px] text-[var(--app-text-secondary)]">
                        {mov.id} • {mov.reason}
                      </p>
                    </div>
                    <span className="rounded-md bg-[var(--app-primary-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary-accent)]">
                      {isId ? 'Pemakaian Produksi' : 'Production Usage'}
                    </span>
                  </div>
                ))}

                {(sourceData.goodsReceipts || []).map((grn) => (
                  <div
                    key={grn.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[var(--app-text-primary)]">
                        {grn.receiptNumber} ({grn.poNumber}) • {grn.supplierName}
                      </p>
                      <p className="text-[11px] text-[var(--app-text-secondary)]">
                        {formatWibDateTime(grn.receivedAt, lang)} • {grn.actor}
                      </p>
                    </div>
                    <span className="shrink-0 font-extrabold text-[var(--app-success-text)] tabular-nums">
                      {formatRupiah(grn.totalAmount, true)}
                    </span>
                  </div>
                ))}

                {sourceData.adjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[var(--app-text-primary)]">
                        {adj.id}: {adj.reason}
                      </p>
                      <p className="text-[11px] text-[var(--app-text-secondary)]">
                        {formatWibDateTime(adj.createdAt, lang)} • {adj.createdBy}
                      </p>
                    </div>
                    <span className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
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
                className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 sm:grid-cols-3"
              >
                <div>
                  <label
                    htmlFor="detail-status-select"
                    className="mb-1 block text-[11px] font-bold text-[var(--app-text-primary)]"
                  >
                    {isId ? 'Status Rekonsiliasi Pos' : 'Reconciliation Status'}
                  </label>
                  <select
                    id="detail-status-select"
                    value={statusChoice}
                    onChange={(e) => setStatusChoice(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)]"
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
                    className="mb-1 block text-[11px] font-bold text-[var(--app-text-primary)]"
                  >
                    {isId ? 'Label Sub-Kategori Akun' : 'Sub-Category Label'}
                  </label>
                  <input
                    id="detail-subcat-input"
                    type="text"
                    value={subCategoryNote}
                    onChange={(e) => setSubCategoryNote(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)]"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingMeta}
                    className="h-9 w-full rounded-xl bg-[var(--app-primary)] px-3 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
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
                <p className="text-center text-xs text-[var(--app-text-secondary)] py-4">
                  {isId ? 'Belum ada catatan audit khusus untuk akun ini.' : 'No specific audit logs for this account yet.'}
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3 text-xs"
                  >
                    <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[var(--app-text-primary)]">
                        {isId ? log.noteId : log.noteEn}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onNavigateTransactions}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Lihat Transaksi' : 'View Transactions'}</span>
            </button>
            <button
              type="button"
              onClick={() => onExportAccountDetail(account, sourceData)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Ekspor Rincian' : 'Export Detail'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Cetak Detail' : 'Print Detail'}</span>
            </button>
          </div>

          {canAdjust && (
            <button
              type="button"
              onClick={() => onOpenAdjustmentForAccount(account.id)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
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
