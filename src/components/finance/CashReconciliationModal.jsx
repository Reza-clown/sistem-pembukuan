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
          cls: 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
          diffText: 'Rp 0',
        }
      : difference > 0
        ? {
            label: isId ? 'Selisih Lebih' : 'Surplus',
            cls: 'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
            diffText: `+${formatRupiah(difference, true)}`,
          }
        : {
            label: isId ? 'Selisih Kurang' : 'Deficit',
            cls: 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('zreport')}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold ${
                activeTab === 'zreport'
                  ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              {isId ? 'Ringkasan Z-Report & Opname' : 'Z-Report & Cash Count'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
                activeTab === 'history'
                  ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                  : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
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
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-card-bg)]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Cetak Z-Report' : 'Print Z-Report'}</span>
          </button>
        </div>

        {activeTab === 'zreport' ? (
          <div className="space-y-4">
            {/* Shift Metadata */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Nomor Shift' : 'Shift ID'}
                </p>
                <p className="mt-1 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {cashierShift?.shiftId || 'SHIFT-20261119-01'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Kasir Bertugas' : 'Cashier'}
                </p>
                <p className="mt-1 font-extrabold text-[var(--app-text-primary)]">
                  {cashierShift?.cashierName || 'Siti Aminah'} ({cashierShift?.drawerCode || 'Laci #01'})
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Tanggal & Buka' : 'Date & Open'}
                </p>
                <p className="mt-1 font-bold text-[var(--app-text-primary)] tabular-nums">
                  {formatWibDate(cashierShift?.openedAt || '2026-11-19T08:00:00+07:00', lang)},{' '}
                  {formatWibTime(cashierShift?.openedAt || '2026-11-19T08:00:00+07:00')}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Jadwal Tutup' : 'Scheduled Close'}
                </p>
                <p className="mt-1 flex items-center gap-1 font-bold text-[var(--app-text-primary)] tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
                  <span>{cashierShift?.shiftCloseTime || '21:00'} WIB</span>
                </p>
              </div>
            </div>

            {/* Z-Report Sales & Drawer Breakdown */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Saldo Awal Laci' : 'Opening Drawer'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(cashierShift?.openingCashBalance || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Penjualan Tunai' : 'Cash Sales'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-success-text)] tabular-nums">
                  +{formatRupiah(cashierShift?.cashIncomeTotal || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Penjualan Non-Tunai (QRIS/Bank)' : 'Non-Cash Sales'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-info-text)] tabular-nums">
                  +{formatRupiah(cashierShift?.nonCashIncomeTotal || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Pengeluaran Tunai' : 'Cash Outflow'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-danger-text)] tabular-nums">
                  -{formatRupiah(cashierShift?.cashExpenseTotal || 0, true)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                  {isId ? 'Jumlah Transaksi Shift' : 'Shift Transactions'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {cashierShift?.totalTransactionCount || 0} {isId ? 'Nota' : 'Receipts'}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] p-3">
                <p className="text-[10px] font-bold uppercase text-[var(--app-primary-accent)]">
                  {isId ? 'Saldo Akhir Sistem' : 'System Ending Cash'}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(systemBalance, true)}
                </p>
              </div>
            </div>

            {/* Physical Count & Variance Check */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="zreport-physical-cash"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Saldo Fisik Laci (Hasil Hitung Uang)' : 'Counted Physical Drawer Cash'}
                </label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3">
                  <span className="text-xs font-bold text-[var(--app-text-secondary)]">Rp</span>
                  <input
                    id="zreport-physical-cash"
                    type="text"
                    inputMode="numeric"
                    value={formatThousandDots(countedPhysical, true)}
                    onChange={(e) => {
                      setCountedPhysical(parseRupiahInput(e.target.value));
                      setError('');
                    }}
                    className="w-full bg-transparent text-sm font-extrabold text-[var(--app-text-primary)] focus:outline-none tabular-nums"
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
                className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Catatan Audit Rekonsiliasi' : 'Reconciliation Audit Notes'}{' '}
                {difference !== 0 && <span className="text-[var(--app-danger-text)]">*</span>}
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
                className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3 text-xs text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)]"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-[var(--app-danger-text)]">
                {error}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--app-divider)] pt-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSaving || !canAuditShift}
                onClick={() => handleAction('reconcile')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-4 text-xs font-bold text-[var(--app-primary-accent)] hover:opacity-90 disabled:opacity-50"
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
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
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
              <p className="rounded-xl border border-dashed border-[var(--app-border)] py-8 text-center text-xs text-[var(--app-text-secondary)]">
                {isId
                  ? 'Belum ada histori penutupan shift (Z-Report) tersimpan. Simpan audit atau tutup shift untuk mencatat riwayat pertama.'
                  : 'No closed Z-Report logs recorded yet.'}
              </p>
            ) : (
              historyList.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-extrabold text-[var(--app-text-primary)]">
                      {item.drawerCode} • {item.cashierName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                      {formatWibDateTime(item.closedAt, lang)} •{' '}
                      {isId ? 'Diaudit oleh:' : 'Audited by:'} {item.closedBy}
                    </p>
                    {item.notes && (
                      <p className="mt-1 text-[11px] text-[var(--app-text-secondary)]">
                        {item.notes}
                      </p>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-[var(--app-text-primary)]">
                      {isId ? 'Fisik:' : 'Physical:'} {formatRupiah(item.countedAmount, true)}
                    </p>
                    <p
                      className={`text-[11px] font-bold ${
                        item.difference === 0
                          ? 'text-[var(--app-success-text)]'
                          : 'text-[var(--app-warning-text)]'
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
