import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  PackageOpen,
  TrendingDown,
} from 'lucide-react';
import { ProductThumbnail } from './CulinaryIcons';
import { formatRupiah } from '../../services/dashboardService';
import { getProducts } from '../../services/productService';
import { getInventoryItems } from '../../services/inventoryService';

function SorotanSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="surface-card flex h-[156px] animate-pulse flex-col justify-between rounded-2xl p-4"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 rounded bg-[var(--app-surface-secondary)]" />
            <div className="h-7 w-7 rounded-lg bg-[var(--app-surface-secondary)]" />
          </div>
          <div className="my-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[var(--app-surface-secondary)]" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-24 rounded bg-[var(--app-surface-secondary)]" />
              <div className="h-3 w-16 rounded bg-[var(--app-surface-secondary)]" />
            </div>
          </div>
          <div className="h-3 w-20 rounded bg-[var(--app-surface-secondary)]" />
        </div>
      ))}
    </div>
  );
}

export default function TopSellingMenu({
  lang,
  menus,
  transactions = [],
  analyticsKpi = null,
  highlights = null,
  isLoading = false,
  onOpenRecipeModal,
  onNavigateInventory,
  onNavigateHistory,
}) {
  const isId = lang === 'ID';

  const insights = useMemo(() => {
    const catalog = getProducts().filter(
      (p) => p.isActive !== false && p.salesType !== 'inactive',
    );
    const activeMenuCount = catalog.length || menus.length;

    if (highlights) {
      const lowStock = highlights.lowStock || {};
      const activity = highlights.activity || {};
      return {
        topProduct: highlights.topProduct || null,
        lowestProduct: highlights.lowestProduct || null,
        lowStockCount: Number(lowStock.lowStockCount) || 0,
        lowStockItems: Array.isArray(lowStock.lowStockItems)
          ? lowStock.lowStockItems
          : [],
        activeMenuCount:
          Number(lowStock.activeMenuCount) || activeMenuCount,
        incomeTrxCount:
          Number(activity.incomeTrxCount ?? analyticsKpi?.incomeTrxCount) || 0,
        expenseTrxCount:
          Number(activity.expenseTrxCount ?? analyticsKpi?.expenseTrxCount) || 0,
        totalUnitsSold: Number(activity.totalUnitsSold) || 0,
        pendingCount:
          Number(activity.pendingCount ?? analyticsKpi?.pendingTrxCount) || 0,
      };
    }

    // Fallback when RPC highlights payload is not yet available
    const inventory = getInventoryItems().filter((i) => i.isActive !== false);
    const lowInv = inventory
      .filter(
        (item) =>
          Number(item.quantity) <= Number(item.minStock || 0) ||
          Number(item.quantity) <= 0,
      )
      .map((item) => ({
        name: item.name,
        stock: Number(item.quantity) || 0,
        minStock: Number(item.minStock) || 0,
        unit: item.unit || 'unit',
      }));
    const lowProd = catalog
      .filter(
        (prod) =>
          (prod.trackStock || prod.stockQty !== null) &&
          (Number(prod.stockQty ?? 0) <= Number(prod.minStock || 0) ||
            Number(prod.stockQty ?? 0) <= 0),
      )
      .map((prod) => ({
        name: prod.name,
        stock: Number(prod.stockQty) || 0,
        minStock: Number(prod.minStock) || 0,
        unit: 'pcs',
      }));
    const allLowStock = [...lowInv, ...lowProd].sort((a, b) => {
      if ((a.stock <= 0) !== (b.stock <= 0)) return a.stock <= 0 ? -1 : 1;
      return a.stock - a.minStock - (b.stock - b.minStock);
    });

    const incomeTrxCount = analyticsKpi
      ? Number(analyticsKpi.incomeTrxCount) || 0
      : transactions.filter((t) => t.type !== 'expense' && t.status !== 'cancelled').length;
    const expenseTrxCount = analyticsKpi
      ? Number(analyticsKpi.expenseTrxCount) || 0
      : transactions.filter((t) => t.type === 'expense' && t.status !== 'cancelled').length;
    const pendingCount = analyticsKpi
      ? Number(analyticsKpi.pendingTrxCount) || 0
      : transactions.filter(
          (t) => t.type !== 'expense' && t.status === 'pending',
        ).length;

    const totalRevenue = analyticsKpi ? Number(analyticsKpi.totalIncome) || 0 : 0;
    let topProduct = null;
    let lowestProduct = null;

    if (totalRevenue > 0 || incomeTrxCount > 0) {
      const sorted = [...menus]
        .filter((m) => Number(m.soldCount) > 0)
        .sort((a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0));
      if (sorted.length > 0) {
        const t = sorted[0];
        topProduct = {
          id: t.id,
          name: t.name,
          price: Number(t.price) || 0,
          totalQty: Number(t.soldCount) || 0,
          trxCount: Number(t.trxCount) || 0,
        };
        const lowCandidate =
          sorted.length > 1
            ? sorted[sorted.length - 1]
            : menus.find((m) => m.id !== t.id) || t;
        lowestProduct = {
          id: lowCandidate.id,
          name: lowCandidate.name,
          price: Number(lowCandidate.price) || 0,
          totalQty: Number(lowCandidate.soldCount) || 0,
          trxCount: Number(lowCandidate.trxCount) || 0,
        };
      }
    }

    return {
      topProduct,
      lowestProduct,
      lowStockCount: allLowStock.length,
      lowStockItems: allLowStock.slice(0, 3),
      activeMenuCount,
      incomeTrxCount,
      expenseTrxCount,
      totalUnitsSold: 0,
      pendingCount,
    };
  }, [highlights, menus, transactions, analyticsKpi]);

  const hasLowStock = insights.lowStockCount > 0;
  const hasOutOfStock = insights.lowStockItems.some((item) => item.stock <= 0);
  const lowStockNamesText = useMemo(() => {
    if (!hasLowStock) {
      return isId ? 'Semua stok aman' : 'All stock safe';
    }
    const names = insights.lowStockItems
      .slice(0, 3)
      .map((item) => item.name)
      .filter(Boolean);
    if (names.length === 0) {
      return isId ? 'Perlu restok segera' : 'Needs restock soon';
    }
    return isId
      ? `${names.join(', ')} perlu restok`
      : `${names.join(', ')} need restock`;
  }, [hasLowStock, insights.lowStockItems, isId]);

  const findMenuForRecipe = (product) => {
    if (!product) return menus[0] || null;
    return (
      menus.find(
        (m) =>
          (product.id && m.id === product.id) ||
          (product.name &&
            String(m.name || '').toLowerCase() ===
              String(product.name).toLowerCase()),
      ) || menus[0] || null
    );
  };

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
          {isId ? 'Sorotan Toko' : 'Store Insights'}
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

      {isLoading ? (
        <SorotanSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Menu Terlaris */}
          <button
            type="button"
            onClick={() =>
              insights.topProduct
                ? onOpenRecipeModal(findMenuForRecipe(insights.topProduct))
                : onNavigateInventory && onNavigateInventory()
            }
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

            {insights.topProduct ? (
              <>
                <div className="my-3 flex items-center gap-3 min-w-0">
                  <ProductThumbnail
                    name={insights.topProduct.name}
                    product={insights.topProduct}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
                      {insights.topProduct.name}
                    </p>
                    <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
                      {formatRupiah(insights.topProduct.price)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-2.5 text-xs">
                  <span className="font-bold text-[var(--app-primary-accent)] tabular-nums">
                    {insights.topProduct.totalQty.toLocaleString('id-ID')}{' '}
                    {isId ? 'terjual' : 'sold'}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                    {insights.topProduct.trxCount.toLocaleString('id-ID')}{' '}
                    {isId ? 'nota' : 'orders'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="my-3 flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]">
                    <PackageOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <p className="text-xs font-medium leading-snug text-[var(--app-text-secondary)]">
                    {isId
                      ? 'Belum ada penjualan pada periode ini'
                      : 'No sales recorded in this period'}
                  </p>
                </div>

                <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
                  <span className="font-semibold text-[var(--app-text-muted)]">
                    {isId ? 'Menunggu transaksi' : 'Awaiting sales'}
                  </span>
                </div>
              </>
            )}
          </button>

          {/* 2. Penjualan Terendah */}
          <button
            type="button"
            onClick={() =>
              onNavigateInventory
                ? onNavigateInventory()
                : onOpenRecipeModal(findMenuForRecipe(insights.lowestProduct))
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

            {insights.lowestProduct ? (
              <>
                <div className="my-3 flex items-center gap-3 min-w-0">
                  <ProductThumbnail
                    name={insights.lowestProduct.name}
                    product={insights.lowestProduct}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--app-text-primary)]">
                      {insights.lowestProduct.name}
                    </p>
                    <p className="text-xs text-[var(--app-text-secondary)] tabular-nums">
                      {formatRupiah(insights.lowestProduct.price)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--app-divider)] pt-2.5 text-xs">
                  <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
                    {insights.lowestProduct.totalQty.toLocaleString('id-ID')}{' '}
                    {isId ? 'terjual' : 'sold'}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                    {insights.lowestProduct.trxCount.toLocaleString('id-ID')}{' '}
                    {isId ? 'nota' : 'orders'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="my-3 flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]">
                    <PackageOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <p className="text-xs font-medium leading-snug text-[var(--app-text-secondary)]">
                    {isId
                      ? 'Belum ada penjualan pada periode ini'
                      : 'No sales recorded in this period'}
                  </p>
                </div>

                <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
                  <span className="font-semibold text-[var(--app-text-muted)]">
                    {isId ? 'Menunggu transaksi' : 'Awaiting sales'}
                  </span>
                </div>
              </>
            )}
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
                  hasLowStock
                    ? hasOutOfStock
                      ? 'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                      : 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                    : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                }`}
              >
                {hasLowStock ? (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
            </div>

            <div className="my-3">
              <p
                className={`text-lg font-extrabold tabular-nums ${
                  hasLowStock
                    ? hasOutOfStock
                      ? 'text-[var(--app-danger-text)]'
                      : 'text-[var(--app-primary-accent)]'
                    : 'text-[var(--app-text-primary)]'
                }`}
              >
                {insights.lowStockCount.toLocaleString('id-ID')}{' '}
                <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                  {isId ? 'item' : 'items'}
                </span>
              </p>
              <p
                title={lowStockNamesText}
                className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)]"
              >
                {lowStockNamesText}
              </p>
            </div>

            <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
              <span
                className={`font-bold ${
                  hasLowStock
                    ? hasOutOfStock
                      ? 'text-[var(--app-danger-text)]'
                      : 'text-[var(--app-warning-text)]'
                    : 'text-[var(--app-success-text)]'
                }`}
              >
                {hasLowStock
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
                {insights.incomeTrxCount.toLocaleString('id-ID')}{' '}
                <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
                  {isId ? 'pesanan' : 'orders'}
                </span>
              </p>
              <p className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)] tabular-nums">
                {insights.totalUnitsSold.toLocaleString('id-ID')}{' '}
                {isId ? 'unit terjual' : 'units sold'} •{' '}
                {insights.expenseTrxCount.toLocaleString('id-ID')}{' '}
                {isId ? 'pengeluaran' : 'expenses'}
              </p>
            </div>

            <div className="border-t border-[var(--app-divider)] pt-2.5 text-xs">
              <span className="font-bold text-[var(--app-text-primary)] tabular-nums">
                {insights.activeMenuCount.toLocaleString('id-ID')}{' '}
                {isId ? 'menu aktif' : 'active menus'}
              </span>
            </div>
          </button>
        </div>
      )}
    </section>
  );
}
