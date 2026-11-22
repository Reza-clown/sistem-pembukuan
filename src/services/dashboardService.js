import {
  BEST_STAFF,
  DASHBOARD_DATASETS,
  INITIAL_TOP_MENUS,
  INITIAL_TRANSACTIONS,
  SALES_CHART_SERIES,
} from '../constants/dashboardData';
import { getTransactionLedgerTotals } from './transactionService';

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

  return {
    sourceMode: 'fallback',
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
    topMenus: INITIAL_TOP_MENUS,
    transactions: INITIAL_TRANSACTIONS,
    staff: BEST_STAFF,
  };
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
