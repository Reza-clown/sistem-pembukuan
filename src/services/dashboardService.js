import {
  DASHBOARD_DATASETS,
  SALES_CHART_SERIES,
} from '../constants/dashboardData';
import { dbState, hydrateWorkspaceData } from '../lib/workspaceSync';
import { getPeriodBounds, getTransactionTimestampMs } from '../utils/transactionFilters';
import { formatWibTimeOnly, getWibDateKey } from '../utils/transactionValidation';
import { getRecentTransactions } from './transactionService';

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
  const allRecent = getRecentTransactions().filter(
    (trx) => !trx.isDemoSeed && trx.status !== 'cancelled',
  );

  const bounds = getPeriodBounds(period, '', '', new Date());
  const scopedTrx = allRecent.filter((trx) => {
    const ts = getTransactionTimestampMs(trx);
    return ts >= bounds.startMs && ts <= bounds.endMs;
  });

  let incomeTotal = 0;
  let expenseTotal = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  const customerOrderCounts = new Map();

  for (const trx of scopedTrx) {
    const amt = Math.max(0, Math.round(Number(trx.amount) || 0));
    if (trx.type === 'expense') {
      expenseTotal += amt;
      expenseCount += 1;
    } else {
      incomeTotal += amt;
      incomeCount += 1;
      const custKey = String(trx.customerName || '').trim().toLowerCase();
      if (custKey) {
        customerOrderCounts.set(custKey, (customerOrderCounts.get(custKey) || 0) + 1);
      }
    }
  }

  const netProfit = incomeTotal - expenseTotal;
  const aov = incomeCount > 0 ? Math.round(incomeTotal / incomeCount) : 0;
  const netMargin =
    incomeTotal > 0 ? Number(((netProfit / incomeTotal) * 100).toFixed(2)) : 0;
  const uniqueCustomers =
    customerOrderCounts.size > 0 ? customerOrderCounts.size : incomeCount;
  const repeatCustomers = Array.from(customerOrderCounts.values()).filter(
    (c) => c >= 2,
  ).length;
  const repeatOrderRate =
    uniqueCustomers > 0
      ? Number(((repeatCustomers / uniqueCustomers) * 100).toFixed(2))
      : 0;

  const kpis = periodDataset.kpis.map((kpi) => {
    if (kpi.id === 'revenue') {
      return {
        ...kpi,
        value: incomeTotal,
        change: incomeCount > 0 ? `${incomeCount} trx` : '0%',
        changeEn: incomeCount > 0 ? `${incomeCount} trx` : '0%',
        isPositive: incomeTotal >= 0,
        secondaryId: expenseTotal > 0 ? `Beban ${formatCompactRupiah(expenseTotal)}` : '-',
        secondaryEn: expenseTotal > 0 ? `Exp ${formatCompactRupiah(expenseTotal)}` : '-',
      };
    }
    if (kpi.id === 'new_customers') {
      return {
        ...kpi,
        value: uniqueCustomers,
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: `${incomeCount} nota`,
        secondaryEn: `${incomeCount} orders`,
      };
    }
    if (kpi.id === 'repeat_order') {
      return {
        ...kpi,
        value: repeatOrderRate,
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: `${repeatCustomers} loyal`,
        secondaryEn: `${repeatCustomers} repeat`,
      };
    }
    if (kpi.id === 'aov') {
      return {
        ...kpi,
        value: aov,
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '-',
        secondaryEn: '-',
      };
    }
    if (kpi.id === 'net_margin') {
      return {
        ...kpi,
        value: netMargin,
        change: '0%',
        changeEn: '0%',
        isPositive: netProfit >= 0,
        secondaryId: netProfit >= 0 ? 'Laba +' : 'Defisit',
        secondaryEn: netProfit >= 0 ? 'Profit +' : 'Deficit',
      };
    }
    return { ...kpi, value: 0, change: '0%', changeEn: '0%', secondaryId: '-', secondaryEn: '-' };
  });

  // Build real time-series chart points from actual transactions (default 0 when empty)
  const dailyIncomeMap = new Map();
  const dailyExpenseMap = new Map();
  const monthlyIncomeMap = new Map();
  const monthlyExpenseMap = new Map();

  for (const trx of allRecent) {
    const dateKey = getWibDateKey(trx.transactionDate || trx.createdAt);
    const monthKey = dateKey.slice(0, 7);
    const amt = Math.max(0, Math.round(Number(trx.amount) || 0));
    if (trx.type === 'expense') {
      dailyExpenseMap.set(dateKey, (dailyExpenseMap.get(dateKey) || 0) + amt);
      monthlyExpenseMap.set(monthKey, (monthlyExpenseMap.get(monthKey) || 0) + amt);
    } else {
      dailyIncomeMap.set(dateKey, (dailyIncomeMap.get(dateKey) || 0) + amt);
      monthlyIncomeMap.set(monthKey, (monthlyIncomeMap.get(monthKey) || 0) + amt);
    }
  }

  let points = [];
  if (chartRange === '12m') {
    const nowParts = getWibDateKey(new Date()).split('-');
    const yearNum = Number.parseInt(nowParts[0], 10) || 2026;
    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    points = monthLabels.map((lbl, idx) => {
      const mKey = `${yearNum}-${String(idx + 1).padStart(2, '0')}`;
      const inc = monthlyIncomeMap.get(mKey) || 0;
      const exp = monthlyExpenseMap.get(mKey) || 0;
      return { label: lbl, sales: inc, profit: Math.max(0, inc - exp) };
    });
  } else {
    const dayCount = chartRange === '30d' ? 30 : 7;
    const stepDays = chartRange === '30d' ? 4 : 1;
    const nowDate = new Date();
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    for (let offset = dayCount - 1; offset >= 0; offset -= stepDays) {
      const d = new Date(nowDate.getTime() - offset * 24 * 60 * 60 * 1000);
      const key = getWibDateKey(d);
      const [, mm, dd] = key.split('-');
      let bucketInc = 0;
      let bucketExp = 0;
      for (let s = 0; s < stepDays; s += 1) {
        const subD = new Date(d.getTime() - s * 24 * 60 * 60 * 1000);
        const subKey = getWibDateKey(subD);
        bucketInc += dailyIncomeMap.get(subKey) || 0;
        bucketExp += dailyExpenseMap.get(subKey) || 0;
      }
      points.push({
        label: `${dd} ${shortMonths[(Number(mm) || 1) - 1]}`,
        sales: bucketInc,
        profit: Math.max(0, bucketInc - bucketExp),
      });
    }
  }

  const maxPointValue = points.reduce(
    (max, pt) => Math.max(max, pt.sales, pt.profit),
    1000000,
  );
  const adjustedYMax = Math.max(
    1000000,
    Math.ceil(maxPointValue / 1000000) * 1000000,
  );
  const adjustedTicks = [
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
                : ['Belum ada komposisi resep terhubung'];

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
              name: p.name,
              sku: p.sku,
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
              iconKey: p.iconKey || 'pie',
              ingredients: recipeIngredients,
              catalogProduct: p,
            };
          })
      : [];

  const dashboardTransactions = allRecent.slice(0, 8).map((trx) => {
    const docNumber =
      trx.invoiceNumber || trx.transactionCode || trx.receiptNumber || trx.id;
    return {
      id: docNumber,
      rawId: trx.id,
      menu: trx.description || 'Transaksi Toko',
      customer: trx.customerName || trx.cashierName || 'Pelanggan Toko',
      time: `${formatWibTimeOnly(trx.transactionDate)} WIB`,
      amount: Number(trx.amount) || 0,
      type: trx.type,
      status: trx.status === 'cancelled' ? 'cancelled' : trx.status || 'completed',
      paymentMethod: trx.paymentLabel || trx.paymentMethod || 'Tunai Kasir',
      cashier: trx.cashierName || 'Kasir Toko',
      channel:
        trx.type === 'expense'
          ? `Beban Toko (${trx.categoryBadgeId || 'Operasional'})`
          : 'Kasir POS',
      iconKey: 'box',
    };
  });

  const activeStaffList = Array.isArray(dbState.staffMembers)
    ? dbState.staffMembers.filter((s) => s.status !== 'inactive')
    : [];
  const staffTones = ['sky', 'emerald', 'indigo'];
  const formattedStaff = [...activeStaffList]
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
      const accuracyNum = member.metrics?.cashAccuracyPct;
      return {
        id: member.id,
        rank: idx + 1,
        name: member.name,
        initials:
          member.initials ||
          (member.name ? member.name.slice(0, 2).toUpperCase() : 'ST'),
        transactions: Number(member.metrics?.transactionsCount ?? 0),
        roleId: member.roleId || member.position || member.role || 'Staf',
        roleEn: member.roleEn || member.position || member.role || 'Staff',
        shift:
          member.shiftStartTime && member.shiftEndTime
            ? `${member.shiftStartTime} - ${member.shiftEndTime}`
            : '-',
        salesHandled: Number(member.metrics?.revenueHandled ?? 0),
        rating: Number(member.metrics?.rating ?? 5),
        tone: staffTones.includes(member.avatarTone)
          ? member.avatarTone
          : staffTones[idx % staffTones.length],
        accuracy: accuracyNum != null ? `${accuracyNum}%` : '100%',
      };
    });

  return {
    sourceMode: dbState.hydrated ? 'supabase' : 'loading',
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
      totalExpense: expenseTotal,
      expenseCount,
      totalIncome: incomeTotal,
      incomeCount,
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
