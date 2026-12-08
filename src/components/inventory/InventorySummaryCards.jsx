import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  PieChart,
  Wallet,
} from 'lucide-react';
import KpiCard from '../ui/KpiCard';
import { formatRupiah } from '../../utils/currency';

function formatCompactAsset(value, lang = 'ID') {
  const num = Math.max(0, Number(value) || 0);
  if (num >= 1000000) {
    const millions = (num / 1000000).toFixed(1).replace('.', lang === 'ID' ? ',' : '.');
    return lang === 'ID' ? `Rp ${millions} jt` : `Rp ${millions}M`;
  }
  if (num >= 1000) {
    return lang === 'ID'
      ? `Rp ${Math.round(num / 1000)} rb`
      : `Rp ${Math.round(num / 1000)}k`;
  }
  return formatRupiah(num);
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

  const marginHealthy = (kpis.averageGrossMargin || 0) >= 40;
  const outOfStockCount = kpis.outOfStockProductsCount ?? 0;

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Inventaris' : 'Inventory KPI Summary'}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <KpiCard
        label={copy.kpiTotalMenuLabel}
        icon={Package}
        iconTone="primary"
        value={kpis.activeProductsCount}
        valueSuffix={copy.kpiMenuUnit}
        footerText={
          isId
            ? `${kpis.readyProductsCount} siap jual • ${outOfStockCount} stok habis`
            : `${kpis.readyProductsCount} ready • ${outOfStockCount} out of stock`
        }
        footerTone={outOfStockCount > 0 ? 'negative' : 'neutral'}
      />

      <KpiCard
        label={copy.kpiLowStockLabel}
        icon={kpis.lowStockCount > 0 ? AlertTriangle : CheckCircle2}
        iconTone={kpis.lowStockCount > 0 ? 'negative' : 'positive'}
        value={kpis.lowStockCount}
        valueSuffix={copy.kpiLowStockUnit}
        valueTone={kpis.lowStockCount > 0 ? 'negative' : 'positive'}
        footerAction={
          kpis.lowStockCount > 0
            ? {
                label: copy.kpiLowStockCta,
                onClick: onFilterLowStock,
                tone: 'warning',
                showDot: true,
              }
            : null
        }
        badgeText={kpis.lowStockCount === 0 ? copy.kpiLowStockClear : null}
        badgeTone="positive"
      />

      <KpiCard
        label={copy.kpiAssetLabel}
        icon={Wallet}
        iconTone="muted"
        value={formatRupiah(kpis.totalAssetValue)}
        footerText={`${isId ? 'Produk' : 'Products'} ${formatCompactAsset(
          kpis.finishedProductAssetValue ?? 0,
          lang,
        )} • ${isId ? 'Bahan' : 'Materials'} ${formatCompactAsset(
          kpis.materialAssetValue ??
            (kpis.rawMaterialAssetValue || 0) + (kpis.packagingAssetValue || 0),
          lang,
        )}`}
      />

      <KpiCard
        label={copy.kpiMarginLabel}
        icon={PieChart}
        iconTone={marginHealthy ? 'positive' : 'warning'}
        value={`${formattedMargin}%`}
        valueSuffix={copy.kpiMarginUnit}
        badgeText={marginHealthy ? copy.kpiMarginHealthy : copy.kpiMarginWatch}
        badgeTone={marginHealthy ? 'positive' : 'warning'}
      />
    </section>
  );
}
