import React from 'react';
import {
  ChevronRight,
  Landmark,
  Receipt,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import { formatSignedRupiah } from '../../utils/currency';
import { formatWibTimeOnly } from '../../utils/transactionValidation';

export default function RecentTransactions({
  transactions,
  totalSessionCount,
  onViewAll,
  onSelectTransaction,
  lang,
  copy,
}) {
  const topThree = transactions.slice(0, 3);

  const getItemIcon = (trx) => {
    if (trx.type === 'expense') return ShoppingCart;
    if (trx.paymentMethod === 'non_cash') return Landmark;
    return ShoppingBag;
  };

  return (
    <section
      aria-labelledby="pos-recent-transactions-heading"
      className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h2
            id="pos-recent-transactions-heading"
            className="text-sm font-extrabold text-slate-900 dark:text-white"
          >
            {copy.recentTitle}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {copy.recentSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-0.5 text-xs font-bold text-[#C24615] hover:text-[#D9531E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
        >
          <span>{copy.seeAllLink}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Empty State */}
      {topThree.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-7 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-400 shadow-2xs dark:bg-slate-800">
            <Receipt className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {copy.emptyRecentTitle}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {copy.emptyRecentDesc}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {topThree.map((trx) => {
            const isExpense = trx.type === 'expense';
            const ItemIcon = getItemIcon(trx);
            const timeLabel = formatWibTimeOnly(trx.transactionDate || trx.createdAt);
            const badgeText =
              lang === 'ID' ? trx.categoryBadgeId : trx.categoryBadgeEn;

            return (
              <li key={trx.id}>
                <button
                  type="button"
                  onClick={() => onSelectTransaction(trx)}
                  className="flex w-full items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-3 text-left transition-colors hover:border-orange-200 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-orange-500/40 dark:hover:bg-slate-800/80"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div
                      aria-hidden="true"
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        isExpense
                          ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      <ItemIcon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {trx.description}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {timeLabel} • {trx.paymentLabel}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`text-xs font-extrabold tabular-nums ${
                        isExpense
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {formatSignedRupiah(trx.amount, trx.type, true)}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        isExpense
                          ? 'bg-rose-100/80 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                          : 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      }`}
                    >
                      {badgeText}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Session total footer */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
        <span className="text-slate-500 dark:text-slate-400">
          {copy.sessionTotalLabel}
        </span>
        <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
          {totalSessionCount} {copy.transactionsUnit}
        </span>
      </div>
    </section>
  );
}
