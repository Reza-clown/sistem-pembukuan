import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Landmark,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { formatRupiah, formatSignedRupiah } from '../../utils/currency';
import { formatThousandDots, parseRupiahInput } from '../../utils/currency';

export default function CashRegisterSummary({
  summary,
  onOpenOpname,
  onUpdateOpeningCash,
  lang,
  copy,
}) {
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
      className="rounded-3xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-5 shadow-2xs transition-colors"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2
            id="cash-register-heading"
            className="truncate text-sm font-extrabold text-[var(--tx-text-primary)]"
          >
            {copy.cashRegisterTitle}
          </h2>
        </div>

        <span
          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${badgeConfig.cls}`}
        >
          {badgeConfig.label}
        </span>
      </div>

      {/* Physical Cash Balance */}
      <div className="mb-4">
        <p className="text-[11px] font-medium text-[var(--tx-text-secondary)]">
          {copy.verifiedCashLabel}
        </p>

        {summary.isShiftOpened ? (
          <>
            <p className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--tx-text-primary)] tabular-nums sm:text-[28px]">
              {formatRupiah(summary.physicalCashBalance, true)}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tx-success-text)]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {copy.openingCashPrefix}{' '}
                  {formatRupiah(summary.openingCashBalance, true)}
                </span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpeningInput(summary.openingCashBalance ?? 500000);
                  setEditingOpening((prev) => !prev);
                }}
                aria-label={copy.setOpeningCashBtn}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--tx-text-secondary)] transition-colors hover:text-[var(--tx-primary-accent)]"
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                <span>{lang === 'ID' ? 'Ubah' : 'Edit'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="mt-2 rounded-2xl border border-[var(--tx-warning-border)] bg-[var(--tx-warning-bg)] p-3">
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
            className="mt-3 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3"
          >
            <label
              htmlFor="opening-cash-input"
              className="mb-1.5 block text-[11px] font-bold text-[var(--tx-text-primary)]"
            >
              {lang === 'ID'
                ? 'Nominal Saldo Awal Kas Laci (IDR)'
                : 'Opening Drawer Cash Float (IDR)'}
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
                {lang === 'ID' ? 'Simpan' : 'Save'}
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
                {lang === 'ID' ? 'Tandai Shift Belum Dibuka' : 'Mark Shift Unopened'}
              </button>
              <button
                type="button"
                onClick={() => setEditingOpening(false)}
                className="text-[11px] font-semibold text-[var(--tx-text-secondary)] hover:underline"
              >
                {lang === 'ID' ? 'Tutup' : 'Close'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Physical Cash Inflow & Outflow Split */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-[var(--tx-text-secondary)]">
            <ArrowDown className="h-3 w-3 text-[var(--tx-success-text)]" aria-hidden="true" />
            <span>{copy.incomeLabel}</span>
          </p>
          <p className="mt-1.5 text-sm font-extrabold text-[var(--tx-success-text)] tabular-nums">
            {formatSignedRupiah(summary.cashIncomeTotal, 'income', true)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--tx-text-secondary)] tabular-nums">
            {summary.cashIncomeCount}{' '}
            {lang === 'ID' ? 'transaksi tunai' : 'cash entries'}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-[var(--tx-text-secondary)]">
            <ArrowUp className="h-3 w-3 text-[var(--tx-danger-text)]" aria-hidden="true" />
            <span>{copy.expenseLabel}</span>
          </p>
          <p className="mt-1.5 text-sm font-extrabold text-[var(--tx-danger-text)] tabular-nums">
            {formatSignedRupiah(summary.cashExpenseTotal, 'expense', true)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--tx-text-secondary)] tabular-nums">
            {summary.cashExpenseCount}{' '}
            {lang === 'ID' ? 'transaksi tunai' : 'cash entries'}
          </p>
        </div>
      </div>

      {/* Separate Non-Cash (QRIS & Bank Transfer) Balance */}
      <div className="mt-3 rounded-2xl border border-[var(--tx-info-border)] bg-[var(--tx-info-bg)] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--tx-info-text)]">
            <Landmark className="h-3.5 w-3.5 text-[var(--tx-info-text)]" aria-hidden="true" />
            <span>{copy.nonCashSummaryLabel}</span>
          </span>
          <span className="text-xs font-extrabold text-[var(--tx-info-text)] tabular-nums">
            +{formatRupiah(summary.nonCashIncomeTotal, true)}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-[var(--tx-text-secondary)]">
          {lang === 'ID'
            ? `${summary.nonCashIncomeCount} masuk & ${summary.nonCashExpenseCount} keluar terpisah dari kas fisik.`
            : `${summary.nonCashIncomeCount} in & ${summary.nonCashExpenseCount} out separated from physical drawer.`}
        </p>
      </div>

      {/* Latest Opname Audit Tag */}
      {summary.latestOpname && (
        <div className="mt-3 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] px-3 py-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--tx-text-secondary)]">
              {lang === 'ID' ? 'Audit Opname Terakhir:' : 'Last Opname Audit:'}
            </span>
            <span
              className={`font-bold tabular-nums ${
                summary.latestOpname.difference === 0
                  ? 'text-[var(--tx-success-text)]'
                  : summary.latestOpname.difference > 0
                    ? 'text-[var(--tx-info-text)]'
                    : 'text-[var(--tx-danger-text)]'
              }`}
            >
              {summary.latestOpname.difference === 0
                ? lang === 'ID'
                  ? 'Sesuai (Rp 0)'
                  : 'Matched (Rp 0)'
                : summary.latestOpname.difference > 0
                  ? `+${formatRupiah(summary.latestOpname.difference, true)}`
                  : `-${formatRupiah(Math.abs(summary.latestOpname.difference), true)}`}
            </span>
          </div>
        </div>
      )}

      {/* Footer: Shift Close Time + Cash Opname Trigger */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--tx-divider)] pt-3.5">
        <span className="text-xs text-[var(--tx-text-secondary)]">
          {copy.closeShiftPrefix} {summary.shiftCloseTime}
        </span>

        <button
          type="button"
          onClick={onOpenOpname}
          disabled={!summary.isShiftOpened}
          className="text-xs font-bold text-[var(--tx-primary-accent)] transition-colors hover:text-[var(--tx-primary-hover)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:text-[var(--app-text-primary)]"
        >
          {copy.cashOpnameBtn}
        </button>
      </div>
    </section>
  );
}
