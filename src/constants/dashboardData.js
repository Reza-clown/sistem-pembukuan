import {
  SIDEBAR_CATEGORIES,
  SIDEBAR_FOOTER_ITEMS,
} from './navigationData';
import { getWibDateParts } from '../utils/transactionValidation';

export const USER_PROFILE = {
  name: 'Pengguna Toko',
  roleId: 'Owner Toko',
  roleEn: 'Store Owner',
  initials: 'PT',
  email: '',
  storeName: 'Toko Aktif',
  storeAddress: '',
};

export const SIDEBAR_NAVIGATION = {
  main: SIDEBAR_CATEGORIES.filter((cat) => cat.id !== 'account-system').flatMap(
    (cat) => cat.items,
  ),
  system: [
    ...(SIDEBAR_CATEGORIES.find((cat) => cat.id === 'account-system')?.items ||
      []),
    ...SIDEBAR_FOOTER_ITEMS,
  ],
};

export function buildDashboardPeriodOptions(extraYears = [2026, 2025]) {
  const currentYear =
    Number.parseInt(getWibDateParts(new Date()).year, 10) || 2026;
  const uniqueYears = Array.from(
    new Set(
      [currentYear, ...extraYears]
        .map((y) => Number(y))
        .filter((y) => Number.isInteger(y) && y >= 2020),
    ),
  ).sort((a, b) => b - a);

  const rawOptions = [
    { id: 'all', labelId: 'Semua Periode', labelEn: 'All Periods' },
    ...uniqueYears.map((yr) => ({
      id: `year_${yr}`,
      year: yr,
      labelId: `Tahun ${yr}`,
      labelEn: `Year ${yr}`,
    })),
    { id: 'month', labelId: 'Bulan Ini', labelEn: 'This Month' },
    { id: 'today', labelId: 'Hari Ini', labelEn: 'Today' },
  ];

  const seenIds = new Set();
  const seenYears = new Set();
  return rawOptions.filter((opt) => {
    if (seenIds.has(opt.id)) return false;
    if (opt.year && seenYears.has(opt.year)) return false;
    seenIds.add(opt.id);
    if (opt.year) seenYears.add(opt.year);
    return true;
  });
}

export const PERIOD_OPTIONS = buildDashboardPeriodOptions([2026, 2025]);

export function buildDashboardChartOptions(extraYears = [2026, 2025]) {
  const currentYear =
    Number.parseInt(getWibDateParts(new Date()).year, 10) || 2026;
  const uniqueYears = Array.from(
    new Set(
      [currentYear, ...extraYears]
        .map((y) => Number(y))
        .filter((y) => Number.isInteger(y) && y >= 2020),
    ),
  ).sort((a, b) => b - a);

  const rawOptions = [
    { id: 'all_months', labelId: 'Semua Bulan', labelEn: 'All Months' },
    ...uniqueYears.map((yr) => ({
      id: `12m_${yr}`,
      year: yr,
      labelId: `12 Bulan (${yr})`,
      labelEn: `12 Months (${yr})`,
    })),
    { id: 'daily_month', labelId: 'Harian (Bulan Ini)', labelEn: 'Daily (This Month)' },
    { id: '7d', labelId: 'Hari Ini (7 Hari)', labelEn: 'Today (7 Days)' },
  ];

  const seenIds = new Set();
  const seenYears = new Set();
  return rawOptions.filter((opt) => {
    if (seenIds.has(opt.id)) return false;
    if (opt.year && seenYears.has(opt.year)) return false;
    seenIds.add(opt.id);
    if (opt.year) seenYears.add(opt.year);
    return true;
  });
}

export const CHART_RANGE_OPTIONS = buildDashboardChartOptions([2026, 2025]);

export function getDefaultChartModeForPeriod(period) {
  switch (period) {
    case 'all':
      return 'all_months';
    case 'year':
    case 'year_2026':
    case '2026':
      return '12m_2026';
    case 'year_2025':
    case '2025':
      return '12m_2025';
    case 'month':
    case 'last_month':
      return 'daily_month';
    case '30d':
      return '30d';
    case '7d':
    case 'today':
      return '7d';
    default:
      return '12m_2026';
  }
}

export const DASHBOARD_COPY = {
  ID: {
    brandName: 'Pumpkinut',
    brandBadge: 'FINANCE',
    brandSubtitle: 'Culinary Ledger Hub',
    mainMenuTitle: 'MENU UTAMA',
    systemMenuTitle: 'AKUN & SISTEM',
    collapseSidebar: 'Ciutkan sidebar',
    expandSidebar: 'Bentangkan sidebar',
    openMenu: 'Buka navigasi',
    closeMenu: 'Tutup navigasi',
    searchPlaceholder: 'Cari transaksi, menu, mutasi...',
    searchEmpty: 'Tidak ditemukan transaksi atau menu yang cocok.',
    searchGroupTransactions: 'Transaksi Kasir',
    searchGroupMenus: 'Menu Katalog',
    notificationsTitle: 'Notifikasi Toko',
    markAllRead: 'Tandai dibaca',
    noNotifications: 'Semua notifikasi toko telah dibaca.',
    profileManageAccount: 'Pengaturan Toko',
    profileAccessControl: 'Kelola Hak Akses',
    profileHelpCenter: 'Pusat Bantuan',
    profileStatePreview: 'Simulasi State UI',
    profileSignOut: 'Keluar Sistem',
    greeting: 'Halo, Pengguna',
    greetingSub: 'Ringkasan performa dan aktivitas toko.',
    recordSaleBtn: 'Catat Transaksi',
    downloadReportBtn: 'Unduh Laporan',
    salesChartTitle: 'Penjualan & Laba Bersih',
    salesChartSub: '',
    legendTotalSales: 'Total Penjualan',
    legendNetProfit: 'Laba Bersih',
    topSellingTitle: 'Menu Paling Laris',
    topSellingTotalLabel: '32 Menu Aktif',
    manageRecipesBtn: 'Lihat Resep & Modal',
    sortByPopular: 'Urutkan: Paling Laris',
    sortByMargin: 'Urutkan: Untung Tertinggi',
    recentTransactionsTitle: 'Catatan Kasir Terbaru',
    recentTransactionsSub: '4 transaksi terakhir di toko. Klik baris untuk melihat rincian.',
    viewAllBtn: 'Lihat Semua',
    showCompactBtn: 'Ringkas',
    filterStatusAll: 'Semua',
    colMenu: 'Pesanan / Keperluan',
    colCustomer: 'Pelanggan / Kasir',
    colTrxNo: 'No. Struk',
    colTime: 'Waktu',
    colStatus: 'Status',
    emptyTransactionsTitle: 'Tidak ada transaksi ditemukan',
    emptyTransactionsSub:
      'Ubah kata kunci pencarian atau pilih status pembayaran lainnya.',
    resetFiltersBtn: 'Reset Filter',
    loadingText: 'Memuat ringkasan data pembukuan...',
    errorTitle: 'Gagal memuat ringkasan data toko',
    errorSub:
      'Koneksi ke layanan pembukuan terputus sementara. Anda dapat mencoba memuat ulang.',
    retryBtn: 'Muat Ulang Data',
    statusLabels: {
      pending: 'Pending',
      cancelled: 'Dibatalkan',
      completed: 'Lunas / Terkirim',
    },
  },
  EN: {
    brandName: 'Pumpkinut',
    brandBadge: 'FINANCE',
    brandSubtitle: 'Culinary Ledger Hub',
    mainMenuTitle: 'MAIN MENU',
    systemMenuTitle: 'ACCOUNT & SYSTEM',
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    openMenu: 'Open navigation',
    closeMenu: 'Close navigation',
    searchPlaceholder: 'Search transactions, menu, ledger...',
    searchEmpty: 'No matching transactions or menus found.',
    searchGroupTransactions: 'Cashier Transactions',
    searchGroupMenus: 'Menu Catalog',
    notificationsTitle: 'Store Notifications',
    markAllRead: 'Mark all read',
    noNotifications: 'All store notifications are up to date.',
    profileManageAccount: 'Store Settings',
    profileAccessControl: 'Access Control',
    profileHelpCenter: 'Help Center',
    profileStatePreview: 'UI State Preview',
    profileSignOut: 'Sign Out',
    greeting: 'Hello, User',
    greetingSub: 'Store performance and activity overview.',
    recordSaleBtn: 'Record Sale',
    downloadReportBtn: 'Download Report',
    salesChartTitle: 'Sales & Net Profit',
    salesChartSub: '',
    legendTotalSales: 'Total Sales',
    legendNetProfit: 'Net Profit',
    topSellingTitle: 'Best-Selling Menu',
    topSellingTotalLabel: '32 Active Menu Items',
    manageRecipesBtn: 'Recipes & Cost',
    sortByPopular: 'Sort: Most Sold',
    sortByMargin: 'Sort: Highest Profit',
    recentTransactionsTitle: 'Recent Register Entries',
    recentTransactionsSub: 'Latest 4 store entries. Click any row to view receipt details.',
    viewAllBtn: 'View All',
    showCompactBtn: 'Compact',
    filterStatusAll: 'All',
    colMenu: 'Order / Item',
    colCustomer: 'Customer / Cashier',
    colTrxNo: 'Receipt No.',
    colTime: 'Time',
    colStatus: 'Status',
    emptyTransactionsTitle: 'No transactions matched',
    emptyTransactionsSub:
      'Try adjusting your search keywords or payment status filter.',
    resetFiltersBtn: 'Reset Filters',
    loadingText: 'Loading bookkeeping summary...',
    errorTitle: 'Unable to load store summary',
    errorSub:
      'Temporary connection interruption to the ledger service. Please try again.',
    retryBtn: 'Retry Loading',
    statusLabels: {
      pending: 'Pending',
      cancelled: 'Cancelled',
      completed: 'Paid / Delivered',
    },
  },
};

export const DASHBOARD_DATASETS = {
  year: {
    kpis: [
      {
        id: 'revenue',
        titleId: 'Total Pendapatan / Omzet',
        titleEn: 'Total Revenue',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+43,21%)',
        secondaryEn: '(+43.21%)',
        tone: 'orange',
        tooltipId:
          'Akumulasi penjualan kotor seluruh kanal kasir (Dine-in, Drive-thru, dan Delivery) setelah diskon promo.',
        tooltipEn:
          'Accumulated gross sales across Dine-in, Drive-thru, and Delivery channels after promo discounts.',
      },
      {
        id: 'new_customers',
        titleId: 'Pelanggan Baru',
        titleEn: 'New Customers',
        value: 0,
        format: 'orders',
        unitId: 'Pesanan',
        unitEn: 'Orders',
        change: '0%',
        changeEn: '0%',
        isPositive: false,
        secondaryId: 'vs bln lalu',
        secondaryEn: 'vs last mo',
        tone: 'emerald',
        tooltipId:
          'Jumlah pesanan dari pelanggan baru yang melakukan transaksi pertama kali pada periode ini.',
        tooltipEn:
          'Number of orders placed by first-time customers during the selected period.',
      },
      {
        id: 'repeat_order',
        titleId: 'Repeat Order Rate',
        titleEn: 'Repeat Order Rate',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+20,11%)',
        secondaryEn: '(+20.11%)',
        tone: 'sky',
        tooltipId:
          'Persentase pelanggan loyal yang kembali bertransaksi minimal dua kali dalam siklus pembukuan aktif.',
        tooltipEn:
          'Percentage of returning customers placing at least two orders in the active bookkeeping cycle.',
      },
      {
        id: 'aov',
        titleId: 'Rata-rata Order (AOV)',
        titleEn: 'Average Order (AOV)',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+Rp 15rb)',
        secondaryEn: '(+Rp 15k)',
        tone: 'amber',
        tooltipId:
          'Rata-rata nilai belanja per struk transaksi kasir (Total Omzet dibagi Total Struk Lunas).',
        tooltipEn:
          'Average basket value per cashier receipt (Total Revenue divided by paid receipts).',
      },
      {
        id: 'net_margin',
        titleId: 'Margin Laba Bersih',
        titleEn: 'Net Profit Margin',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: false,
        secondaryId: 'Bahan Baku ↑',
        secondaryEn: 'COGS ↑',
        tone: 'rose',
        tooltipId:
          'Persentase laba bersih setelah dikurangi HPP bahan baku dapur dan beban operasional gerai.',
        tooltipEn:
          'Net profit percentage after deducting kitchen COGS and outlet operating expenses.',
      },
    ],
    incentive: {
      targetPercent: 0,
      bonusAmount: 0,
    },
  },
  month: {
    kpis: [
      {
        id: 'revenue',
        titleId: 'Total Pendapatan / Omzet',
        titleEn: 'Total Revenue',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+Rp 5,0jt)',
        secondaryEn: '(+Rp 5.0M)',
        tone: 'orange',
        tooltipId:
          'Total pemasukan penjualan gerai sepanjang bulan berjalan.',
        tooltipEn: 'Total outlet sales revenue for the current month.',
      },
      {
        id: 'new_customers',
        titleId: 'Pelanggan Baru',
        titleEn: 'New Customers',
        value: 0,
        format: 'orders',
        unitId: 'Pesanan',
        unitEn: 'Orders',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: 'vs bln lalu',
        secondaryEn: 'vs last mo',
        tone: 'emerald',
        tooltipId: 'Pesanan pelanggan pertama pada bulan berjalan.',
        tooltipEn: 'First-time customer orders in the current month.',
      },
      {
        id: 'repeat_order',
        titleId: 'Repeat Order Rate',
        titleEn: 'Repeat Order Rate',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+4,55%)',
        secondaryEn: '(+4.55%)',
        tone: 'sky',
        tooltipId: 'Tingkat pembelian ulang pelanggan member gerai bulan ini.',
        tooltipEn: 'Returning customer order rate for the current month.',
      },
      {
        id: 'aov',
        titleId: 'Rata-rata Order (AOV)',
        titleEn: 'Average Order (AOV)',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+Rp 9,8rb)',
        secondaryEn: '(+Rp 9.8k)',
        tone: 'amber',
        tooltipId: 'Rata-rata nominal belanja per transaksi bulan ini.',
        tooltipEn: 'Average spending per transaction this month.',
      },
      {
        id: 'net_margin',
        titleId: 'Margin Laba Bersih',
        titleEn: 'Net Profit Margin',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: 'Efisiensi Kas ↑',
        secondaryEn: 'Cost Control ↑',
        tone: 'rose',
        tooltipId: 'Rasio laba bersih gerai pada bulan berjalan.',
        tooltipEn: 'Outlet net profit margin for the current month.',
      },
    ],
    incentive: {
      targetPercent: 0,
      bonusAmount: 0,
    },
  },
  '7d': {
    kpis: [
      {
        id: 'revenue',
        titleId: 'Total Pendapatan / Omzet',
        titleEn: 'Total Revenue',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+Rp 1,1jt)',
        secondaryEn: '(+Rp 1.1M)',
        tone: 'orange',
        tooltipId: 'Total pendapatan kotor gerai dalam 7 hari terakhir.',
        tooltipEn: 'Total gross outlet revenue over the last 7 days.',
      },
      {
        id: 'new_customers',
        titleId: 'Pelanggan Baru',
        titleEn: 'New Customers',
        value: 0,
        format: 'orders',
        unitId: 'Pesanan',
        unitEn: 'Orders',
        change: '0%',
        changeEn: '0%',
        isPositive: false,
        secondaryId: 'vs mgg lalu',
        secondaryEn: 'vs last wk',
        tone: 'emerald',
        tooltipId: 'Pelanggan baru dalam 7 hari terakhir.',
        tooltipEn: 'New customer orders in the last 7 days.',
      },
      {
        id: 'repeat_order',
        titleId: 'Repeat Order Rate',
        titleEn: 'Repeat Order Rate',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+3,60%)',
        secondaryEn: '(+3.60%)',
        tone: 'sky',
        tooltipId: 'Rasio pelanggan ulang dalam 7 hari terakhir.',
        tooltipEn: 'Returning customer rate over the last 7 days.',
      },
      {
        id: 'aov',
        titleId: 'Rata-rata Order (AOV)',
        titleEn: 'Average Order (AOV)',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+Rp 6,7rb)',
        secondaryEn: '(+Rp 6.7k)',
        tone: 'amber',
        tooltipId: 'Rata-rata transaksi per struk dalam 7 hari terakhir.',
        tooltipEn: 'Average ticket size per receipt in the last 7 days.',
      },
      {
        id: 'net_margin',
        titleId: 'Margin Laba Bersih',
        titleEn: 'Net Profit Margin',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: false,
        secondaryId: 'Bahan Baku ↑',
        secondaryEn: 'COGS ↑',
        tone: 'rose',
        tooltipId: 'Margin laba bersih operasional 7 hari terakhir.',
        tooltipEn: 'Operational net margin over the last 7 days.',
      },
    ],
    incentive: {
      targetPercent: 0,
      bonusAmount: 0,
    },
  },
  today: {
    kpis: [
      {
        id: 'revenue',
        titleId: 'Total Pendapatan / Omzet',
        titleEn: 'Total Revenue',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: 'Kasir Toko',
        secondaryEn: 'Store POS',
        tone: 'orange',
        tooltipId: 'Total omzet kasir gerai yang tercatat hari ini.',
        tooltipEn: 'Total outlet cashier revenue recorded today.',
      },
      {
        id: 'new_customers',
        titleId: 'Pelanggan Baru',
        titleEn: 'New Customers',
        value: 0,
        format: 'orders',
        unitId: 'Pesanan',
        unitEn: 'Orders',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: 'vs kemarin',
        secondaryEn: 'vs yesterday',
        tone: 'emerald',
        tooltipId: 'Jumlah transaksi pelanggan baru sepanjang hari ini.',
        tooltipEn: 'First-time customer orders logged today.',
      },
      {
        id: 'repeat_order',
        titleId: 'Repeat Order Rate',
        titleEn: 'Repeat Order Rate',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+3,01%)',
        secondaryEn: '(+3.01%)',
        tone: 'sky',
        tooltipId: 'Persentase pesanan pelanggan langganan hari ini.',
        tooltipEn: 'Share of repeat customer orders today.',
      },
      {
        id: 'aov',
        titleId: 'Rata-rata Order (AOV)',
        titleEn: 'Average Order (AOV)',
        value: 0,
        format: 'currency',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '(+Rp 9,4rb)',
        secondaryEn: '(+Rp 9.4k)',
        tone: 'amber',
        tooltipId: 'Rata-rata nilai struk kasir hari ini.',
        tooltipEn: 'Average receipt value recorded today.',
      },
      {
        id: 'net_margin',
        titleId: 'Margin Laba Bersih',
        titleEn: 'Net Profit Margin',
        value: 0,
        format: 'percent',
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: 'Stok Efisien',
        secondaryEn: 'Optimal Stock',
        tone: 'rose',
        tooltipId: 'Estimasi margin bersih setelah potongan HPP bahan hari ini.',
        tooltipEn: 'Estimated net margin after today’s ingredient COGS.',
      },
    ],
    incentive: {
      targetPercent: 0,
      bonusAmount: 0,
    },
  },
};

export const SALES_CHART_SERIES = {
  '7d': {
    defaultFocusIndex: 3,
    yMax: 1000000,
    yTicks: [0, 250000, 500000, 750000, 1000000],
    points: [
      { label: '20 Jun', sales: 0, profit: 0 },
      { label: '21 Jun', sales: 0, profit: 0 },
      { label: '22 Jun', sales: 0, profit: 0 },
      { label: '23 Jun', sales: 0, profit: 0 },
      { label: '24 Jun', sales: 0, profit: 0 },
      { label: '25 Jun', sales: 0, profit: 0 },
      { label: '26 Jun', sales: 0, profit: 0 },
    ],
  },
  '30d': {
    defaultFocusIndex: 4,
    yMax: 1000000,
    yTicks: [0, 250000, 500000, 750000, 1000000],
    points: [
      { label: '29 Mei', sales: 0, profit: 0 },
      { label: '02 Jun', sales: 0, profit: 0 },
      { label: '06 Jun', sales: 0, profit: 0 },
      { label: '10 Jun', sales: 0, profit: 0 },
      { label: '14 Jun', sales: 0, profit: 0 },
      { label: '18 Jun', sales: 0, profit: 0 },
      { label: '22 Jun', sales: 0, profit: 0 },
      { label: '26 Jun', sales: 0, profit: 0 },
    ],
  },
  '12m': {
    defaultFocusIndex: 5,
    yMax: 1000000,
    yTicks: [0, 250000, 500000, 750000, 1000000],
    points: [
      { label: 'Jan', sales: 0, profit: 0 },
      { label: 'Feb', sales: 0, profit: 0 },
      { label: 'Mar', sales: 0, profit: 0 },
      { label: 'Apr', sales: 0, profit: 0 },
      { label: 'Mei', sales: 0, profit: 0 },
      { label: 'Jun', sales: 0, profit: 0 },
      { label: 'Jul', sales: 0, profit: 0 },
      { label: 'Agu', sales: 0, profit: 0 },
      { label: 'Sep', sales: 0, profit: 0 },
      { label: 'Okt', sales: 0, profit: 0 },
      { label: 'Nov', sales: 0, profit: 0 },
      { label: 'Des', sales: 0, profit: 0 },
    ],
  },
};

export const INITIAL_TOP_MENUS = [];

export const INITIAL_TRANSACTIONS = [];

export const MODULE_CONTEXT_INFO = {
  'pos-entry': {
    titleId: 'Catat Transaksi Kasir (POS)',
    titleEn: 'Record Cashier Transaction (POS)',
    descId:
      'Gunakan form cepat kasir untuk mencatat pesanan baru dan langsung menyinkronkan ke buku besar.',
    descEn:
      'Use the quick POS entry drawer to record a new order directly into the outlet ledger.',
  },
  transactions: {
    titleId: 'Riwayat Transaksi Lengkap',
    titleEn: 'Complete Transaction History',
    descId:
      'Menampilkan seluruh mutasi kasir beserta filter status pembayaran dan pencarian struk.',
    descEn:
      'Showing full cashier ledger entries with payment status filters and receipt search.',
  },
  inventory: {
    titleId: 'Menu & Inventaris Resep',
    titleEn: 'Menu & Recipe Inventory',
    descId:
      'Pantau HPP bahan baku kuliner, margin per porsi, dan ketersediaan stok toko.',
    descEn:
      'Monitor culinary ingredient COGS, portion margins, and active store stock.',
  },
  reports: {
    titleId: 'Laporan Keuangan & Laba-Rugi',
    titleEn: 'Financial & Profit-Loss Reports',
    descId:
      'Rekapitulasi omzet, HPP, dan margin bersih toko yang siap diekspor dalam format CSV pembukuan.',
    descEn:
      'Consolidated store revenue, COGS, and net margin ready for CSV bookkeeping export.',
  },
  'outlet-settings': {
    titleId: 'Pengaturan Toko Khas Cepu',
    titleEn: 'Khas Cepu Store Settings',
    descId:
      'Lokasi produksi: Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kab. Blora, Jawa Tengah. Jam operasional 07:00 - 22:00 WIB.',
    descEn:
      'Production location: Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Blora, Central Java. Hours 07:00 - 22:00 WIB.',
  },
  'access-control': {
    titleId: 'Kelola Hak Akses & Manajemen User',
    titleEn: 'User & Access Control',
    descId:
      'Kelola akun pengguna sistem berbasis email, edit informasi dasar, atur role dan permissions, serta perbarui password akun.',
    descEn:
      'Manage email-based system user accounts, edit basic info, configure role and permissions, and update account passwords.',
  },
  'help-center': {
    titleId: 'Pusat Bantuan Pumpkinut',
    titleEn: 'Pumpkinut Help Center',
    descId:
      'Butuh bantuan rekonsiliasi kas atau penambahan mesin kasir baru? Hubungi tim support melalui halaman Admin.',
    descEn:
      'Need assistance with cash reconciliation or adding a new cashier terminal? Reach support via Admin Help.',
  },
};
