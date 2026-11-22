import React, { useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  Lock,
  Printer,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  formatWibDate,
  formatWibDateTime,
  formatWibTime,
} from '../../utils/dateFormatter';

export default function CashReconciliationModal({
  cashierShift,
  canAuditShift,
  onSaveReconciliation,
  onCloseShiftZReport,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [activeTab, setActiveTab] = useState('zreport'); // 'zreport' | 'history'
  const systemBalance = Number(cashierShift?.physicalCashBalance || 0);
  const [countedPhysical, setCountedPhysical] = useState(
    cashierShift?.latestOpname?.countedAmount ?? systemBalance,
  );
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const difference = countedPhysical - systemBalance;
  const statusMeta =
    difference === 0
      ? {
          label: isId ? 'Seimbang' : 'Balanced',
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
          diffText: 'Rp 0',
        }
      : difference > 0
        ? {
            label: isId ? 'Selisih Lebih' : 'Surplus',
            cls: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
            diffText: `+${formatRupiah(difference, true)}`,
          }
        : {
            label: isId ? 'Selisih Kurang' : 'Deficit',
            cls: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
            diffText: `-${formatRupiah(Math.abs(difference), true)}`,
          };

  const handleAction = async (mode) => {
    if (isSaving) return;
    if (!canAuditShift) {
      setError(
        isId
          ? 'Akses ditolak: Anda tidak memiliki izin audit atau tutup shift kasir.'
          : 'Permission denied: you lack shift closing authorization.',
      );
      return;
    }
    if (difference !== 0 && notes.trim().length < 4) {
      setError(
        isId
          ? 'Wajib isi catatan penjelasan selisih kas sebelum menyimpan audit Z-Report.'
          : 'Audit notes are required whenever cash variance is non-zero.',
      );
      return;
    }
    setError('');
    setIsSaving(true);
    try {
      if (mode === 'close') {
        await onCloseShiftZReport({
          countedAmount: countedPhysical,
          systemBalance,
          notes,
        });
      } else {
        await onSaveReconciliation({
          countedAmount: countedPhysical,
          systemBalance,
          notes,
        });
      }
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal memproses rekonsiliasi shift.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const historyList = Array.isArray(cashierShift?.history) ? cashierShift.history : [];

  return (
    <InventoryModalShell
      titleId="z-report-modal-title"
      title={
        isId
          ? 'Audit Tutup Buku & Z-Report Kasir'
          : 'Cashier Closing Audit & Z-Report'
      }
      subtitle={
        isId
          ? 'QRIS & Transfer bank tidak menambah kas fisik laci. Saldo sistem tidak pernah diubah otomatis saat terjadi selisih.'
          : 'QRIS & bank transfers are tracked separately from physical cash. System balances are preserved on variance.'
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Tabs + Print */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('zreport')}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold ${
                activeTab === 'zreport'
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {isId ? 'Ringkasan Z-Report & Opname' : 'Z-Report & Cash Count'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
                activeTab === 'history'
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isId ? 'Riwayat Rekonsiliasi' : 'Audit History'} ({historyList.length})
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Cetak Z-Report' : 'Print Z-Report'}</span>
          </button>
        </div>

        {activeTab === 'zreport' ? (
          <div className="space-y-4">
            {/* Shift Metadata */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/50 sm:grid-cols-4">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Nomor Shift' : 'Shift ID'}
                </p>
                <p className="mt-1 font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {cashierShift?.shiftId || 'SHIFT-20261119-01'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Kasir Bertugas' : 'Cashier'}
                </p>
                <p className="mt-1 font-extrabold text-slate-900 dark:text-white">
                  {cashierShift?.cashierName || 'Siti Aminah'} ({cashierShift?.drawerCode || 'Laci #01'})
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Tanggal & Buka' : 'Date & Open'}
                </p>
                <p className="mt-1 font-bold text-slate-800 tabular-nums dark:text-slate-200">
                  {formatWibDate(cashierShift?.openedAt || '2026-11-19T08:00:00+07:00', lang)},{' '}
                  {formatWibTime(cashierShift?.openedAt || '2026-11-19T08:00:00+07:00')}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Jadwal Tutup' : 'Scheduled Close'}
                </p>
                <p className="mt-1 flex items-center gap-1 font-bold text-slate-800 tabular-nums dark:text-slate-200">
                  <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>{cashierShift?.shiftCloseTime || '21:00'} WIB</span>
                </p>
              </div>
            </div>

            {/* Z-Report Sales & Drawer Breakdown */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/40">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Saldo Awal Laci' : 'Opening Drawer'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(cashierShift?.openingCashBalance || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/40">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Penjualan Tunai' : 'Cash Sales'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                  +{formatRupiah(cashierShift?.cashIncomeTotal || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/40">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Penjualan Non-Tunai (QRIS/Bank)' : 'Non-Cash Sales'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-sky-700 tabular-nums dark:text-sky-400">
                  +{formatRupiah(cashierShift?.nonCashIncomeTotal || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/40">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Pengeluaran Tunai' : 'Cash Outflow'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                  -{formatRupiah(cashierShift?.cashExpenseTotal || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/40">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  {isId ? 'Jumlah Transaksi Shift' : 'Shift Transactions'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {cashierShift?.totalTransactionCount || 0} {isId ? 'Nota' : 'Receipts'}
                </p>
              </div>
              <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3 dark:border-orange-900/40 dark:bg-orange-950/30">
                <p className="text-[10px] font-bold uppercase text-[#C24615] dark:text-orange-300">
                  {isId ? 'Saldo Akhir Sistem' : 'System Ending Cash'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(systemBalance, true)}
                </p>
              </div>
            </div>

            {/* Physical Count & Variance Check */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="zreport-physical-cash"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Saldo Fisik Laci (Hasil Hitung Uang)' : 'Counted Physical Drawer Cash'}
                </label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 dark:border-slate-700 dark:bg-slate-900">
                  <span className="text-xs font-bold text-slate-500">Rp</span>
                  <input
                    id="zreport-physical-cash"
                    type="text"
                    inputMode="numeric"
                    value={formatThousandDots(countedPhysical, true)}
                    onChange={(e) => {
                      setCountedPhysical(parseRupiahInput(e.target.value));
                      setError('');
                    }}
                    className="w-full bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none tabular-nums dark:text-white"
                  />
                </div>
              </div>

              <div className={`rounded-2xl border p-3 ${statusMeta.cls}`}>
                <p className="flex items-center gap-1.5 text-[11px] font-bold">
                  {difference === 0 ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {isId ? 'Status Rekonsiliasi:' : 'Reconciliation:'} {statusMeta.label}
                  </span>
                </p>
                <p className="mt-1 text-lg font-extrabold tabular-nums">
                  {isId ? 'Selisih:' : 'Variance:'} {statusMeta.diffText}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="zreport-audit-notes"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Catatan Audit Rekonsiliasi' : 'Reconciliation Audit Notes'}{' '}
                {difference !== 0 && <span className="text-rose-600">*</span>}
              </label>
              <textarea
                id="zreport-audit-notes"
                rows={2}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setError('');
                }}
                placeholder={
                  isId
                    ? 'Contoh: Uang tunai laci #01 dihitung sesuai dan siap disetorkan.'
                    : 'e.g. Physical cash drawer #01 verified and ready for deposit.'
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSaving || !canAuditShift}
                onClick={() => handleAction('reconcile')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#C24615] bg-[#FFF8F2] px-4 text-xs font-bold text-[#C24615] hover:bg-[#FFEFE5] disabled:opacity-50 dark:border-orange-500/50 dark:bg-orange-950/40 dark:text-orange-300"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isId ? 'Simpan Audit Kas' : 'Save Cash Audit'}</span>
              </button>
              <button
                type="button"
                disabled={isSaving || !canAuditShift}
                onClick={() => handleAction('close')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-5 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isId ? 'Tutup Shift & Simpan Z-Report' : 'Close Shift & Z-Report'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {historyList.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {isId
                  ? 'Belum ada histori penutupan shift (Z-Report) tersimpan. Simpan audit atau tutup shift untuk mencatat riwayat pertama.'
                  : 'No closed Z-Report logs recorded yet.'}
              </p>
            ) : (
              historyList.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-extrabold text-slate-900 dark:text-white">
                      {item.drawerCode} • {item.cashierName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {formatWibDateTime(item.closedAt, lang)} •{' '}
                      {isId ? 'Diaudit oleh:' : 'Audited by:'} {item.closedBy}
                    </p>
                    {item.notes && (
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {item.notes}
                      </p>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {isId ? 'Fisik:' : 'Physical:'} {formatRupiah(item.countedAmount, true)}
                    </p>
                    <p
                      className={`text-[11px] font-bold ${
                        item.difference === 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isId ? 'Selisih:' : 'Variance:'} {formatRupiah(item.difference, true)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </InventoryModalShell>
  );
}
