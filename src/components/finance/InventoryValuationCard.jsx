import React from 'react';
import {
  AlertTriangle,
  Boxes,
  ChevronRight,
  Package,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

export default function InventoryValuationCard({
  inventoryValuation,
  loading = false,
  onNavigateInventory,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const totalStock = Math.max(0, Number(inventoryValuation?.totalStock || 0));
  const totalCostValue = Math.max(
    0,
    Number(inventoryValuation?.totalCostValue || 0),
  );
  const totalSellingValue = Math.max(
    0,
    Number(inventoryValuation?.totalSellingValue || 0),
  );
  const activeProductsCount = Math.max(
    0,
    Number(inventoryValuation?.activeProductsCount || 0),
  );
  const lowStockCount = Math.max(0, Number(inventoryValuation?.lowStockCount || 0));
  const outOfStockCount = Math.max(
    0,
    Number(inventoryValuation?.outOfStockCount || 0),
  );

  const fmtCount = (n) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(n);

  return (
    <section
      aria-labelledby="inventory-valuation-heading"
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-[var(--app-shadow-card)]"
    >
      <div className="mb-4 flex flex-col gap-2 border-b border-[var(--app-divider)] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] text-[var(--app-primary-accent)]">
            <Boxes className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="inventory-valuation-heading"
                className="text-sm font-extrabold text-[var(--app-text-primary)] sm:text-base"
              >
                {isId
                  ? 'Posisi Stok & Nilai Persediaan'
                  : 'Stock Position & Inventory Value'}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-success-text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Realtime</span>
              </span>
            </div>
            <p className="text-[11px] text-[var(--app-text-secondary)]">
              {isId
                ? 'Akumulasi stok produk aktif dan nilai modal persediaan saat ini.'
                : 'Live accumulation of active product stock and capital value.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(lowStockCount > 0 || outOfStockCount > 0) && (
            <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-warning-text)]">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {[
                  lowStockCount > 0
                    ? `${lowStockCount} ${isId ? 'menipis' : 'low'}`
                    : '',
                  outOfStockCount > 0
                    ? `${outOfStockCount} ${isId ? 'habis' : 'out'}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </span>
            </span>
          )}

          {onNavigateInventory && (
            <button
              type="button"
              onClick={onNavigateInventory}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)]"
            >
              <span>{isId ? 'Kelola Produk & Stok' : 'Manage Stock'}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/45 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Total Stok Tersedia' : 'Available Stock'}
            </span>
            <Package
              className="h-4 w-4 text-[var(--app-primary-accent)]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {fmtCount(totalStock)} {isId ? 'unit' : 'units'}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
            {loading
              ? isId
                ? 'Menyinkronkan...'
                : 'Syncing...'
              : isId
                ? `${fmtCount(activeProductsCount)} produk aktif`
                : `${fmtCount(activeProductsCount)} active products`}
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--app-primary-border)]/70 bg-[var(--app-primary-subtle)]/40 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Nilai Aset Stok (Modal)' : 'Stock Value (Cost)'}
            </span>
            <Wallet
              className="h-4 w-4 text-[var(--app-primary-accent)]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-[var(--app-primary-accent)] tabular-nums">
            {formatRupiah(totalCostValue, true)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
            {isId ? 'Total modal barang di rak' : 'Total cost of goods in stock'}
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/45 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Potensi Pendapatan Stok' : 'Potential Sales Value'}
            </span>
            <TrendingUp
              className="h-4 w-4 text-emerald-600 dark:text-emerald-300"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(totalSellingValue, true)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
            {isId ? 'Jika seluruh stok terjual' : 'If all current stock sells'}
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/45 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Indikator Stok Produk' : 'Stock Health'}
            </span>
            <Boxes
              className="h-4 w-4 text-[var(--app-text-muted)]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1.5 text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
            {lowStockCount === 0 && outOfStockCount === 0
              ? isId
                ? 'Semua Stok Aman'
                : 'All Stock Healthy'
              : isId
                ? `${lowStockCount} Menipis • ${outOfStockCount} Habis`
                : `${lowStockCount} Low • ${outOfStockCount} Out`}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
            {isId
              ? 'Update otomatis saat restock / penjualan'
              : 'Auto-updates on sales & restock'}
          </p>
        </article>
      </div>
    </section>
  );
}
