export const INVENTORY_OUTLET_CONTEXT = {
  outletName: 'PumpkinutFood Khas Cepu',
  outletAddress: 'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah',
  actorId: 'USER-001',
  actorName: 'Owner Toko',
  actorRole: 'Owner Toko',
  permissions: {
    canCreateCatalog: true,
    canEditCatalog: true,
    canAdjustStock: true,
    canManageRecipes: true,
    canExportReport: true,
  },
};

export const INVENTORY_UNITS = [
  { id: 'kg', labelId: 'Kilogram (kg)', labelEn: 'Kilogram (kg)', family: 'mass' },
  { id: 'g', labelId: 'Gram (g)', labelEn: 'Gram (g)', family: 'mass' },
  { id: 'L', labelId: 'Liter (L)', labelEn: 'Liter (L)', family: 'volume' },
  { id: 'ml', labelId: 'Mililiter (ml)', labelEn: 'Milliliter (ml)', family: 'volume' },
  { id: 'pcs', labelId: 'Pcs', labelEn: 'Pcs', family: 'count' },
  { id: 'Unit', labelId: 'Unit', labelEn: 'Unit', family: 'count' },
  { id: 'Kaleng', labelId: 'Kaleng', labelEn: 'Can / Tin', family: 'count' },
  { id: 'Box', labelId: 'Box', labelEn: 'Box', family: 'count' },
];

export const INVENTORY_CATEGORIES = [
  {
    id: 'Penjualan Brownies',
    group: 'menu',
    labelId: 'Penjualan Brownies',
    labelEn: 'Brownies Sales',
  },
  {
    id: 'Penjualan Eggroll',
    group: 'menu',
    labelId: 'Penjualan Eggroll',
    labelEn: 'Eggroll Sales',
  },
  {
    id: 'Penjualan Kecimpring',
    group: 'menu',
    labelId: 'Penjualan Kecimpring',
    labelEn: 'Kecimpring Sales',
  },
  {
    id: 'Penjualan Opak',
    group: 'menu',
    labelId: 'Penjualan Opak',
    labelEn: 'Opak Sales',
  },
  {
    id: 'Penjualan Stik',
    group: 'menu',
    labelId: 'Penjualan Stik',
    labelEn: 'Stik Sales',
  },
  {
    id: 'bahan_baku_inti',
    group: 'raw_material',
    labelId: 'Bahan Baku Inti',
    labelEn: 'Core Ingredients',
  },
  {
    id: 'dairy_butter',
    group: 'raw_material',
    labelId: 'Dairy & Mentega',
    labelEn: 'Dairy & Butter',
  },
  {
    id: 'tepung_gula',
    group: 'raw_material',
    labelId: 'Tepung & Pemanis',
    labelEn: 'Flour & Sweeteners',
  },
  {
    id: 'kopi_rempah',
    group: 'raw_material',
    labelId: 'Kopi & Rempah',
    labelEn: 'Coffee & Spices',
  },
  {
    id: 'kemasan_box',
    group: 'packaging',
    labelId: 'Kemasan & Box',
    labelEn: 'Boxes & Hampers',
  },
  {
    id: 'packaging_cup',
    group: 'packaging',
    labelId: 'Packaging',
    labelEn: 'Packaging & Cups',
  },
];

export const INITIAL_PRODUCTS = [];

export const INITIAL_INVENTORY_ITEMS = [];

export const INITIAL_RECIPES = [];

export const INITIAL_STOCK_MOVEMENTS = [];

export const INITIAL_PURCHASE_ORDERS = [];

export const INVENTORY_COPY = {
  ID: {
    breadcrumbParent: 'MENU UTAMA',
    breadcrumbCurrent: 'MENU & STOK BAHAN',
    pageTitle: 'Menu & Stok Bahan',
    pageSubtitle: 'Kelola daftar produk, harga modal, dan stok toko.',
    exportExcelBtn: 'Unduh CSV',
    addBtn: 'Tambah Produk',
    addOptProduct: 'Tambah Produk',
    addOptProductSub: 'Harga jual, modal & stok awal',
    addOptMaterial: 'Tambah Bahan Baku',
    addOptMaterialSub: 'Stok dapur & batas aman',
    addOptPackaging: 'Tambah Kemasan',
    addOptPackagingSub: 'Box, cup & plastik',

    kpiTotalMenuLabel: 'Menu Aktif',
    kpiMenuUnit: 'Menu',
    kpiLowStockLabel: 'Stok Menipis',
    kpiLowStockUnit: 'Item',
    kpiLowStockCta: 'Lihat Menipis',
    kpiLowStockClear: 'Semua Aman',
    kpiAssetLabel: 'Nilai Aset Stok',
    kpiMarginLabel: 'Margin Rata-rata',
    kpiMarginUnit: 'Margin Profit',
    kpiMarginHealthy: 'Sehat',
    kpiMarginWatch: 'Tinjau Modal',

    tabAll: 'Semua',
    tabMenu: 'Menu',
    tabRaw: 'Bahan Baku',
    tabPackaging: 'Kemasan',
    historyReportBtn: 'Riwayat Stok',

    searchPlaceholder: 'Cari produk / bahan...',
    categoryPrefix: '',
    categoryAll: 'Semua Kategori',
    statusPrefix: '',
    statusAll: 'Semua Status',
    sortPrefix: '',
    resetFilterLabel: 'Reset',

    catalogTitle: 'Daftar Menu & Stok',
    totalDataSuffix: 'item',

    restockTitle: 'Perlu Restock',
    waitingPoSuffix: 'menunggu',
    poListBtn: 'Daftar PO',
    createPoBtn: 'Buat PO',
    reorderBtn: 'Buat PO',
    receiveGoodsBtn: 'Terima Barang',

    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: '© 2026. Khusus Mitra UMKM Kuliner Indonesia.',
    footerGuide: 'Panduan Kasir',
    footerTax: 'Bantuan Pajak UMKM',
    footerPrivacy: 'Privasi Data',
    closeBtn: 'Tutup',
  },
  EN: {
    breadcrumbParent: 'MAIN MENU',
    breadcrumbCurrent: 'MENU & STOCK',
    pageTitle: 'Menu & Stock',
    pageSubtitle: 'Manage products, cost price, and store stock.',
    exportExcelBtn: 'Export CSV',
    addBtn: 'Add Product',
    addOptProduct: 'Add Product',
    addOptProductSub: 'Price, cost & initial stock',
    addOptMaterial: 'Add Raw Material',
    addOptMaterialSub: 'Kitchen stock & min threshold',
    addOptPackaging: 'Add Packaging',
    addOptPackagingSub: 'Boxes, cups & seals',

    kpiTotalMenuLabel: 'Active Menu',
    kpiMenuUnit: 'Menus',
    kpiLowStockLabel: 'Low Stock',
    kpiLowStockUnit: 'Items',
    kpiLowStockCta: 'Filter Low',
    kpiLowStockClear: 'All Safe',
    kpiAssetLabel: 'Stock Value',
    kpiMarginLabel: 'Avg Margin',
    kpiMarginUnit: 'Gross',
    kpiMarginHealthy: 'Healthy',
    kpiMarginWatch: 'Review Cost',

    tabAll: 'All',
    tabMenu: 'Menu',
    tabRaw: 'Ingredients',
    tabPackaging: 'Packaging',
    historyReportBtn: 'Stock History',

    searchPlaceholder: 'Search product / ingredient...',
    categoryPrefix: '',
    categoryAll: 'All Categories',
    statusPrefix: '',
    statusAll: 'All Status',
    sortPrefix: '',
    resetFilterLabel: 'Reset',

    catalogTitle: 'Menu & Stock List',
    totalDataSuffix: 'items',

    restockTitle: 'Restock Needed',
    waitingPoSuffix: 'pending',
    poListBtn: 'PO List',
    createPoBtn: 'Create PO',
    reorderBtn: 'Create PO',
    receiveGoodsBtn: 'Receive Goods',

    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: '© 2026. Built for Indonesian Culinary SMEs.',
    footerGuide: 'Cashier Guide',
    footerTax: 'SME Tax Support',
    footerPrivacy: 'Data Privacy',
    closeBtn: 'Close',
  },
};
