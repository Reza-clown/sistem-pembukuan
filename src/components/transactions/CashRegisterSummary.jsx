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
        cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
      }
    : summary.shiftStatus === 'variance'
      ? {
          label: copy.shiftVarianceBadge,
          cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
        }
      : {
          label: copy.shiftBalancedBadge,
          cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
        };

  const handleSaveOpeningCash = (event) => {
    event.preventDefault();
    onUpdateOpeningCash(openingInput);
    setEditingOpening(false);
  };

  return (
    <section
      aria-labelledby="cash-register-heading"
      className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2
            id="cash-register-heading"
            className="truncate text-sm font-extrabold text-slate-900 dark:text-white"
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
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {copy.verifiedCashLabel}
        </p>

        {summary.isShiftOpened ? (
          <>
            <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white sm:text-[28px]">
              {formatRupiah(summary.physicalCashBalance, true)}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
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
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#C24615] dark:text-slate-400 dark:hover:text-orange-300"
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                <span>{lang === 'ID' ? 'Ubah' : 'Edit'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="mt-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-800/60 dark:bg-amber-950/40">
            <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.openingCashUnset}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setOpeningInput(500000);
                setEditingOpening(true);
              }}
              className="mt-2 min-h-[34px] rounded-xl bg-[#C24615] px-3 py-1 text-xs font-bold text-white hover:bg-[#D9531E]"
            >
              {copy.setOpeningCashBtn}
            </button>
          </div>
        )}

        {editingOpening && (
          <form
            onSubmit={handleSaveOpeningCash}
            className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/70"
          >
            <label
              htmlFor="opening-cash-input"
              className="mb-1.5 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
            >
              {lang === 'ID'
                ? 'Nominal Saldo Awal Kas Laci (IDR)'
                : 'Opening Drawer Cash Float (IDR)'}
            </label>
            <div className="flex items-center gap-2">
              <div className="flex h-9 flex-1 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-800">
                <span className="text-xs font-bold text-slate-500">Rp</span>
                <input
                  id="opening-cash-input"
                  type="text"
                  inputMode="numeric"
                  value={formatThousandDots(openingInput, true)}
                  onChange={(e) =>
                    setOpeningInput(parseRupiahInput(e.target.value))
                  }
                  className="w-full min-w-0 bg-transparent text-xs font-bold text-slate-900 focus:outline-none tabular-nums dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="h-9 rounded-xl bg-[#C24615] px-3 text-xs font-bold text-white hover:bg-[#D9531E]"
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
                className="text-[11px] font-semibold text-amber-700 hover:underline dark:text-amber-300"
              >
                {lang === 'ID' ? 'Tandai Shift Belum Dibuka' : 'Mark Shift Unopened'}
              </button>
              <button
                type="button"
                onClick={() => setEditingOpening(false)}
                className="text-[11px] font-semibold text-slate-500 hover:underline dark:text-slate-400"
              >
                {lang === 'ID' ? 'Tutup' : 'Close'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Physical Cash Inflow & Outflow Split */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
            <ArrowDown className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{copy.incomeLabel}</span>
          </p>
          <p className="mt-1.5 text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatSignedRupiah(summary.cashIncomeTotal, 'income', true)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.cashIncomeCount}{' '}
            {lang === 'ID' ? 'transaksi tunai' : 'cash entries'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
            <ArrowUp className="h-3 w-3 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>{copy.expenseLabel}</span>
          </p>
          <p className="mt-1.5 text-sm font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
            {formatSignedRupiah(summary.cashExpenseTotal, 'expense', true)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.cashExpenseCount}{' '}
            {lang === 'ID' ? 'transaksi tunai' : 'cash entries'}
          </p>
        </div>
      </div>

      {/* Separate Non-Cash (QRIS & Bank Transfer) Balance */}
      <div className="mt-3 rounded-2xl border border-sky-100 bg-sky-50/60 p-3 dark:border-sky-900/50 dark:bg-sky-950/25">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-sky-900 dark:text-sky-200">
            <Landmark className="h-3.5 w-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
            <span>{copy.nonCashSummaryLabel}</span>
          </span>
          <span className="text-xs font-extrabold text-sky-800 tabular-nums dark:text-sky-300">
            +{formatRupiah(summary.nonCashIncomeTotal, true)}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
          {lang === 'ID'
            ? `${summary.nonCashIncomeCount} masuk & ${summary.nonCashExpenseCount} keluar terpisah dari kas fisik.`
            : `${summary.nonCashIncomeCount} in & ${summary.nonCashExpenseCount} out separated from physical drawer.`}
        </p>
      </div>

      {/* Latest Opname Audit Tag */}
      {summary.latestOpname && (
        <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {lang === 'ID' ? 'Audit Opname Terakhir:' : 'Last Opname Audit:'}
            </span>
            <span
              className={`font-bold tabular-nums ${
                summary.latestOpname.difference === 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : summary.latestOpname.difference > 0
                    ? 'text-sky-700 dark:text-sky-300'
                    : 'text-rose-700 dark:text-rose-300'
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
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {copy.closeShiftPrefix} {summary.shiftCloseTime}
        </span>

        <button
          type="button"
          onClick={onOpenOpname}
          disabled={!summary.isShiftOpened}
          className="text-xs font-bold text-[#C24615] transition-colors hover:text-[#D9531E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] disabled:cursor-not-allowed disabled:opacity-50 dark:text-orange-300 dark:hover:text-orange-200"
        >
          {copy.cashOpnameBtn}
        </button>
      </div>
    </section>
  );
}
