import React from 'react';
import { ArrowRight, Receipt } from 'lucide-react';
import { formatSignedRupiah } from '../../utils/currency';
import { formatWibTimeOnly } from '../../utils/transactionValidation';

export default function RecentTransactions({
  transactions,
  onViewAll,
  onSelectTransaction,
  copy,
  maxItems = 3,
  className = '',
}) {
  const visibleItems = transactions.slice(0, Math.max(1, Number(maxItems) || 3));

  return (
    <section
      aria-labelledby="pos-recent-transactions-heading"
      className={`surface-card rounded-2xl p-5 transition-colors ${className}`.trim()}
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2
          id="pos-recent-transactions-heading"
          className="text-sm font-bold text-[var(--tx-text-primary)]"
        >
          {copy.recentTitle}
        </h2>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--tx-primary-accent)] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
        >
          <span>{copy.seeAllLink}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Empty State */}
      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] px-4 py-6 text-center">
          <Receipt className="mx-auto mb-2 h-5 w-5 text-[var(--tx-text-muted)]" aria-hidden="true" />
          <p className="text-xs font-bold text-[var(--tx-text-primary)]">
            {copy.emptyRecentTitle}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--tx-divider)]">
          {visibleItems.map((trx) => {
            const isExpense = trx.type === 'expense';
            const timeLabel = formatWibTimeOnly(trx.transactionDate || trx.createdAt).replace(
              /\s*WIB$/i,
              '',
            );

            return (
              <li key={trx.id}>
                <button
                  type="button"
                  onClick={() => onSelectTransaction(trx)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[var(--tx-text-primary)]">
                      {trx.description}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--tx-text-secondary)] tabular-nums">
                      {timeLabel} • {trx.paymentLabel}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 text-xs font-extrabold tabular-nums ${
                      isExpense
                        ? 'text-[var(--tx-danger-text)]'
                        : 'text-[var(--tx-success-text)]'
                    }`}
                  >
                    {formatSignedRupiah(trx.amount, trx.type, true)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
