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
            'border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] text-[var(--tx-success-text)]',
          Icon: CheckCircle2,
          diffText: 'Rp 0',
        }
      : difference > 0
        ? {
            label: lang === 'ID' ? 'Selisih Lebih' : 'Cash Surplus',
            badgeClass:
              'border-[var(--tx-info-border)] bg-[var(--tx-info-bg)] text-[var(--tx-info-text)]',
            Icon: AlertTriangle,
            diffText: `+${formatRupiah(difference, true)}`,
          }
        : {
            label: lang === 'ID' ? 'Selisih Kurang' : 'Cash Deficit',
            badgeClass:
              'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]',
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
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-5 shadow-xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[var(--tx-divider)] pb-3.5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]">
              <Calculator className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="cash-opname-title"
                className="text-base font-extrabold text-[var(--tx-text-primary)]"
              >
                {lang === 'ID'
                  ? 'Hitung Fisik Laci (Kas Opname)'
                  : 'Physical Cash Count (Opname)'}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--tx-text-secondary)]">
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
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* System vs Counted Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3.5">
              <p className="text-[11px] font-semibold text-[var(--tx-text-secondary)]">
                {lang === 'ID' ? 'Saldo Sistem Laci' : 'System Drawer Balance'}
              </p>
              <p className="mt-1 text-lg font-extrabold text-[var(--tx-text-primary)] tabular-nums">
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
              className="mb-1.5 block text-xs font-bold text-[var(--tx-text-primary)]"
            >
              {lang === 'ID'
                ? 'Hasil Hitung Uang Fisik di Laci (IDR)'
                : 'Physical Cash Counted in Drawer (IDR)'}
            </label>
            <div className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3.5 transition-colors focus-within:border-[var(--tx-primary-accent)] focus-within:ring-2 focus-within:ring-[var(--app-primary)]/15 dark:focus-within:ring-[var(--app-primary-accent)]/15">
              <span className="text-sm font-bold text-[var(--tx-text-secondary)]">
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
                className="w-full min-w-0 bg-transparent text-base font-extrabold text-[var(--tx-text-primary)] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="opname-notes-input"
              className="mb-1.5 block text-xs font-bold text-[var(--tx-text-primary)]"
            >
              {lang === 'ID'
                ? 'Catatan Selisih / Pemeriksaan'
                : 'Variance / Audit Notes'}{' '}
              {difference !== 0 && (
                <span className="text-[var(--tx-danger-text)]">*</span>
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
              className="w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] p-3 text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] transition-colors focus:border-[var(--tx-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary)]/15 dark:focus:ring-[var(--app-primary-accent)]/15"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-semibold text-[var(--tx-danger-text)]"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)]"
            >
              {lang === 'ID' ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--tx-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)] disabled:opacity-65"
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
