import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Loader2,
  X,
} from 'lucide-react';
import { formatRupiah, formatThousandDots, parseRupiahInput } from '../../utils/currency';

export default function CashOpnameModal({
  systemBalance,
  onSubmitOpname,
  onClose,
  lang,
}) {
  const [countedAmount, setCountedAmount] = useState(systemBalance || 0);
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const difference = countedAmount - (systemBalance || 0);
  const statusInfo =
    difference === 0
      ? {
          label: lang === 'ID' ? 'Sesuai' : 'Balanced / Matched',
          badgeClass:
            'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
          Icon: CheckCircle2,
          diffText: 'Rp 0',
        }
      : difference > 0
        ? {
            label: lang === 'ID' ? 'Selisih Lebih' : 'Cash Surplus',
            badgeClass:
              'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
            Icon: AlertTriangle,
            diffText: `+${formatRupiah(difference, true)}`,
          }
        : {
            label: lang === 'ID' ? 'Selisih Kurang' : 'Cash Deficit',
            badgeClass:
              'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
            Icon: AlertTriangle,
            diffText: `-${formatRupiah(Math.abs(difference), true)}`,
          };

  const StatusIcon = statusInfo.Icon;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;
    if (difference !== 0 && !notes.trim()) {
      setError(
        lang === 'ID'
          ? 'Mohon isi catatan penjelasan ketika terdapat selisih kas fisik.'
          : 'Please enter audit notes explaining the cash variance.',
      );
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      await onSubmitOpname({
        countedAmount,
        systemBalance,
        notes,
      });
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          (lang === 'ID'
            ? 'Gagal menyimpan hasil kas opname.'
            : 'Failed to save cash opname audit.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cash-opname-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#151B28] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300">
              <Calculator className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="cash-opname-title"
                className="text-base font-extrabold text-slate-900 dark:text-white"
              >
                {lang === 'ID'
                  ? 'Hitung Fisik Laci (Kas Opname)'
                  : 'Physical Cash Count (Opname)'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'ID'
                  ? 'Saldo sistem tidak diubah otomatis jika ada selisih; hasil dicatat sebagai log audit.'
                  : 'System balance stays unchanged on variance; results are saved as an audit log.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ID' ? 'Tutup modal opname' : 'Close opname modal'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* System vs Counted Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'ID' ? 'Saldo Sistem Laci' : 'System Drawer Balance'}
              </p>
              <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRupiah(systemBalance, true)}
              </p>
            </div>

            <div className={`rounded-2xl border p-3.5 ${statusInfo.badgeClass}`}>
              <p className="flex items-center gap-1.5 text-[11px] font-bold">
                <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{statusInfo.label}</span>
              </p>
              <p className="mt-1 text-lg font-extrabold tabular-nums">
                {statusInfo.diffText}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="opname-counted-input"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {lang === 'ID'
                ? 'Hasil Hitung Uang Fisik di Laci (IDR)'
                : 'Physical Cash Counted in Drawer (IDR)'}
            </label>
            <div className="flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 focus-within:border-[#C24615] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:focus-within:border-orange-400 dark:focus-within:bg-slate-900">
              <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                Rp
              </span>
              <input
                id="opname-counted-input"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(countedAmount, true)}
                onChange={(e) => {
                  setCountedAmount(parseRupiahInput(e.target.value));
                  setError('');
                }}
                className="w-full min-w-0 bg-transparent text-base font-extrabold text-slate-900 focus:outline-none tabular-nums dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="opname-notes-input"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {lang === 'ID'
                ? 'Catatan Selisih / Pemeriksaan'
                : 'Variance / Audit Notes'}{' '}
              {difference !== 0 && (
                <span className="text-rose-600 dark:text-rose-400">*</span>
              )}
            </label>
            <textarea
              id="opname-notes-input"
              rows={3}
              maxLength={250}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setError('');
              }}
              placeholder={
                lang === 'ID'
                  ? 'Contoh: Uang koin receh sudah dihitung lengkap sesuai laci kasir.'
                  : 'e.g. Small coins counted and verified against register drawer.'
              }
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-semibold text-rose-700 dark:text-rose-400"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {lang === 'ID' ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-65"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>
                {lang === 'ID'
                  ? 'Simpan Hasil Opname'
                  : 'Save Opname Audit'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
