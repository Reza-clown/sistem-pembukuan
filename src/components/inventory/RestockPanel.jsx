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
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 rounded-full ${
              lowItems.length > 0 ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
          />
          <h2
            id="restock-panel-heading"
            className="text-sm font-extrabold text-slate-900 dark:text-white"
          >
            {copy.restockTitle}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
              awaitingPoItems.length > 0
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
            }`}
          >
            {awaitingPoItems.length} {copy.waitingPoSuffix}
          </span>
          <button
            type="button"
            onClick={onOpenPoList}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ClipboardList className="h-3 w-3" aria-hidden="true" />
            <span>
              {copy.poListBtn} ({activeOrders.length})
            </span>
          </button>
        </div>
      </div>

      {lowItems.length === 0 ? (
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 p-4 text-center dark:border-emerald-800/50 dark:bg-emerald-950/30">
          <CheckCircle2
            className="mx-auto mb-1.5 h-6 w-6 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
            {isId
              ? 'Semua bahan baku & kemasan berada di batas aman.'
              : 'All raw materials and packaging are above minimum thresholds.'}
          </p>
          <button
            type="button"
            onClick={onOpenPoList}
            className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300"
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
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 transition-colors dark:border-slate-800 dark:bg-slate-900/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums">
                          <span
                            className={`font-bold ${
                              isEmpty
                                ? 'text-rose-700 dark:text-rose-400'
                                : isPackaging
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-[#C24615] dark:text-orange-400'
                            }`}
                          >
                            {isId ? 'Tersisa' : 'Left'} {item.quantity} {item.unit}
                          </span>{' '}
                          <span className="text-slate-500 dark:text-slate-400">
                            ({isId ? 'Batas aman' : 'Min'}: {item.minStock} {item.unit})
                          </span>
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isPackaging
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : isEmpty
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                              : 'bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300'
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
                      <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Vendor:{' '}
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {item.supplierName}
                        </span>
                      </span>

                      <button
                        type="button"
                        onClick={() => onCreatePoForItem(item, recommendedQty)}
                        className={`inline-flex min-h-[32px] shrink-0 items-center justify-center rounded-lg px-3 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                          isUrgentPrimary
                            ? 'bg-[#E65F2B] text-white shadow-2xs hover:bg-[#C24615]'
                            : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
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
            <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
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
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/50 px-3 py-2 text-[11px] dark:border-sky-800/50 dark:bg-sky-950/20"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                        {item.name}
                      </p>
                      <p className="text-slate-500 tabular-nums dark:text-slate-400">
                        {isId ? 'Sisa' : 'Left'} {item.quantity} {item.unit} •{' '}
                        {matchingOpenPo.poNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenReceivePo(matchingOpenPo)}
                      className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 font-bold text-sky-800 transition-colors hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300"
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
