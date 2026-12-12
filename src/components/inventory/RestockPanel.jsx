import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useOutletSettings } from '../../hooks/useOutletSettings';
import {
  resolveEffectiveMinStock,
  resolveStockStatus,
} from '../../utils/inventoryCalculations';

function formatStockQty(value, isId = true) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    maximumFractionDigits: 4,
  }).format(Number(num.toFixed(4)));
}

export default function RestockPanel({
  products = [],
  inventoryItems = [],
  canRestock = true,
  onRestockItem,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const { settings } = useOutletSettings();
  const lowStockThresholdPct = settings.bookkeeping?.lowStockThresholdPct;

  const urgentRestockList = useMemo(() => {
    const activeProducts = products
      .filter((p) => p.isActive !== false && p.salesType !== 'inactive')
      .map((p) => {
        const qty = Math.max(0, Number(p.stock ?? p.stockQty) || 0);
        const minStock = Math.max(0, Number(p.minStock ?? 10));
        const unit = p.unit || 'pcs';
        return {
          ...p,
          kind: 'menu',
          quantity: qty,
          stock: qty,
          minStock,
          unit,
        };
      });

    const activeMaterials = inventoryItems.filter((item) => item.isActive !== false);

    return [...activeProducts, ...activeMaterials]
      .map((item) => {
        const effMin =
          item.kind === 'menu'
            ? item.minStock
            : resolveEffectiveMinStock(item, lowStockThresholdPct);
        const status = resolveStockStatus(item.quantity, effMin);
        return { item, status, effMin };
      })
      .filter((entry) => entry.status === 'empty' || entry.status === 'low')
      .sort((a, b) => a.item.quantity - b.item.quantity);
  }, [products, inventoryItems, lowStockThresholdPct]);

  if (urgentRestockList.length === 0) {
    return null;
  }

  const firstEntry = urgentRestockList[0];
  const summaryText =
    urgentRestockList.length === 1
      ? `${firstEntry.item.name} (${isId ? 'Sisa' : 'Left'} ${formatStockQty(firstEntry.item.quantity, isId)} ${firstEntry.item.unit} • Min ${formatStockQty(firstEntry.effMin, isId)} ${firstEntry.item.unit})`
      : `${urgentRestockList
          .slice(0, 2)
          .map(
            ({ item }) =>
              `${item.name} (${formatStockQty(item.quantity, isId)} ${item.unit})`,
          )
          .join(', ')}${urgentRestockList.length > 2 ? `, +${urgentRestockList.length - 2}` : ''}`;

  return (
    <div
      role="status"
      aria-label={isId ? 'Peringatan stok menipis' : 'Low stock alert'}
      className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-4 py-2.5 text-xs text-[var(--app-warning-text)]"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="truncate font-medium">
          <strong className="font-extrabold">
            {isId
              ? `${urgentRestockList.length} stok menipis:`
              : `${urgentRestockList.length} low stock:`}
          </strong>{' '}
          <span>{summaryText}</span>
        </p>
      </div>

      {canRestock && onRestockItem && (
        <button
          type="button"
          onClick={() => onRestockItem(firstEntry.item)}
          className="btn-press inline-flex min-h-[30px] shrink-0 items-center rounded-lg bg-[var(--app-primary)] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
        >
          {isId ? 'Restok' : 'Restock'}
        </button>
      )}
    </div>
  );
}
