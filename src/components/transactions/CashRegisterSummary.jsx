import React, { useState } from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';

function formatCompactAmount(value, lang = 'ID') {
  const abs = Math.abs(Number(value) || 0);
  if (abs >= 1000000) {
    const val = (abs / 1000000).toFixed(2).replace(/\.?0+$/, '');
    const formatted = lang === 'ID' ? val.replace('.', ',') : val;
    return `${formatted} ${lang === 'ID' ? 'jt' : 'M'}`;
  }
  if (abs >= 1000) {
    return `${Math.round(abs / 1000)} ${lang === 'ID' ? 'rb' : 'k'}`;
  }
  return String(abs);
}

export default function CashRegisterSummary({
  summary,
  onOpenOpname,
  onUpdateOpeningCash,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [editingOpening, setEditingOpening] = useState(false);
  const [openingInput, setOpeningInput] = useState(
    summary.openingCashBalance ?? 500000,
  );

  const badgeConfig = !summary.isShiftOpened
    ? {
        label: copy.shiftUnopenedBadge,
        cls: 'bg-[var(--tx-warning-bg)] text-[var(--tx-warning-text)] border-[var(--tx-warning-border)]',
      }
    : summary.shiftStatus === 'variance'
      ? {
          label: copy.shiftVarianceBadge,
          cls: 'bg-[var(--tx-warning-bg)] text-[var(--tx-warning-text)] border-[var(--tx-warning-border)]',
        }
      : {
          label: copy.shiftBalancedBadge,
          cls: 'bg-[var(--tx-success-bg)] text-[var(--tx-success-text)] border-[var(--tx-success-border)]',
        };

  const handleSaveOpeningCash = (event) => {
    event.preventDefault();
    onUpdateOpeningCash(openingInput);
    setEditingOpening(false);
  };

  return (
    <section
      aria-labelledby="cash-register-heading"
      className="surface-card rounded-2xl p-5 transition-colors"
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2
          id="cash-register-heading"
          className="text-sm font-bold text-[var(--tx-text-primary)]"
        >
          {copy.cashRegisterTitle}
        </h2>

        <span
          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeConfig.cls}`}
        >
          {badgeConfig.label}
        </span>
      </div>

      {/* Hero Balance */}
      <div>
        {summary.isShiftOpened ? (
          <>
            <p className="text-2xl font-extrabold tracking-tight text-[var(--tx-text-primary)] tabular-nums sm:text-[28px]">
              {formatRupiah(summary.physicalCashBalance, true)}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--tx-text-secondary)] tabular-nums">
                {copy.openingCashPrefix} ({formatRupiah(summary.openingCashBalance, true)})
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpeningInput(summary.openingCashBalance ?? 500000);
                  setEditingOpening((prev) => !prev);
                }}
                aria-label={copy.setOpeningCashBtn}
                className="text-[11px] font-bold text-[var(--tx-primary-accent)] hover:underline"
              >
                {isId ? 'Ubah' : 'Edit'}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-2 rounded-xl border border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--tx-warning-text)]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.openingCashUnset}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setOpeningInput(500000);
                setEditingOpening(true);
              }}
              className="mt-2 min-h-[34px] rounded-xl bg-[var(--tx-primary)] px-3 py-1 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
            >
              {copy.setOpeningCashBtn}
            </button>
          </div>
        )}

        {editingOpening && (
          <form
            onSubmit={handleSaveOpeningCash}
            className="mt-3 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3"
          >
            <label
              htmlFor="opening-cash-input"
              className="mb-1.5 block text-[11px] font-bold text-[var(--tx-text-primary)]"
            >
              {isId ? 'Saldo Awal Kas (IDR)' : 'Opening Cash (IDR)'}
            </label>
            <div className="flex items-center gap-2">
              <div className="flex h-9 flex-1 items-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 focus-within:border-[var(--tx-primary-accent)]">
                <span className="text-xs font-bold text-[var(--tx-text-secondary)]">Rp</span>
                <input
                  id="opening-cash-input"
                  type="text"
                  inputMode="numeric"
                  value={formatThousandDots(openingInput, true)}
                  onChange={(e) =>
                    setOpeningInput(parseRupiahInput(e.target.value))
                  }
                  className="w-full min-w-0 bg-transparent text-xs font-bold text-[var(--tx-text-primary)] focus:outline-none tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="h-9 rounded-xl bg-[var(--tx-primary)] px-3 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
              >
                {isId ? 'Simpan' : 'Save'}
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateOpeningCash(null);
                  setEditingOpening(false);
                }}
                className="text-[11px] font-semibold text-[var(--tx-warning-text)] hover:underline"
              >
                {isId ? 'Tandai Belum Buka' : 'Mark Unopened'}
              </button>
              <button
                type="button"
                onClick={() => setEditingOpening(false)}
                className="text-[11px] font-semibold text-[var(--tx-text-secondary)] hover:underline"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 3-Column Compact Split: Masuk | Keluar | Transfer */}
      <div className="mt-4 grid grid-cols-3 divide-x divide-[var(--tx-divider)] border-y border-[var(--tx-divider)] py-3">
        <div className="pr-2">
          <p className="text-[11px] font-medium text-[var(--tx-text-secondary)]">
            {copy.incomeLabel}
          </p>
          <p className="mt-0.5 text-sm font-extrabold text-[var(--tx-success-text)] tabular-nums">
            +{formatCompactAmount(summary.cashIncomeTotal, lang)}
          </p>
        </div>

        <div className="px-3">
          <p className="text-[11px] font-medium text-[var(--tx-text-secondary)]">
            {copy.expenseLabel}
          </p>
          <p className="mt-0.5 text-sm font-extrabold text-[var(--tx-danger-text)] tabular-nums">
            -{formatCompactAmount(summary.cashExpenseTotal, lang)}
          </p>
        </div>

        <div className="pl-3">
          <p className="text-[11px] font-medium text-[var(--tx-text-secondary)]">
            {copy.nonCashSummaryLabel}
          </p>
          <p className="mt-0.5 text-sm font-extrabold text-[var(--tx-info-text)] tabular-nums">
            +{formatCompactAmount(summary.nonCashIncomeTotal, lang)}
          </p>
        </div>
      </div>

      {/* Footer Opname Link */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[11px] text-[var(--tx-text-muted)]">
          {summary.latestOpname
            ? isId
              ? summary.latestOpname.difference === 0
                ? 'Opname: Rp 0'
                : `Opname: ${formatRupiah(summary.latestOpname.difference, true)}`
              : `Opname: ${formatRupiah(summary.latestOpname.difference, true)}`
            : `${copy.closeShiftPrefix} ${summary.shiftCloseTime}`}
        </span>

        <button
          type="button"
          onClick={onOpenOpname}
          disabled={!summary.isShiftOpened}
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>{copy.cashOpnameBtn}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
