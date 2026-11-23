import React from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Hourglass,
  PackageCheck,
  PackageOpen,
} from 'lucide-react';
import {
  calculateRecommendedRestock,
  resolveStockStatus,
} from '../../utils/inventoryCalculations';

export default function RestockPanel({
  inventoryItems,
  purchaseOrders,
  pendingPoByItem,
  onCreatePoForItem,
  onOpenReceivePo,
  onOpenPoList,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const lowItems = inventoryItems.filter((item) => {
    if (item.isActive === false) return false;
    const status = resolveStockStatus(item.quantity, item.minStock);
    return status === 'low' || status === 'empty';
  });

  const awaitingPoItems = lowItems.filter(
    (item) => !(pendingPoByItem[item.id] > 0),
  );
  const inTransitLowItems = lowItems.filter(
    (item) => (pendingPoByItem[item.id] || 0) > 0,
  );
  const activeOrders = purchaseOrders.filter((po) =>
    [
      'draft',
      'pending_approval',
      'ordered',
      'processing',
      'shipped',
      'partial_received',
    ].includes(po.status),
  );

  return (
    <section
      aria-labelledby="restock-panel-heading"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 rounded-full ${
              lowItems.length > 0 ? 'bg-[var(--app-danger-text)]' : 'bg-[var(--app-success-text)]'
            }`}
          />
          <h2
            id="restock-panel-heading"
            className="text-sm font-extrabold text-[var(--app-text-primary)]"
          >
            {copy.restockTitle}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
              awaitingPoItems.length > 0
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
            }`}
          >
            {awaitingPoItems.length} {copy.waitingPoSuffix}
          </span>
          <button
            type="button"
            onClick={onOpenPoList}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <ClipboardList className="h-3 w-3" aria-hidden="true" />
            <span>
              {copy.poListBtn} ({activeOrders.length})
            </span>
          </button>
        </div>
      </div>

      {lowItems.length === 0 ? (
        <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-4 text-center">
          <CheckCircle2
            className="mx-auto mb-1.5 h-6 w-6 text-[var(--app-success-text)]"
            aria-hidden="true"
          />
          <p className="text-xs font-bold text-[var(--app-success-text)]">
            {isId
              ? 'Semua bahan baku & kemasan berada di batas aman.'
              : 'All raw materials and packaging are above minimum thresholds.'}
          </p>
          <button
            type="button"
            onClick={onOpenPoList}
            className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-success-text)] hover:bg-[var(--app-surface-secondary)]"
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Kelola Purchase Order' : 'Manage Purchase Orders'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {awaitingPoItems.length > 0 && (
            <ul className="space-y-2.5">
              {awaitingPoItems.map((item, idx) => {
                const pendingQty = pendingPoByItem[item.id] || 0;
                const recommendedQty = calculateRecommendedRestock(item, pendingQty);
                const isPackaging = item.type === 'packaging';
                const isEmpty = item.quantity <= 0;
                const isUrgentPrimary = idx === 0;

                return (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums">
                          <span
                            className={`font-bold ${
                              isEmpty || isPackaging
                                ? 'text-[var(--app-danger-text)]'
                                : 'text-[var(--app-primary-accent)]'
                            }`}
                          >
                            {isId ? 'Tersisa' : 'Left'} {item.quantity} {item.unit}
                          </span>{' '}
                          <span className="text-[var(--app-text-secondary)]">
                            ({isId ? 'Batas aman' : 'Min'}: {item.minStock} {item.unit})
                          </span>
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                          isPackaging
                            ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                            : isEmpty
                              ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                              : 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                        }`}
                      >
                        {isPackaging ? (
                          <PackageOpen className="h-3.5 w-3.5" />
                        ) : idx % 2 === 0 ? (
                          <Hourglass className="h-3.5 w-3.5" />
                        ) : (
                          <Bell className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-medium text-[var(--app-text-secondary)]">
                        Vendor:{' '}
                        <span className="font-semibold text-[var(--app-text-primary)]">
                          {item.supplierName}
                        </span>
                      </span>

                      <button
                        type="button"
                        onClick={() => onCreatePoForItem(item, recommendedQty)}
                        className={`inline-flex min-h-[32px] shrink-0 items-center justify-center rounded-lg px-3 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                          isUrgentPrimary
                            ? 'bg-[var(--app-primary)] text-white shadow-2xs hover:bg-[var(--app-primary-hover)]'
                            : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-elevated)]'
                        }`}
                      >
                        {isPackaging ? copy.reorderBtn : copy.createPoBtn}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {inTransitLowItems.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--app-divider)] pt-2.5">
              {inTransitLowItems.map((item) => {
                const pendingQty = pendingPoByItem[item.id] || 0;
                const matchingOpenPo = purchaseOrders.find(
                  (po) =>
                    [
                      'ordered',
                      'processing',
                      'shipped',
                      'partial_received',
                      'pending_approval',
                    ].includes(po.status) &&
                    po.items?.some((line) => line.inventoryItemId === item.id),
                );
                if (!matchingOpenPo) return null;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[var(--app-text-primary)]">
                        {item.name}
                      </p>
                      <p className="text-[var(--app-text-secondary)] tabular-nums">
                        {isId ? 'Sisa' : 'Left'} {item.quantity} {item.unit} •{' '}
                        {matchingOpenPo.poNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenReceivePo(matchingOpenPo)}
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-[var(--app-info-border)] bg-[var(--app-card-bg)] px-2.5 py-1 font-bold text-[var(--app-info-text)] transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {copy.receiveGoodsBtn} ({pendingQty} {item.unit})
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
