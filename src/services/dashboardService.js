import {
  BEST_STAFF,
  DASHBOARD_DATASETS,
  INITIAL_TOP_MENUS,
  INITIAL_TRANSACTIONS,
  SALES_CHART_SERIES,
} from '../constants/dashboardData';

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
 * Returns structured dashboard snapshot for a selected period and chart range.
 * Replace the return body with Axios GET requests to API_ENDPOINTS when the
 * Express backend is connected.
 */
export function getDashboardSnapshot({ period = 'year', chartRange = '7d' }) {
  const periodDataset = DASHBOARD_DATASETS[period] || DASHBOARD_DATASETS.year;
  const chartSeries = SALES_CHART_SERIES[chartRange] || SALES_CHART_SERIES['7d'];

  return {
    sourceMode: 'fallback',
    endpoints: API_ENDPOINTS,
    kpis: periodDataset.kpis,
    incentive: periodDataset.incentive,
    chartSeries,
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

  rows.push(['PumpkinItuFood Finance - Laporan Keuangan Gerai']);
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
  link.setAttribute('download', `Laporan-PumpkinItuFood-${slug}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
