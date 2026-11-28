import {
  BEST_STAFF,
  DASHBOARD_DATASETS,
  INITIAL_TOP_MENUS,
  INITIAL_TRANSACTIONS,
  SALES_CHART_SERIES,
} from '../constants/dashboardData';
import { dbState, hydrateWorkspaceData } from '../lib/workspaceSync';
import { formatWibTimeOnly } from '../utils/transactionValidation';
import { getRecentTransactions, getTransactionLedgerTotals } from './transactionService';

export const API_ENDPOINTS = {
  SUMMARY: '/api/v1/dashboard/summary',
  SALES: '/api/v1/dashboard/sales',
  TOP_SELLING: '/api/v1/dashboard/top-selling',
  RECENT_TRANSACTIONS: '/api/v1/transactions/recent',
  TOP_STAFF: '/api/v1/staff/top-performing',
};

const integerFormatter = new Intl.NumberFormat('id-ID');
const decimalFormatterId = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const decimalFormatterEn = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatRupiah(value, withSpace = true) {
  const numeric = Number(value) || 0;
  const formatted = integerFormatter.format(Math.round(numeric));
  return withSpace ? `Rp ${formatted}` : `Rp${formatted}`;
}

export function formatCompactRupiah(value) {
  const numeric = Number(value) || 0;
  if (numeric === 0) return 'Rp 0';
  if (numeric >= 1000000) {
    const millions = numeric / 1000000;
    const formatted = Number.isInteger(millions)
      ? millions.toString()
      : millions.toFixed(1).replace('.', ',');
    return `Rp ${formatted}Jt`;
  }
  if (numeric >= 1000) {
    return `Rp ${Math.round(numeric / 1000)}rb`;
  }
  return formatRupiah(numeric);
}

export function formatKpiValue(kpi, lang = 'ID') {
  if (!kpi) return '';
  if (kpi.format === 'currency') {
    return formatRupiah(kpi.value);
  }
  if (kpi.format === 'orders') {
    const unit = lang === 'ID' ? kpi.unitId : kpi.unitEn;
    return `${integerFormatter.format(kpi.value)} ${unit}`;
  }
  if (kpi.format === 'percent') {
    const formatted =
      lang === 'ID'
        ? decimalFormatterId.format(kpi.value)
        : decimalFormatterEn.format(kpi.value);
    return `${formatted}%`;
  }
  return String(kpi.value);
}

/**
 * Returns structured dashboard snapshot for a selected period and chart range,
 * synchronizing live POS income and expense totals recorded in this session.
 */
export function getDashboardSnapshot({ period = 'year', chartRange = '7d' }) {
  const periodDataset = DASHBOARD_DATASETS[period] || DASHBOARD_DATASETS.year;
  const baseSeries = SALES_CHART_SERIES[chartRange] || SALES_CHART_SERIES['7d'];
  const ledgerTotals = getTransactionLedgerTotals();

  const kpis = periodDataset.kpis.map((kpi) => {
    if (kpi.id === 'revenue' && ledgerTotals.incomeTotal > 0) {
      return {
        ...kpi,
        value: kpi.value + ledgerTotals.incomeTotal,
      };
    }
    if (
      kpi.id === 'aov' &&
      (ledgerTotals.incomeCount > 0 || ledgerTotals.incomeTotal > 0)
    ) {
      const revenueKpi = periodDataset.kpis.find((k) => k.id === 'revenue');
      const baseRevenue = revenueKpi ? revenueKpi.value : 0;
      const estimatedBaseOrders =
        kpi.value > 0 ? Math.max(1, Math.round(baseRevenue / kpi.value)) : 1;
      const updatedAov = Math.round(
        (baseRevenue + ledgerTotals.incomeTotal) /
          (estimatedBaseOrders + ledgerTotals.incomeCount),
      );
      return {
        ...kpi,
        value: updatedAov,
      };
    }
    if (
      kpi.id === 'net_margin' &&
      (ledgerTotals.incomeTotal > 0 || ledgerTotals.expenseTotal > 0)
    ) {
      const revenueKpi = periodDataset.kpis.find((k) => k.id === 'revenue');
      const baseRevenue = revenueKpi ? revenueKpi.value : 1;
      const baseProfit = baseRevenue * (kpi.value / 100);
      const updatedRevenue = baseRevenue + ledgerTotals.incomeTotal;
      const updatedProfit = Math.max(
        0,
        baseProfit + ledgerTotals.incomeTotal - ledgerTotals.expenseTotal,
      );
      const updatedMargin = Number(
        ((updatedProfit / Math.max(1, updatedRevenue)) * 100).toFixed(2),
      );
      return {
        ...kpi,
        value: updatedMargin,
      };
    }
    return kpi;
  });

  const points = baseSeries.points.map((pt, index) => {
    if (index !== baseSeries.points.length - 1) return pt;
    return {
      ...pt,
      sales: Math.max(0, pt.sales + ledgerTotals.incomeTotal),
      profit: Math.max(
        0,
        pt.profit + ledgerTotals.incomeTotal - ledgerTotals.expenseTotal,
      ),
    };
  });

  const maxPointValue = points.reduce(
    (max, pt) => Math.max(max, pt.sales, pt.profit),
    baseSeries.yMax,
  );
  const adjustedYMax =
    maxPointValue > baseSeries.yMax
      ? Math.ceil(maxPointValue / 1000000) * 1000000
      : baseSeries.yMax;
  const adjustedTicks =
    adjustedYMax === baseSeries.yMax
      ? baseSeries.yTicks
      : [
          0,
          Math.round(adjustedYMax * 0.25),
          Math.round(adjustedYMax * 0.5),
          Math.round(adjustedYMax * 0.75),
          adjustedYMax,
        ];

  const dbProducts = Array.isArray(dbState.products) ? dbState.products : [];
  const dbRecipes = Array.isArray(dbState.recipes) ? dbState.recipes : [];
  const dbInventory = Array.isArray(dbState.inventoryItems) ? dbState.inventoryItems : [];
  const topMenus =
    dbProducts.length > 0
      ? [...dbProducts]
          .filter((p) => p.isActive !== false)
          .sort((a, b) => (Number(b.monthlySold) || 0) - (Number(a.monthlySold) || 0))
          .slice(0, 6)
          .map((p, idx) => {
            const fallbackMenu = INITIAL_TOP_MENUS[idx % INITIAL_TOP_MENUS.length] || INITIAL_TOP_MENUS[0];
            const linkedRecipe = dbRecipes.find(
              (r) => r.id === p.recipeId || r.productId === p.id,
            );
            const recipeIngredients =
              linkedRecipe && Array.isArray(linkedRecipe.ingredients) && linkedRecipe.ingredients.length > 0
                ? linkedRecipe.ingredients.map((ing) => {
                    const invMatch = dbInventory.find((inv) => inv.id === ing.inventoryItemId);
                    const label = ing.name || invMatch?.name || 'Bahan Baku';
                    const qtyText = ing.quantity ? ` ${ing.quantity}${ing.unit || invMatch?.unit || ''}` : '';
                    return `${label}${qtyText}`;
                  })
                : fallbackMenu?.ingredients || ['Bahan baku sesuai standar resep gerai'];

            const hasLowIngredient =
              linkedRecipe && Array.isArray(linkedRecipe.ingredients)
                ? linkedRecipe.ingredients.some((ing) => {
                    const invMatch = dbInventory.find((inv) => inv.id === ing.inventoryItemId);
                    return invMatch ? Number(invMatch.quantity) <= Number(invMatch.minStock) : false;
                  })
                : false;

            const soldQty = Number(p.monthlySold) || 0;
            return {
              id: p.id,
              rank: idx + 1,
              name: p.name || fallbackMenu.name,
              sku: p.sku || fallbackMenu.sku,
              soldDisplay: String(soldQty),
              soldCount: soldQty,
              unitId: 'Terjual',
              unitEn: 'Sold',
              price: Number(p.sellingPrice) || 0,
              hpp: Number(p.hpp) || 0,
              stockStatusId: hasLowIngredient ? 'Stok Menipis' : 'Tersedia',
              stockStatusEn: hasLowIngredient ? 'Low Stock' : 'In Stock',
              isLowStock: hasLowIngredient,
              highlightOrange: idx === 0,
              iconKey: p.iconKey || fallbackMenu?.iconKey || 'pie',
              ingredients: recipeIngredients,
              catalogProduct: p,
            };
          })
      : INITIAL_TOP_MENUS;

  const recentDbTrx = getRecentTransactions();
  const dashboardTransactions =
    recentDbTrx.length > 0
      ? recentDbTrx.slice(0, 8).map((trx) => ({
          id: trx.receiptNumber || `#${trx.id}`,
          rawId: trx.id,
          menu: trx.description || 'Transaksi Gerai',
          customer: trx.customerName || trx.cashierName || 'Pelanggan Gerai',
          time: `${formatWibTimeOnly(trx.transactionDate)} WIB`,
          amount: Number(trx.amount) || 0,
          type: trx.type,
          status: trx.status === 'cancelled' ? 'cancelled' : trx.status || 'completed',
          paymentMethod: trx.paymentLabel || trx.paymentMethod || 'Tunai Kasir',
          cashier: trx.cashierName || 'Kasir Gerai',
          channel:
            trx.type === 'expense'
              ? `Beban Toko (${trx.categoryBadgeId || 'Operasional'})`
              : 'Kasir POS',
          iconKey: 'box',
        }))
      : INITIAL_TRANSACTIONS;

  const activeStaffList = Array.isArray(dbState.staffMembers)
    ? dbState.staffMembers.filter((s) => s.status !== 'inactive')
    : [];
  const staffTones = ['sky', 'emerald', 'indigo'];
  const formattedStaff =
    activeStaffList.length > 0
      ? [...activeStaffList]
          .sort((a, b) => {
            const scoreA =
              Number(
                a.metrics?.transactionsCount ||
                  a.metrics?.weeklyTargetPct ||
                  a.metrics?.cashAccuracyPct ||
                  a.metrics?.attendanceRate ||
                  0,
              );
            const scoreB =
              Number(
                b.metrics?.transactionsCount ||
                  b.metrics?.weeklyTargetPct ||
                  b.metrics?.cashAccuracyPct ||
                  b.metrics?.attendanceRate ||
                  0,
              );
            return scoreB - scoreA;
          })
          .slice(0, 6)
          .map((member, idx) => {
            const fallbackStaff = BEST_STAFF[idx % BEST_STAFF.length] || BEST_STAFF[0];
            const accuracyNum = member.metrics?.cashAccuracyPct;
            return {
              id: member.id,
              rank: idx + 1,
              name: member.name || fallbackStaff.name,
              initials:
                member.initials ||
                (member.name ? member.name.slice(0, 2).toUpperCase() : fallbackStaff.initials),
              transactions: Number(
                member.metrics?.transactionsCount ?? fallbackStaff?.transactions ?? 0,
              ),
              roleId:
                member.roleId || member.position || member.role || fallbackStaff.roleId,
              roleEn:
                member.roleEn || member.position || member.role || fallbackStaff.roleEn,
              shift:
                member.shiftStartTime && member.shiftEndTime
                  ? `${member.shiftStartTime} - ${member.shiftEndTime}`
                  : fallbackStaff.shift,
              salesHandled: Number(
                member.metrics?.revenueHandled ?? fallbackStaff?.salesHandled ?? 0,
              ),
              rating: Number(member.metrics?.rating ?? fallbackStaff?.rating ?? 4.9),
              tone: staffTones.includes(member.avatarTone)
                ? member.avatarTone
                : staffTones[idx % staffTones.length],
              accuracy:
                accuracyNum != null ? `${accuracyNum}%` : fallbackStaff.accuracy,
            };
          })
      : BEST_STAFF;

  return {
    sourceMode: dbState.hydrated ? 'supabase' : 'fallback',
    endpoints: API_ENDPOINTS,
    kpis,
    incentive: periodDataset.incentive,
    chartSeries: {
      ...baseSeries,
      yMax: adjustedYMax,
      yTicks: adjustedTicks,
      points,
    },
    expenseSummary: {
      totalExpense: ledgerTotals.expenseTotal,
      expenseCount: ledgerTotals.expenseCount,
      totalIncome: ledgerTotals.incomeTotal,
      incomeCount: ledgerTotals.incomeCount,
    },
    topMenus,
    transactions: dashboardTransactions,
    staff: formattedStaff,
  };
}

export async function fetchDashboardSnapshot({ period = 'year', chartRange = '7d' } = {}) {
  await hydrateWorkspaceData({ force: true });
  return getDashboardSnapshot({ period, chartRange });
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportDashboardCsv({
  periodLabel,
  lang = 'ID',
  kpis = [],
  chartPoints = [],
  topMenus = [],
  transactions = [],
}) {
  const rows = [];
  const generatedAt = new Date().toLocaleString(lang === 'ID' ? 'id-ID' : 'en-US');

  rows.push(['Pumpkinut Finance - Laporan Keuangan Gerai']);
  rows.push(['Periode Aktif', periodLabel]);
  rows.push(['Dibuat Pada', generatedAt]);
  rows.push([]);

  rows.push(['RINGKASAN KPI FINANSIAL']);
  rows.push(['Metrik', 'Nilai', 'Perubahan', 'Catatan']);
  kpis.forEach((kpi) => {
    rows.push([
      lang === 'ID' ? kpi.titleId : kpi.titleEn,
      formatKpiValue(kpi, lang),
      lang === 'ID' ? kpi.change : kpi.changeEn,
      lang === 'ID' ? kpi.secondaryId : kpi.secondaryEn,
    ]);
  });
  rows.push([]);

  rows.push(['ARUS KAS & PENJUALAN']);
  rows.push(['Periode / Tanggal', 'Total Penjualan (IDR)', 'Laba Bersih (IDR)']);
  chartPoints.forEach((point) => {
    rows.push([point.label, point.sales, point.profit]);
  });
  rows.push([]);

  rows.push(['MENU TERLARIS']);
  rows.push(['Peringkat', 'Nama Menu', 'SKU', 'Terjual', 'Harga Jual (IDR)', 'HPP (IDR)']);
  topMenus.forEach((item) => {
    rows.push([
      item.rank,
      item.name,
      item.sku,
      `${item.soldDisplay} ${lang === 'ID' ? item.unitId : item.unitEn}`,
      item.price,
      item.hpp,
    ]);
  });
  rows.push([]);

  rows.push(['TRANSAKSI KASIR TERBARU']);
  rows.push(['No. Transaksi', 'Paket / Menu', 'Kasir / Pelanggan', 'Waktu', 'Nominal (IDR)', 'Status']);
  transactions.forEach((trx) => {
    rows.push([trx.id, trx.menu, trx.customer, trx.time, trx.amount, trx.status]);
  });

  const csvBody = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvBody}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  link.href = url;
  link.setAttribute('download', `Laporan-Pumpkinut-${slug}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
