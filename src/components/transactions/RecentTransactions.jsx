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
      className="rounded-3xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-5 shadow-2xs transition-colors"
    >
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h2
            id="pos-recent-transactions-heading"
            className="text-sm font-extrabold text-[var(--tx-text-primary)]"
          >
            {copy.recentTitle}
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--tx-text-secondary)]">
            {copy.recentSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-0.5 text-xs font-bold text-[var(--tx-primary-accent)] transition-colors hover:text-[var(--tx-primary-hover)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] dark:hover:text-[var(--app-text-primary)]"
        >
          <span>{copy.seeAllLink}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Empty State */}
      {topThree.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] px-4 py-7 text-center">
          <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-muted)] shadow-2xs">
            <Receipt className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold text-[var(--tx-text-primary)]">
            {copy.emptyRecentTitle}
          </p>
          <p className="mt-1 text-[11px] text-[var(--tx-text-secondary)]">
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
                  className="flex w-full items-start justify-between gap-3 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3 text-left transition-colors hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] dark:hover:border-[var(--app-primary-border)] dark:hover:bg-[var(--tx-surface-elevated)]"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div
                      aria-hidden="true"
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        isExpense
                          ? 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
                          : 'border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] text-[var(--tx-success-text)]'
                      }`}
                    >
                      <ItemIcon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--tx-text-primary)]">
                        {trx.description}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--tx-text-secondary)] tabular-nums">
                        {timeLabel} • {trx.paymentLabel}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`text-xs font-extrabold tabular-nums ${
                        isExpense
                          ? 'text-[var(--tx-danger-text)]'
                          : 'text-[var(--tx-success-text)]'
                      }`}
                    >
                      {formatSignedRupiah(trx.amount, trx.type, true)}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                        isExpense
                          ? 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
                          : 'border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] text-[var(--tx-success-text)]'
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
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--tx-divider)] pt-3 text-xs">
        <span className="text-[var(--tx-text-secondary)]">
          {copy.sessionTotalLabel}
        </span>
        <span className="font-extrabold text-[var(--tx-text-primary)] tabular-nums">
          {totalSessionCount} {copy.transactionsUnit}
        </span>
      </div>
    </section>
  );
}
