import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Award,
  TrendingDown,
} from 'lucide-react';
import { ProductThumbnail } from './CulinaryIcons';
import { formatRupiah } from '../../services/dashboardService';
import { getProducts } from '../../services/productService';
import { getInventoryItems } from '../../services/inventoryService';

export default function TopSellingMenu({
  lang,
  menus,
  transactions = [],
  analyticsKpi = null,
  onOpenRecipeModal,
  onNavigateInventory,
  onNavigateHistory,
}) {
  const isId = lang === 'ID';

  const insights = useMemo(() => {
    const catalog = getProducts().filter((p) => p.isActive !== false);
    const inventory = getInventoryItems().filter((i) => i.isActive !== false);

    // 1. Best-selling menu
    const sortedByHigh = [...(catalog.length > 0 ? catalog : menus)].sort(
      (a, b) =>
        (Number(b.monthlySold ?? b.soldCount) || 0) -
        (Number(a.monthlySold ?? a.soldCount) || 0),
    );
    const topMenu = sortedByHigh[0] || menus[0] || null;

    // 2. Lowest-selling active menu
    const sortedByLow = [...(catalog.length > 0 ? catalog : menus)].sort(
      (a, b) =>
        (Number(a.monthlySold ?? a.soldCount) || 0) -
        (Number(b.monthlySold ?? b.soldCount) || 0),
    );
    const lowestMenu = sortedByLow[0] || menus[menus.length - 1] || null;

    // 3. Low stock ingredients / products
    const lowStockItems = inventory.filter(
      (item) => Number(item.quantity) <= Number(item.minStock),
    );
    const criticalItem = lowStockItems[0] || null;

    // 4. Transaction activity summary (prefer full PostgreSQL KPI totals when available)
    const pendingCount = analyticsKpi
      ? Number(analyticsKpi.pendingTrxCount) || 0
      : transactions.filter(
          (t) => t.type !== 'expense' && t.status === 'pending',
        ).length;
    const completedCount = analyticsKpi
      ? Math.max(0, (Number(analyticsKpi.incomeTrxCount) || 0) - pendingCount)
      : transactions.filter(
          (t) => t.type !== 'expense' && t.status === 'completed',
        ).length;
    const expenseCount = analyticsKpi
      ? Number(analyticsKpi.expenseTrxCount) || 0
      : transactions.filter((t) => t.type === 'expense').length;

    return {
      topMenu,
      lowestMenu,
      lowStockCount: lowStockItems.length,
      criticalItem,
      completedCount,
      pendingCount,
      expenseCount,
      totalActiveMenus: catalog.length || menus.length,
    };
  }, [menus, transactions, analyticsKpi]);

  const topSoldQty =
    insights.topMenu?.monthlySold ?? insights.topMenu?.soldCount ?? 0;
  const topPrice =
    insights.topMenu?.sellingPrice ?? insights.topMenu?.price ?? 0;

  const lowSoldQty =
    insights.lowestMenu?.monthlySold ?? insights.lowestMenu?.soldCount ?? 0;
  const lowPrice =
    insights.lowestMenu?.sellingPrice ?? insights.lowestMenu?.price ?? 0;

  return (
    <section
      aria-labelledby="business-insights-heading"
      className="space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="business-insights-heading"
          className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg"
        >
          {isId ? 'Sorotan Gerai' : 'Store Insights'}
        </h2>

        {onNavigateInventory && (
          <button
            type="button"
            onClick={onNavigateInventory}
            className="btn-press inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <span>{isId ? 'Kelola Menu & Stok' : 'Manage Menu & Stock'}</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Menu Terlaris */}
        <button
          type="button"
          onClick={() => onOpenRecipeModal(menus[0] || null)}
          className="surface-card-interactive flex flex-col justify-between rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Menu Terlaris' : 'Top Menu'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="my-3 flex items-center gap-3 min-w-0">
            <ProductThumbnail
              name={insights.topMenu?.name}
              product={insights.topMenu}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
                {insights.topMenu?.name || '-'}
              </p>
              <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
                {formatRupiah(topPrice)}
              </p>
            </div>
          </div>

          <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
            <span className="font-bold text-[var(--app-primary-accent)] tabular-nums">
              {topSoldQty.toLocaleString('id-ID')} {isId ? 'terjual' : 'sold'}
            </span>
          </div>
        </button>

        {/* 2. Penjualan Terendah */}
        <button
          type="button"
          onClick={() =>
            onNavigateInventory
              ? onNavigateInventory()
              : onOpenRecipeModal(menus[menus.length - 1] || null)
          }
          className="surface-card-interactive flex flex-col justify-between rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Penjualan Terendah' : 'Lowest Sales'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]">
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="my-3 flex items-center gap-3 min-w-0">
            <ProductThumbnail
              name={insights.lowestMenu?.name}
              product={insights.lowestMenu}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
                {insights.lowestMenu?.name || '-'}
              </p>
              <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
                {formatRupiah(lowPrice)}
              </p>
            </div>
          </div>

          <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
            <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
              {lowSoldQty.toLocaleString('id-ID')} {isId ? 'terjual' : 'sold'}
            </span>
          </div>
        </button>

        {/* 3. Stok Menipis */}
        <button
          type="button"
          onClick={onNavigateInventory}
          className="surface-card-interactive flex flex-col justify-between rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Stok Menipis' : 'Low Stock'}
            </span>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                insights.lowStockCount > 0
                  ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                  : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="my-3">
            <p className="text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {insights.lowStockCount}{' '}
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'item' : 'items'}
              </span>
            </p>
            <p className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)]">
              {insights.criticalItem
                ? `${insights.criticalItem.name} (${insights.criticalItem.quantity} ${insights.criticalItem.unit})`
                : isId
                  ? 'Semua bahan aman'
                  : 'All stock safe'}
            </p>
          </div>

          <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
            <span
              className={`font-bold ${
                insights.lowStockCount > 0
                  ? 'text-[var(--app-warning-text)]'
                  : 'text-[var(--app-success-text)]'
              }`}
            >
              {insights.lowStockCount > 0
                ? isId
                  ? 'Perlu restock'
                  : 'Restock needed'
                : isId
                  ? 'Stok aman'
                  : 'Stock healthy'}
            </span>
          </div>
        </button>

        {/* 4. Aktivitas Kasir */}
        <button
          type="button"
          onClick={onNavigateHistory}
          className="surface-card-interactive flex flex-col justify-between rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Aktivitas Kasir' : 'Register Activity'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--app-info-bg)] text-[var(--app-info-text)]">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="my-3">
            <p className="text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {insights.completedCount}{' '}
              <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'pesanan' : 'orders'}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[var(--app-text-secondary)] tabular-nums">
              {insights.pendingCount} pending • {insights.expenseCount}{' '}
              {isId ? 'pengeluaran' : 'expenses'}
            </p>
          </div>

          <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
            <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
              {insights.totalActiveMenus} {isId ? 'menu aktif' : 'active menus'}
            </span>
          </div>
        </button>
      </div>
    </section>
  );
}
