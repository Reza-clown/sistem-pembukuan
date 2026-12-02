import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { useOutletSettings } from '../../hooks/useOutletSettings';
import { formatRupiah } from '../../utils/currency';
import {
  resolveEffectiveMinStock,
  resolveStockStatus,
} from '../../utils/inventoryCalculations';

export default function RestockPanel({
  products = [],
  inventoryItems = [],
  canRestock = true,
  onRestockItem,
  lang,
  copy,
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
        const costPerUnit = Math.max(0, Number(p.hpp) || 0);
        return {
          ...p,
          kind: 'menu',
          quantity: qty,
          stock: qty,
          minStock,
          unit,
          costPerUnit,
          maxStock: Math.max(minStock * 2, qty),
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
        const suggestedQty = Math.max(
          0,
          Math.ceil((item.maxStock || effMin * 2) - item.quantity),
        );
        return { item, status, effMin, suggestedQty };
      })
      .filter((entry) => entry.status === 'empty' || entry.status === 'low')
      .sort((a, b) => a.item.quantity - b.item.quantity)
      .slice(0, 6);
  }, [products, inventoryItems, lowStockThresholdPct]);

  return (
    <section
      aria-labelledby="restock-panel-heading"
      className="surface-card rounded-2xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3.5">
        <div className="flex items-center gap-2">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]"
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="restock-panel-heading"
              className="text-sm font-extrabold text-[var(--app-text-primary)]"
            >
              {copy?.restockPanelTitle || (isId ? 'Restock Segera' : 'Low Stock Alert')}
            </h2>
            <p className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {isId
                ? `${urgentRestockList.length} item perlu tambahan stok`
                : `${urgentRestockList.length} items need restocking`}
            </p>
          </div>
        </div>
      </div>

      {/* Low Stock Urgent Items */}
      <div className="mt-4 space-y-2.5">
        {urgentRestockList.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3 text-xs font-semibold text-[var(--app-success-text)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isId
                ? 'Seluruh produk jadi, bahan baku, dan kemasan berada pada stok aman.'
                : 'All finished products, materials, and packaging are at safe stock levels.'}
            </span>
          </div>
        ) : (
          urgentRestockList.map(({ item, status, effMin, suggestedQty }) => {
            const isOut = status === 'empty';
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        isOut
                          ? 'bg-[var(--app-danger-text)]'
                          : 'bg-[var(--app-warning-text)]'
                      }`}
                    />
                    <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                      {item.name}
                    </p>
                    <span className="shrink-0 rounded bg-[var(--app-surface)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--app-text-muted)]">
                      {item.kind === 'menu'
                        ? isId
                          ? 'Produk'
                          : 'Menu'
                        : isId
                          ? 'Bahan'
                          : 'Mat'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-[var(--app-text-secondary)] tabular-nums">
                    {isId ? 'Sisa' : 'Left'}:{' '}
                    <strong className="text-[var(--app-danger-text)]">
                      {item.quantity} {item.unit}
                    </strong>{' '}
                    • Min {effMin} {item.unit}
                  </p>
                  <p className="text-[10px] font-medium text-[var(--app-text-muted)] tabular-nums">
                    {isId ? 'Est. tambah:' : 'Est. add:'} {suggestedQty} {item.unit} (
                    {formatRupiah(suggestedQty * item.costPerUnit, true)})
                  </p>
                </div>

                {canRestock && onRestockItem && (
                  <button
                    type="button"
                    onClick={() => onRestockItem(item)}
                    className="btn-press inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[var(--app-primary)] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[var(--app-primary-hover)]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? 'Restok' : 'Restock'}</span>
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
