import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  History,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { formatWibDateTime } from '../../utils/dateFormatter';
import { toRupiahInt } from '../../utils/paymentCalculator';

export default function PaymentMutationHistory({
  transactions,
  onSelectTransaction,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [filterType, setFilterType] = useState('all');
  const [showAll, setShowAll] = useState(false);

  const visiblePool = (transactions || []).filter((tx) => {
    if (!showAll && tx.showInRecentFeed === false) return false;
    if (filterType === 'inflow') return tx.direction === 'inflow';
    if (filterType === 'settlement') return tx.direction === 'settlement';
    if (filterType === 'outflow') return tx.direction === 'outflow';
    return true;
  });

  const rows = showAll ? visiblePool : visiblePool.slice(0, 6);

  const filterChips = [
    { id: 'all', label: isId ? 'Semua' : 'All' },
    { id: 'inflow', label: isId ? 'Pemasukan QRIS' : 'QRIS Inflow' },
    { id: 'settlement', label: 'Settlement' },
    { id: 'outflow', label: isId ? 'Pengeluaran' : 'Outflow' },
  ];

  return (
    <section
      aria-label={copy.mutationsTitle}
      className="rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            <History className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
              {copy.mutationsTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {copy.mutationsSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterType(chip.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  filterType === chip.id
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAll((p) => !p)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold text-[#C24615] hover:bg-orange-50 dark:text-orange-300 dark:hover:bg-orange-950/40"
          >
            <span>{showAll ? copy.showLessMutations : copy.viewAllMutations}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          {isId
            ? 'Belum ada catatan mutasi atau settlement pada kategori ini.'
            : 'No mutations or settlement entries recorded in this category.'}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {rows.map((tx) => {
            const isOutflow = tx.direction === 'outflow';
            const isSettlement = tx.direction === 'settlement';
            const isPending = tx.status === 'pending';
            const isFailed = tx.status === 'failed' || tx.status === 'cancelled';

            const iconWrap = isFailed || isOutflow
              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300'
              : isSettlement
                ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                : isPending
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';

            const amountColor = isFailed || isOutflow
              ? 'text-rose-700 dark:text-rose-400'
              : isSettlement
                ? 'text-sky-700 dark:text-sky-400'
                : isPending
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400';

            const statusBadgeCls = isFailed || isOutflow
              ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              : isSettlement
                ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                : isPending
                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';

            const sign = isOutflow ? '-' : '+';
            const feeTotal = toRupiahInt(tx.mdrAmount) + toRupiahInt(tx.otherFee);

            return (
              <li key={tx.id}>
                <button
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C24615] sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/40"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      aria-hidden="true"
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconWrap}`}
                    >
                      {isOutflow ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : isSettlement ? (
                        <ArrowLeftRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                        {isId ? tx.titleId : tx.titleEn}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="tabular-nums">
                          {formatWibDateTime(tx.paidAt, lang)}
                        </span>
                        <span>•</span>
                        <span>{isId ? tx.channelLabelId : tx.channelLabelEn}</span>
                        <span>•</span>
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeCls}`}>
                          {isId ? tx.statusLabelId : tx.statusLabelEn}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 pl-12 sm:pl-4 sm:text-right">
                    <p className={`text-sm font-extrabold tabular-nums ${amountColor}`}>
                      {sign}
                      {formatRupiah(tx.grossAmount, true)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      {feeTotal > 0
                        ? `MDR ${tx.rateLabel || ''}: ${formatRupiah(feeTotal, true)}`
                        : tx.bankReference
                          ? `Ref: ${tx.bankReference}`
                          : tx.rateLabel || 'Rp0'}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
