import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  PieChart,
  TrendingUp,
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

  const lowNamesPreview =
    kpis.lowStockItems.length > 0
      ? kpis.lowStockItems
          .slice(0, 3)
          .map((item) => item.name.split(' ').slice(0, 2).join(' '))
          .join(', ') +
        (kpis.lowStockItems.length > 3
          ? isId
            ? ', dan lainnya.'
            : ', & more.'
          : '.')
      : isId
        ? 'Seluruh bahan baku & kemasan di atas batas minimum.'
        : 'All raw ingredients & packaging are above safety stock.';

  const marginHealthy = kpis.averageGrossMargin >= 40;

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Inventaris' : 'Inventory KPI Summary'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Total Menu Aktif */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiTotalMenuLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
          >
            <BookOpen className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.activeProductsCount}
            </span>
            <span className="text-sm font-semibold text-[var(--app-text-secondary)]">
              {copy.kpiMenuUnit}
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
            {isId
              ? `${kpis.readyProductsCount} Siap Saji • ${kpis.preorderProductsCount} Pre-order`
              : `${kpis.readyProductsCount} Ready • ${kpis.preorderProductsCount} Pre-order`}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)]">
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              <span>
                +{kpis.newProductsThisMonthCount} {copy.kpiNewBadgePrefix}
              </span>
            </span>
            <span className="text-[11px] font-medium text-[var(--app-text-secondary)]">
              {copy.kpiNewSuffix}
            </span>
          </div>
        </div>
      </article>

      {/* 2. Bahan Baku Menipis */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiLowStockLabel}
          </h2>
          <div
            aria-hidden="true"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
              kpis.lowStockCount > 0
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
            }`}
          >
            {kpis.lowStockCount > 0 ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
          </div>
        </div>

        <div className="mt-2.5">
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
            <span className="text-sm font-semibold text-[var(--app-text-secondary)]">
              {copy.kpiLowStockUnit}
            </span>
          </p>
          <p className="mt-1 line-clamp-1 text-xs font-medium text-[var(--app-text-secondary)]">
            {lowNamesPreview}
          </p>

          <div className="mt-3">
            {kpis.lowStockCount > 0 ? (
              <button
                type="button"
                onClick={onFilterLowStock}
                className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-current"
                />
                <span>{copy.kpiLowStockCta}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>{copy.kpiLowStockClear}</span>
              </span>
            )}
          </div>
        </div>
      </article>

      {/* 3. Total Nilai Aset Stok */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiAssetLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
          >
            <Wallet className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-2.5">
          <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
            {formatRupiah(kpis.totalAssetValue, true)}
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)]">
            {copy.kpiAssetSub}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)] tabular-nums">
              <span>
                {isId ? 'Bahan' : 'Raw'} {formatCompactAsset(kpis.rawMaterialAssetValue, lang)}
              </span>
              <span aria-hidden="true">•</span>
              <span>
                {isId ? 'Kemasan' : 'Pack'} {formatCompactAsset(kpis.packagingAssetValue, lang)}
              </span>
            </span>
          </div>
        </div>
      </article>

      {/* 4. Estimasi Margin Rata-rata */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {copy.kpiMarginLabel}
          </h2>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]"
          >
            <PieChart className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {formattedMargin}%
            </span>
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {copy.kpiMarginUnit}
            </span>
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)]">
            {copy.kpiMarginSub}
          </p>

          <div className="mt-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                marginHealthy
                  ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                  : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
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
