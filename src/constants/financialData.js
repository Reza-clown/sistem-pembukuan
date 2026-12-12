export const FINANCIAL_API_ENDPOINTS = {
  SUMMARY: '/api/v1/financial/summary',
  ACCOUNTS: '/api/v1/financial/accounts',
  ACCOUNT_DETAIL: '/api/v1/financial/accounts/:id',
  PROFIT_LOSS: '/api/v1/reports/profit-loss',
  PROFIT_LOSS_DETAIL: '/api/v1/reports/profit-loss/detail',
  COGS: '/api/v1/reports/cogs',
  COGS_DETAIL: '/api/v1/reports/cogs/detail',
  EXPORT: '/api/v1/reports/export',
};

export const FINANCIAL_CATEGORY_TABS = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'income', labelId: 'Pemasukan', labelEn: 'Income' },
  { id: 'expense', labelId: 'Pengeluaran Seller', labelEn: 'Seller Expenses' },
];

export const FINANCIAL_SORT_OPTIONS = [
  { id: 'highest', labelId: 'Terbesar', labelEn: 'Highest' },
  { id: 'lowest', labelId: 'Terkecil', labelEn: 'Lowest' },
  { id: 'freq_desc', labelId: 'Terbanyak', labelEn: 'Most Frequent' },
  { id: 'name_asc', labelId: 'A–Z', labelEn: 'A–Z' },
];

export const INITIAL_FINANCIAL_ACCOUNTS = [];

export const PERIOD_HISTORICAL_BENCHMARKS = {
  month: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  today: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  '7d': { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  '30d': { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  last_month: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  quarter: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  year: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  year_2026: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  year_2025: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
  all: { previousRevenue: 0, previousOperatingProfit: 0, previousGrossProfit: 0, previousNetProfit: 0, weeklyTargetPct: 0, scaleFactor: 1 },
};

export const FINANCIAL_COPY = {
  ID: {
    breadcrumbParent: 'MENU UTAMA',
    breadcrumbCurrent: 'LAPORAN KEUANGAN',
    pageTitle: 'Laporan Keuangan',
    pageSubtitle: '',
    downloadReportBtn: 'Unduh Laporan',
    exportExcelBtn: 'Unduh Excel (.xlsx)',
    exportCsvBtn: 'Unduh CSV (.csv)',
    printReportBtn: 'Cetak / PDF',
    kpiRevenueTitle: 'Total Pendapatan',
    kpiOperatingProfitTitle: 'Profit',
    kpiCostTitle: 'Pengeluaran',
    searchPlaceholder: 'Cari...',
    resetFilter: 'Reset',
    tableTitle: 'Pos Keuangan',
    colAccount: 'Pos Keuangan',
    colTransactions: 'Transaksi',
    colAmount: 'Nominal',
    colAction: 'Aksi',
    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: '© 2026. Khusus Mitra UMKM Kuliner Indonesia.',
    footerGuide: 'Panduan Pembukuan',
    footerPrivacy: 'Privasi Data',
    closeBtn: 'Tutup',
  },
  EN: {
    breadcrumbParent: 'MAIN MENU',
    breadcrumbCurrent: 'FINANCIAL REPORTS',
    pageTitle: 'Financial Reports',
    pageSubtitle: '',
    downloadReportBtn: 'Export',
    exportExcelBtn: 'Download Excel (.xlsx)',
    exportCsvBtn: 'Download CSV (.csv)',
    printReportBtn: 'Print / PDF',
    kpiRevenueTitle: 'Total Revenue',
    kpiOperatingProfitTitle: 'Profit',
    kpiCostTitle: 'Expenses',
    searchPlaceholder: 'Search...',
    resetFilter: 'Reset',
    tableTitle: 'Accounts',
    colAccount: 'Category',
    colTransactions: 'Transactions',
    colAmount: 'Amount',
    colAction: 'Actions',
    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: '© 2026. Built for Indonesian Culinary SMEs.',
    footerGuide: 'Bookkeeping Guide',
    footerPrivacy: 'Data Privacy',
    closeBtn: 'Close',
  },
};
