import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calculator,
  CheckCircle2,
  Loader2,
  Play,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';

export default function ShiftReconciliationModal({
  initialMode = 'close', // 'open' | 'reconcile' | 'handover' | 'close'
  cashierShift,
  staffList,
  outlets,
  shiftTemplates,
  onOpenShift,
  onReconcileOrClose,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [mode, setMode] = useState(initialMode);

  const cashierCandidates = useMemo(
    () =>
      staffList.filter(
        (s) =>
          s.status !== 'inactive' &&
          (s.department === 'cashier' || s.role === 'owner' || s.role === 'manager' || s.role === 'supervisor'),
      ),
    [staffList],
  );

  // Open shift form
  const [openForm, setOpenForm] = useState(() => ({
    cashierId: cashierCandidates[1]?.id || cashierCandidates[0]?.id || 'STF-014',
    outletId: outlets[0]?.id || 'OUTLET-001',
    drawerCode: 'Laci #01',
    openingCashBalance: 500000,
    shiftScheduleLabel: 'Pagi (08:00 - 16:00)',
    openingNote: '',
  }));

  // Reconcile / Handover / Close form
  const systemBalance = Number(cashierShift?.physicalCashBalance || 0);
  const [countedAmount, setCountedAmount] = useState(systemBalance);
  const [notes, setNotes] = useState('');
  const [nextCashierId, setNextCashierId] = useState(
    () =>
      cashierCandidates.find((c) => c.name !== cashierShift?.cashierName)?.id ||
      cashierCandidates[0]?.id ||
      '',
  );
  const [nextShiftLabel, setNextShiftLabel] = useState('Sore (15:30 - 22:00)');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const difference = countedAmount - systemBalance;

  const statusMeta =
    difference === 0
      ? {
          label: isId ? 'Seimbang' : 'Balanced',
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
          Icon: CheckCircle2,
          diffText: 'Rp 0',
        }
      : difference > 0
        ? {
            label: isId ? 'Selisih Lebih' : 'Cash Surplus',
            cls: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
            Icon: AlertTriangle,
            diffText: `+${formatRupiah(difference, true)}`,
          }
        : {
            label: isId ? 'Selisih Kurang' : 'Cash Deficit',
            cls: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
            Icon: AlertTriangle,
            diffText: `-${formatRupiah(Math.abs(difference), true)}`,
          };

  const StatusIcon = statusMeta.Icon;

  const handleOpenShiftSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setError('');
    setIsSaving(true);
    try {
      const chosenCashier = staffList.find((s) => s.id === openForm.cashierId);
      const chosenOutlet = outlets.find((o) => o.id === openForm.outletId);
      await onOpenShift({
        ...openForm,
        cashierName: chosenCashier?.name || 'Siti Aminah',
        outletName: chosenOutlet?.shortName || 'Gerai Pusat',
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal membuka shift kasir.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReconcileSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    if (difference !== 0 && !notes.trim()) {
      setError(
        isId
          ? 'Mohon isi catatan penjelasan selisih kas sebelum menyimpan rekonsiliasi.'
          : 'Audit notes are required when cash variance exists.',
      );
      return;
    }
    if (mode === 'handover' && !nextCashierId) {
      setError(
        isId
          ? 'Pilih kasir pengganti untuk oper shift laci kasir.'
          : 'Please choose the incoming cashier for handover.',
      );
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const nextCashier = staffList.find((s) => s.id === nextCashierId);
      await onReconcileOrClose({
        mode,
        countedAmount,
        systemBalance,
        notes,
        nextCashierId: nextCashier?.id,
        nextCashierName: nextCashier?.name,
        nextOpeningBalance: countedAmount,
        nextShiftLabel,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan rekonsiliasi shift kasir.');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedOutletObj =
    outlets.find((o) => o.id === openForm.outletId) || outlets[0];

  return (
    <InventoryModalShell
      titleId="cashier-shift-modal-title"
      title={
        mode === 'open'
          ? isId
            ? 'Buka Shift Kasir (POS)'
            : 'Open Cashier Shift (POS)'
          : mode === 'handover'
            ? isId
              ? 'Rekonsiliasi & Oper Shift Kasir'
              : 'Reconcile & Handover Cashier Shift'
            : isId
              ? 'Rekonsiliasi & Tutup Shift Kasir'
              : 'Reconcile & Close Cashier Shift'
      }
      subtitle={
        mode === 'open'
          ? isId
            ? 'Tetapkan kasir bertugas, gerai, nomor laci, dan modal awal uang tunai.'
            : 'Assign active cashier, outlet, drawer station, and opening cash float.'
          : isId
            ? 'Hanya transaksi tunai yang memengaruhi kas laci. Saldo sistem tidak diubah otomatis jika ada selisih.'
            : 'Only physical cash alters drawer balance. System totals remain unchanged on variance.'
      }
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      {mode === 'open' ? (
        <form onSubmit={handleOpenShiftSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Pilih Kasir Bertugas' : 'Select Cashier'}
              </label>
              <select
                value={openForm.cashierId}
                onChange={(e) =>
                  setOpenForm((p) => ({ ...p, cashierId: e.target.value }))
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {cashierCandidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.position})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Gerai / Outlet' : 'Outlet'}
              </label>
              <select
                value={openForm.outletId}
                onChange={(e) =>
                  setOpenForm((p) => ({ ...p, outletId: e.target.value }))
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Pilih Laci Kas' : 'Cash Drawer'}
              </label>
              <select
                value={openForm.drawerCode}
                onChange={(e) =>
                  setOpenForm((p) => ({ ...p, drawerCode: e.target.value }))
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {(selectedOutletObj?.drawers || ['Laci #01', 'Laci #02']).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Jadwal Shift' : 'Shift Schedule'}
              </label>
              <select
                value={openForm.shiftScheduleLabel}
                onChange={(e) =>
                  setOpenForm((p) => ({
                    ...p,
                    shiftScheduleLabel: e.target.value,
                  }))
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {shiftTemplates.map((t) => (
                  <option key={t.id} value={t.nameId}>
                    {isId ? t.nameId : t.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
              {isId ? 'Saldo Awal Kas Laci (IDR)' : 'Opening Drawer Cash (IDR)'}
            </label>
            <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 dark:border-slate-700 dark:bg-slate-900">
              <span className="text-xs font-bold text-slate-500">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(openForm.openingCashBalance, true)}
                onChange={(e) =>
                  setOpenForm((p) => ({
                    ...p,
                    openingCashBalance: parseRupiahInput(e.target.value),
                  }))
                }
                className="w-full bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none tabular-nums dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
              {isId ? 'Catatan Pembukaan Shift (Opsional)' : 'Opening Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              value={openForm.openingNote}
              onChange={(e) =>
                setOpenForm((p) => ({ ...p, openingNote: e.target.value }))
              }
              placeholder={
                isId
                  ? 'Contoh: Modal receh uang kertas kecil dan koin lengkap.'
                  : 'e.g. Small bills and coins verified at drawer opening.'
              }
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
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
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C24615] px-5 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isId ? 'Buka Shift Kasir' : 'Open Shift'}</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleReconcileSubmit} className="space-y-4">
          {/* Action Mode Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
            {[
              { id: 'reconcile', label: isId ? 'Audit Saja' : 'Reconcile Only' },
              { id: 'handover', label: isId ? 'Oper Shift' : 'Handover' },
              { id: 'close', label: isId ? 'Tutup Shift' : 'Close Shift' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`min-h-[36px] rounded-lg text-xs font-bold transition-colors ${
                  mode === item.id
                    ? 'bg-white text-[#C24615] shadow-2xs dark:bg-slate-800 dark:text-orange-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Ledger Breakdown */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
              <p className="text-[10px] font-bold text-slate-500">
                {isId ? 'Saldo Awal' : 'Opening'}
              </p>
              <p className="mt-1 text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(cashierShift?.openingCashBalance || 0, true)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
              <p className="text-[10px] font-bold text-slate-500">
                {isId ? 'Kas Masuk' : 'Cash In'}
              </p>
              <p className="mt-1 text-xs font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                +{formatRupiah(cashierShift?.cashIncomeTotal || 0, true)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
              <p className="text-[10px] font-bold text-slate-500">
                {isId ? 'Kas Keluar' : 'Cash Out'}
              </p>
              <p className="mt-1 text-xs font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
                -{formatRupiah(cashierShift?.cashExpenseTotal || 0, true)}
              </p>
            </div>
            <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-2.5 dark:border-orange-900/40 dark:bg-orange-950/30">
              <p className="text-[10px] font-bold text-[#C24615] dark:text-orange-300">
                {isId ? 'Saldo Sistem' : 'System Cash'}
              </p>
              <p className="mt-1 text-xs font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(systemBalance, true)}
              </p>
            </div>
          </div>

          {/* Counted Physical Cash + Variance */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reconcile-counted-input"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Kas Fisik Hasil Hitung (IDR)' : 'Physical Cash Counted (IDR)'}
              </label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 dark:border-slate-700 dark:bg-slate-900">
                <span className="text-xs font-bold text-slate-500">Rp</span>
                <input
                  id="reconcile-counted-input"
                  type="text"
                  inputMode="numeric"
                  value={formatThousandDots(countedAmount, true)}
                  onChange={(e) => {
                    setCountedAmount(parseRupiahInput(e.target.value));
                    setError('');
                  }}
                  className="w-full bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none tabular-nums dark:text-white"
                />
              </div>
            </div>

            <div className={`rounded-2xl border p-3 ${statusMeta.cls}`}>
              <p className="flex items-center gap-1.5 text-[11px] font-bold">
                <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{statusMeta.label}</span>
              </p>
              <p className="mt-1 text-lg font-extrabold tabular-nums">
                {statusMeta.diffText}
              </p>
            </div>
          </div>

          {/* Handover Cashier Selection */}
          {mode === 'handover' && (
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/40 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Serah Terima ke Kasir' : 'Handover to Cashier'}
                </label>
                <select
                  value={nextCashierId}
                  onChange={(e) => setNextCashierId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {cashierCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.position})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Shift Berikutnya' : 'Next Shift'}
                </label>
                <select
                  value={nextShiftLabel}
                  onChange={(e) => setNextShiftLabel(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {shiftTemplates.map((t) => (
                    <option key={t.id} value={t.nameId}>
                      {isId ? t.nameId : t.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="reconcile-notes-input"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Catatan Rekonsiliasi & Z-Report' : 'Reconciliation & Z-Report Notes'}{' '}
              {difference !== 0 && <span className="text-rose-600">*</span>}
            </label>
            <textarea
              id="reconcile-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setError('');
              }}
              placeholder={
                isId
                  ? 'Contoh: Z-Report laci #01 dicetak, uang tunai fisik sesuai untuk serah terima shift.'
                  : 'e.g. Z-Report printed for drawer #01, physical cash verified for shift handover.'
              }
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {error}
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
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C24615] px-5 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : mode === 'handover' ? (
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {mode === 'handover'
                  ? isId
                    ? 'Simpan & Oper Shift'
                    : 'Save & Handover'
                  : mode === 'close'
                    ? isId
                      ? 'Simpan & Tutup Shift'
                      : 'Save & Close Shift'
                    : isId
                      ? 'Simpan Rekonsiliasi'
                      : 'Save Reconciliation'}
              </span>
            </button>
          </div>
        </form>
      )}
    </InventoryModalShell>
  );
}
