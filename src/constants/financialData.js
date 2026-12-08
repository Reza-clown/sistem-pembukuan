export const FINANCIAL_API_ENDPOINTS = {
  SUMMARY: '/api/v1/financial/summary',
  ACCOUNTS: '/api/v1/financial/accounts',
  ACCOUNT_DETAIL: '/api/v1/financial/accounts/:id',
  PROFIT_LOSS: '/api/v1/reports/profit-loss',
  PROFIT_LOSS_DETAIL: '/api/v1/reports/profit-loss/detail',
  CASH_FLOW: '/api/v1/reports/cash-flow',
  COGS: '/api/v1/reports/cogs',
  COGS_DETAIL: '/api/v1/reports/cogs/detail',
  EXPORT: '/api/v1/reports/export',
};

export const FINANCIAL_CATEGORY_TABS = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'income', labelId: 'Pemasukan', labelEn: 'Income' },
  { id: 'expense', labelId: 'Pengeluaran', labelEn: 'Expenses' },
];

export const FINANCIAL_SORT_OPTIONS = [
  { id: 'highest', labelId: 'Urutan: Terbesar', labelEn: 'Sort: Highest Value' },
  { id: 'lowest', labelId: 'Urutan: Terkecil', labelEn: 'Sort: Lowest Value' },
  { id: 'name_asc', labelId: 'Nama Pos A-Z', labelEn: 'Category Name A-Z' },
  { id: 'name_desc', labelId: 'Nama Pos Z-A', labelEn: 'Category Name Z-A' },
  { id: 'freq_desc', labelId: 'Transaksi Terbanyak', labelEn: 'Most Transactions' },
  { id: 'ratio_desc', labelId: 'Kontribusi Tertinggi', labelEn: 'Highest Share' },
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

export const INITIAL_CASH_FLOW_BASELINE = {
  openingCashBalance: 0,
  operating: {
    salesCashReceived: 0,
    rawMaterialPayments: 0,
    payrollPayments: 0,
    opexPayments: 0,
  },
  investing: {
    equipmentPurchases: 0,
    outletRenovation: 0,
  },
  financing: {
    ownerCapitalInjection: 0,
    loanRepayment: 0,
    ownerDrawings: 0,
  },
  channelBalances: {
    bankBca: 0,
    bankMandiri: 0,
  },
};

export const FINANCIAL_COPY = {
  ID: {
    breadcrumbParent: 'MENU UTAMA',
    breadcrumbCurrent: 'LAPORAN KEUANGAN',
    pageTitle: 'Laporan Keuangan',
    pageSubtitle: 'Ringkasan pemasukan, beban, laba bersih, dan arus kas riil toko.',
    downloadReportBtn: 'Unduh Laporan',
    exportExcelBtn: 'Unduh Excel (.xlsx)',
    exportCsvBtn: 'Unduh CSV (.csv)',
    printReportBtn: 'Cetak / PDF',
    kpiRevenueTitle: 'Total Pendapatan',
    kpiOperatingProfitTitle: 'Laba Operasional',
    kpiCostTitle: 'Total Beban',
    searchPlaceholder: 'Cari kategori pos keuangan...',
    resetFilter: 'Reset',
    tableTitle: 'Rincian Pos Keuangan',
    colAccount: 'Pos Keuangan',
    colCategory: 'Jenis',
    colRatio: 'Aktivitas & Kontribusi',
    colAmount: 'Nominal',
    colAction: 'Aksi',
    cashReconciliationTitle: 'Ringkasan Kas & Bank',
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
    pageSubtitle: 'Real store revenue, expenses, net profit, and cash flow summary.',
    downloadReportBtn: 'Download Report',
    exportExcelBtn: 'Download Excel (.xlsx)',
    exportCsvBtn: 'Download CSV (.csv)',
    printReportBtn: 'Print / PDF',
    kpiRevenueTitle: 'Total Revenue',
    kpiOperatingProfitTitle: 'Operating Profit',
    kpiCostTitle: 'Total Expenses',
    searchPlaceholder: 'Search financial categories...',
    resetFilter: 'Reset',
    tableTitle: 'Financial Breakdown by Category',
    colAccount: 'Category',
    colCategory: 'Type',
    colRatio: 'Activity & Share',
    colAmount: 'Amount',
    colAction: 'Actions',
    cashReconciliationTitle: 'Cash & Bank Summary',
    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: '© 2026. Built for Indonesian Culinary SMEs.',
    footerGuide: 'Bookkeeping Guide',
    footerPrivacy: 'Data Privacy',
    closeBtn: 'Close',
  },
};
