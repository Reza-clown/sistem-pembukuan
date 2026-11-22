import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  FileUp,
  Info,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_STATEMENT_CSV } from '../../constants/paymentData';
import { getBookVsStatementSnapshot } from '../../services/bankService';
import { formatRupiah } from '../../utils/currency';
import { formatWibDateTime } from '../../utils/dateFormatter';
import { isBankAccount } from '../../utils/settlementCalculator';

const STATUS_BADGE = {
  matched: {
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    labelId: 'Matched',
    labelEn: 'Matched',
  },
  partially_matched: {
    cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
    labelId: 'Partially Matched',
    labelEn: 'Partially Matched',
  },
  requires_review: {
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    labelId: 'Requires Review',
    labelEn: 'Requires Review',
  },
  duplicate: {
    cls: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/60',
    labelId: 'Duplicate',
    labelEn: 'Duplicate',
  },
  unmatched: {
    cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
    labelId: 'Unmatched',
    labelEn: 'Unmatched',
  },
};

export default function BankReconciliationModal({
  accounts,
  initialAccountId,
  reconciliationState,
  onSelectAccount,
  onRunAutoMatch,
  onImportStatementCsv,
  onManualMatch,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const bankAccounts = useMemo(
    () => (accounts || []).filter(isBankAccount),
    [accounts],
  );
  const [activeAccountId, setActiveAccountId] = useState(
    initialAccountId || bankAccounts[0]?.id || 'PAY-002',
  );
  const [statusFilter, setStatusFilter] = useState('all');
  const [editingItem, setEditingItem] = useState(null);
  const [selectedCandidateKey, setSelectedCandidateKey] = useState('');
  const [selectedMatchStatus, setSelectedMatchStatus] = useState('matched');
  const [auditorNote, setAuditorNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const activeAccount =
    bankAccounts.find((b) => b.id === activeAccountId) || bankAccounts[0];
  const results = reconciliationState?.results || [];
  const mutations = reconciliationState?.mutations || [];
  const candidates = reconciliationState?.candidates || [];
  const summary = reconciliationState?.summary || {
    counts: {},
    total: 0,
    totalDifference: 0,
    unmatchedAmount: 0,
  };
  const mutationsMap = Object.fromEntries(mutations.map((m) => [m.id, m]));
  const bookSnapshot = getBookVsStatementSnapshot(activeAccount, mutations);

  const visibleResults = results.filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter,
  );

  const handleChangeAccount = (nextId) => {
    setActiveAccountId(nextId);
    setEditingItem(null);
    setFeedback(null);
    onSelectAccount(nextId);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const text = await file.text();
      const res = await onImportStatementCsv(activeAccountId, text);
      setFeedback({
        type: 'success',
        text: isId
          ? `Impor berhasil: ${res.importedCount} baris mutasi baru dicocokkan.`
          : `Import succeeded: ${res.importedCount} new statement rows matched.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mengimpor file CSV.',
      });
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const handleImportSampleCsv = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await onImportStatementCsv(activeAccountId, SAMPLE_STATEMENT_CSV);
      setFeedback({
        type: 'success',
        text: isId
          ? `Contoh mutasi CSV berhasil diimpor (${res.importedCount} baris) & dicocokkan ulang.`
          : `Sample CSV statement imported (${res.importedCount} rows) & matched.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mengimpor contoh CSV.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveManualMatch = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onManualMatch({
        accountId: activeAccountId,
        mutationId: editingItem.mutationId,
        candidateKey: selectedCandidateKey || null,
        status: selectedMatchStatus,
        note: auditorNote,
      });
      setEditingItem(null);
      setAuditorNote('');
      setFeedback({
        type: 'success',
        text: isId
          ? 'Verifikasi rekonsiliasi manual disimpan beserta catatan auditor.'
          : 'Manual reconciliation verification saved with auditor note.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan pencocokan manual.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bank-reconciliation-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#151B28]">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="bank-reconciliation-modal-title"
                className="text-base font-extrabold text-slate-900 dark:text-white"
              >
                {isId
                  ? 'Rekonsiliasi Mutasi Rekening Bank'
                  : 'Business Bank Statement Reconciliation'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isId
                  ? 'Bandingkan buku transaksi POS internal, settlement provider, dan mutasi rekening koran. Kesamaan nominal tanpa referensi hanya ditandai Requires Review.'
                  : 'Compare internal POS ledger, provider settlements, and bank statements. Amount-only matches without a reference are flagged as Requires Review.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup rekonsiliasi bank' : 'Close bank reconciliation'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
          {/* Account & Import Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="recon-bank-select" className="font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Rekening:' : 'Account:'}
              </label>
              <select
                id="recon-bank-select"
                value={activeAccountId}
                onChange={(e) => handleChangeAccount(e.target.value)}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
              >
                {bankAccounts.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.accountName} ({bank.maskedAccountNumber})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Impor Mutasi CSV' : 'Import Statement CSV'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleImportSampleCsv}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-200"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Uji Impor CSV Contoh' : 'Import Sample CSV'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => onRunAutoMatch(activeAccountId)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C24615] px-3.5 py-1.5 font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Cocokkan Ulang' : 'Run Auto-Match'}</span>
              </button>
            </div>
          </div>

          {/* Book Balance vs Bank Statement Balance (Separated Explicitly) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 p-3.5 dark:border-slate-800">
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isId ? 'Saldo Buku Internal' : 'Internal Book Balance'}
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(bookSnapshot.bookBalance, true)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 p-3.5 dark:border-slate-800">
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isId ? 'Saldo Statement Bank (Impor/Sync)' : 'Bank Statement Balance'}
              </p>
              <p className="mt-1 text-base font-extrabold text-sky-700 tabular-nums dark:text-sky-300">
                {bookSnapshot.bankStatementBalance !== null
                  ? formatRupiah(bookSnapshot.bankStatementBalance, true)
                  : '-'}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                {bookSnapshot.statementSyncedAt
                  ? formatWibDateTime(bookSnapshot.statementSyncedAt, lang)
                  : '-'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 p-3.5 dark:border-slate-800">
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isId ? 'Selisih Rekonsiliasi Item' : 'Matched Item Variance'}
              </p>
              <p
                className={`mt-1 text-base font-extrabold tabular-nums ${
                  summary.totalDifference === 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {formatRupiah(Math.abs(summary.totalDifference), true)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 p-3.5 dark:border-slate-800">
              <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isId ? 'Nominal Belum Cocok' : 'Unmatched / Review Total'}
              </p>
              <p className="mt-1 text-base font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                {formatRupiah(summary.unmatchedAmount, true)}
              </p>
            </div>
          </div>

          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`flex items-start gap-2 rounded-2xl border p-3 font-semibold ${
                feedback.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Status Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `${isId ? 'Semua' : 'All'} (${summary.total})` },
              { id: 'matched', label: `Matched (${summary.counts.matched || 0})` },
              { id: 'partially_matched', label: `Partially Matched (${summary.counts.partially_matched || 0})` },
              { id: 'requires_review', label: `Requires Review (${summary.counts.requires_review || 0})` },
              { id: 'unmatched', label: `Unmatched (${summary.counts.unmatched || 0})` },
              { id: 'duplicate', label: `Duplicate (${summary.counts.duplicate || 0})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  statusFilter === pill.id
                    ? 'bg-[#C24615] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Manual Match Editor */}
          {editingItem && (
            <form
              onSubmit={handleSaveManualMatch}
              className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/50 dark:bg-orange-950/20"
            >
              <div className="flex items-center justify-between">
                <p className="font-extrabold text-[#C24615] dark:text-orange-300">
                  {isId
                    ? `Pencocokan Manual Mutasi ${editingItem.mutationId}`
                    : `Manual Auditor Match for ${editingItem.mutationId}`}
                </p>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="font-bold text-slate-500 hover:text-slate-800"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Pasangkan dengan Transaksi / Settlement Internal' : 'Link to Internal Record'}
                  </label>
                  <select
                    value={selectedCandidateKey}
                    onChange={(e) => setSelectedCandidateKey(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                  >
                    <option value="">{isId ? '-- Tidak ada pasangan internal --' : '-- No internal record --'}</option>
                    {candidates.map((cand) => (
                      <option key={cand.key} value={cand.key}>
                        [{cand.type}] {cand.id} - {formatRupiah(cand.amount, true)} ({cand.label})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Keputusan Status' : 'Resolution Status'}
                  </label>
                  <select
                    value={selectedMatchStatus}
                    onChange={(e) => setSelectedMatchStatus(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                  >
                    <option value="matched">Matched</option>
                    <option value="partially_matched">Partially Matched</option>
                    <option value="requires_review">Requires Review</option>
                    <option value="unmatched">Unmatched</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Catatan Auditor (Wajib) *' : 'Auditor Note (Required) *'}
                </label>
                <input
                  type="text"
                  required
                  value={auditorNote}
                  onChange={(e) => setAuditorNote(e.target.value)}
                  placeholder={
                    isId
                      ? 'Contoh: Dikonfirmasi cocok dengan struk QRIS #INV-20261119-029'
                      : 'Example: Verified against POS receipt #INV-20261119-029'
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[38px] rounded-xl bg-[#C24615] px-4 py-1.5 font-bold text-white hover:bg-[#D9531E]"
                >
                  {isId ? 'Simpan Verifikasi Auditor' : 'Save Auditor Verification'}
                </button>
              </div>
            </form>
          )}

          {/* Reconciliation Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <th className="px-4 py-2.5">{isId ? 'Mutasi Bank' : 'Bank Mutation'}</th>
                  <th className="px-3 py-2.5">{isId ? 'Referensi Internal' : 'Internal Match'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Nilai Bank' : 'Bank Value'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Nilai Internal' : 'Internal'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Selisih' : 'Diff'}</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">{isId ? 'Aksi' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleResults.map((rec) => {
                  const mut = mutationsMap[rec.mutationId] || {};
                  const badge = STATUS_BADGE[rec.status] || STATUS_BADGE.unmatched;
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 align-top">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {mut.description || rec.mutationId}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {rec.mutationId} • Ref: {rec.bankReference || '-'} •{' '}
                          {formatWibDateTime(rec.postedAt, lang)}
                        </p>
                        {rec.verifiedBy && (
                          <p className="mt-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {isId ? 'Diverifikasi:' : 'Verified:'} {rec.verifiedBy} ({rec.note})
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 align-top">
                        <p className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                          {rec.candidateId || '-'}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          {rec.rule}
                        </p>
                      </td>

                      <td className="px-3 py-3 align-top text-right font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {rec.direction === 'debit' ? '-' : '+'}
                        {formatRupiah(rec.bankAmount, true)}
                      </td>

                      <td className="px-3 py-3 align-top text-right font-bold tabular-nums text-slate-700 dark:text-slate-200">
                        {rec.internalAmount !== null
                          ? formatRupiah(rec.internalAmount, true)
                          : '-'}
                      </td>

                      <td className="px-3 py-3 align-top text-right font-bold tabular-nums text-amber-700 dark:text-amber-300">
                        {rec.difference !== null
                          ? formatRupiah(Math.abs(rec.difference), true)
                          : '-'}
                      </td>

                      <td className="px-3 py-3 align-top">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${badge.cls}`}
                        >
                          {isId ? badge.labelId : badge.labelEn}
                        </span>
                      </td>

                      <td className="px-4 py-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(rec);
                            setSelectedCandidateKey(
                              rec.candidateKey || rec.suggestedKeys?.[0] || '',
                            );
                            setSelectedMatchStatus(
                              rec.status === 'unmatched' ? 'matched' : rec.status,
                            );
                            setAuditorNote(rec.note || '');
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#C24615] hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-900 dark:text-orange-300"
                        >
                          {isId ? 'Verifikasi / Cocokkan' : 'Verify / Match'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isId
                ? 'Format CSV didukung: Tanggal, Keterangan, Referensi, Debit, Kredit (atau kolom Nominal bertanda).'
                : 'Supported CSV headers: Date, Description, Reference, Debit, Credit (or signed Amount).'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
