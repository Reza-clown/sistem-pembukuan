import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  PieChart,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';

function formatCompactAsset(value, lang = 'ID') {
  const num = Math.max(0, Number(value) || 0);
  if (num >= 1000000) {
    const millions = (num / 1000000).toFixed(1).replace('.', lang === 'ID' ? ',' : '.');
    return lang === 'ID' ? `Rp${millions}jt` : `Rp${millions}M`;
  }
  if (num >= 1000) {
    return lang === 'ID'
      ? `Rp${Math.round(num / 1000)}rb`
      : `Rp${Math.round(num / 1000)}k`;
  }
  return formatRupiah(num, false);
}

export default function InventorySummaryCards({
  kpis,
  onFilterLowStock,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const formattedMargin = new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(kpis.averageGrossMargin || 0);

  const marginHealthy = kpis.averageGrossMargin >= 40;

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Inventaris' : 'Inventory KPI Summary'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Menu Aktif */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiTotalMenuLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <BookOpen className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.activeProductsCount}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {copy.kpiMenuUnit}
            </span>
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${kpis.readyProductsCount} siap saji • ${kpis.outOfStockProductsCount ?? 0} stok habis`
              : `${kpis.readyProductsCount} ready • ${kpis.outOfStockProductsCount ?? 0} out of stock`}
            {kpis.preorderProductsCount > 0
              ? isId
                ? ` • ${kpis.preorderProductsCount} pre-order`
                : ` • ${kpis.preorderProductsCount} pre-order`
              : ''}
          </p>
        </div>
      </article>

      {/* 2. Stok Menipis */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiLowStockLabel}
          </h2>
          <div
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              kpis.lowStockCount > 0
                ? 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
            }`}
          >
            {kpis.lowStockCount > 0 ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
          </div>
        </div>

        <div className="mt-3">
          <p className="flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-extrabold tracking-tight tabular-nums ${
                kpis.lowStockCount > 0
                  ? 'text-[var(--app-danger-text)]'
                  : 'text-[var(--app-success-text)]'
              }`}
            >
              {kpis.lowStockCount}
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {copy.kpiLowStockUnit}
            </span>
          </p>

          <div className="mt-2">
            {kpis.lowStockCount > 0 ? (
              <button
                type="button"
                onClick={onFilterLowStock}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
                <span>{copy.kpiLowStockCta}</span>
              </button>
            ) : (
              <span className="text-xs font-medium text-[var(--app-success-text)]">
                {copy.kpiLowStockClear}
              </span>
            )}
          </div>
        </div>
      </article>

      {/* 3. Nilai Aset Stok */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiAssetLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
          >
            <Wallet className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(kpis.totalAssetValue, true)}
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId ? 'Produk' : 'Products'}{' '}
            {formatCompactAsset(kpis.finishedProductAssetValue ?? 0, lang)} •{' '}
            {isId ? 'Bahan' : 'Materials'}{' '}
            {formatCompactAsset(
              kpis.materialAssetValue ??
                (kpis.rawMaterialAssetValue || 0) + (kpis.packagingAssetValue || 0),
              lang,
            )}
          </p>
        </div>
      </article>

      {/* 4. Margin Rata-rata */}
      <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
            {copy.kpiMarginLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]"
          >
            <PieChart className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formattedMargin}%
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {copy.kpiMarginUnit}
            </span>
          </p>
          <div className="mt-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                marginHealthy
                  ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                  : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
              }`}
            >
              <span>
                {marginHealthy ? copy.kpiMarginHealthy : copy.kpiMarginWatch}
              </span>
            </span>
          </div>
        </div>
      </article>
    </section>
  );
}
