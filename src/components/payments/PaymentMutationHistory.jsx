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
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-xs transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-divider)] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
          >
            <History className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[var(--app-text-primary)] sm:text-base">
              {copy.mutationsTitle}
            </h2>
            <p className="text-xs text-[var(--app-text-muted)]">
              {copy.mutationsSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1">
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterType(chip.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  filterType === chip.id
                    ? 'bg-[var(--app-card-bg)] text-[var(--app-text-primary)] shadow-2xs'
                    : 'text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAll((p) => !p)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-light)]"
          >
            <span>{showAll ? copy.showLessMutations : copy.viewAllMutations}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-[var(--app-text-muted)]">
          {isId
            ? 'Belum ada catatan mutasi atau settlement pada kategori ini.'
            : 'No mutations or settlement entries recorded in this category.'}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--app-divider)]">
          {rows.map((tx) => {
            const isOutflow = tx.direction === 'outflow';
            const isSettlement = tx.direction === 'settlement';
            const isPending = tx.status === 'pending';
            const isFailed = tx.status === 'failed' || tx.status === 'cancelled';

            const iconWrap = isFailed || isOutflow
              ? 'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
              : isSettlement
                ? 'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]'
                : isPending
                  ? 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                  : 'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]';

            const amountColor = isFailed || isOutflow
              ? 'text-[var(--app-danger-text)]'
              : isSettlement
                ? 'text-[var(--app-info-text)]'
                : isPending
                  ? 'text-[var(--app-warning-text)]'
                  : 'text-[var(--app-success-text)]';

            const statusBadgeCls = isFailed || isOutflow
              ? 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
              : isSettlement
                ? 'border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]'
                : isPending
                  ? 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                  : 'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]';

            const sign = isOutflow ? '-' : '+';
            const feeTotal = toRupiahInt(tx.mdrAmount) + toRupiahInt(tx.otherFee);

            return (
              <li key={tx.id}>
                <button
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--app-primary-accent)] sm:flex-row sm:items-center sm:justify-between"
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
                      <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                        {isId ? tx.titleId : tx.titleEn}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--app-text-muted)]">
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
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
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
