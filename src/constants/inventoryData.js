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
    canManagePurchaseOrders: true,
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

export { INITIAL_SUPPLIERS } from './supplierData';

export const INVENTORY_CATEGORIES = [
  {
    id: 'kue_pastry',
    group: 'menu',
    labelId: 'Kue & Pastry',
    labelEn: 'Cakes & Pastry',
  },
  {
    id: 'minuman',
    group: 'menu',
    labelId: 'Minuman',
    labelEn: 'Beverages',
  },
  {
    id: 'roti_bakes',
    group: 'menu',
    labelId: 'Roti & Bakes',
    labelEn: 'Bread & Bakes',
  },
  {
    id: 'snack_oleholeh',
    group: 'menu',
    labelId: 'Snack Oleh-oleh',
    labelEn: 'Souvenir Snacks',
  },
  {
    id: 'kue_basah',
    group: 'menu',
    labelId: 'Kue Basah',
    labelEn: 'Traditional Sweets',
  },
  {
    id: 'dessert_pudding',
    group: 'menu',
    labelId: 'Dessert & Puding',
    labelEn: 'Desserts & Pudding',
  },
  {
    id: 'paket_hamper',
    group: 'menu',
    labelId: 'Paket & Hamper',
    labelEn: 'Gift Hampers',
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
    pageSubtitle: 'Kelola daftar menu, HPP resep, dan stok bahan gerai.',
    exportExcelBtn: 'Ekspor CSV',
    addBtn: 'Tambah Item',
    addOptProduct: 'Tambah Menu',
    addOptProductSub: 'Harga jual & resep HPP',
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
    kpiMarginUnit: 'Laba Kotor',
    kpiMarginHealthy: 'Sehat',
    kpiMarginWatch: 'Tinjau HPP',

    tabAll: 'Semua',
    tabMenu: 'Menu',
    tabRaw: 'Bahan Baku',
    tabPackaging: 'Kemasan',
    historyReportBtn: 'Riwayat Stok',

    searchPlaceholder: 'Cari menu atau bahan...',
    categoryPrefix: 'Kategori:',
    categoryAll: 'Semua Kategori',
    statusPrefix: 'Status:',
    statusAll: 'Semua',
    sortPrefix: 'Urutan:',
    resetFilterLabel: 'Reset',

    catalogTitle: 'Daftar Menu & Stok',
    totalDataSuffix: 'item',

    restockTitle: 'Perlu Restock',
    waitingPoSuffix: 'menunggu',
    poListBtn: 'Daftar PO',
    createPoBtn: 'Buat PO',
    reorderBtn: 'Buat PO',
    receiveGoodsBtn: 'Terima Barang',

    simTitle: 'Simulasi HPP',
    simSubtitle: 'Rincian biaya per porsi',
    simTotalHpp: 'HPP per',
    simSellingPrice: 'Harga Jual',
    simManageBtn: 'Kelola Resep',

    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: 'Â© 2026. Khusus Mitra UMKM Kuliner Indonesia.',
    footerGuide: 'Panduan Kasir',
    footerTax: 'Bantuan Pajak UMKM',
    footerPrivacy: 'Privasi Data',
    closeBtn: 'Tutup',
  },
  EN: {
    breadcrumbParent: 'MAIN MENU',
    breadcrumbCurrent: 'MENU & STOCK',
    pageTitle: 'Menu & Stock',
    pageSubtitle: 'Manage menu items, recipe COGS, and kitchen stock.',
    exportExcelBtn: 'Export CSV',
    addBtn: 'Add Item',
    addOptProduct: 'Add Menu Item',
    addOptProductSub: 'Selling price & recipe COGS',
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
    kpiMarginWatch: 'Review COGS',

    tabAll: 'All',
    tabMenu: 'Menu',
    tabRaw: 'Ingredients',
    tabPackaging: 'Packaging',
    historyReportBtn: 'Stock History',

    searchPlaceholder: 'Search menu or ingredients...',
    categoryPrefix: 'Category:',
    categoryAll: 'All Categories',
    statusPrefix: 'Status:',
    statusAll: 'All',
    sortPrefix: 'Sort:',
    resetFilterLabel: 'Reset',

    catalogTitle: 'Menu & Stock List',
    totalDataSuffix: 'items',

    restockTitle: 'Restock Needed',
    waitingPoSuffix: 'pending',
    poListBtn: 'PO List',
    createPoBtn: 'Create PO',
    reorderBtn: 'Create PO',
    receiveGoodsBtn: 'Receive Goods',

    simTitle: 'COGS Calculator',
    simSubtitle: 'Cost breakdown per unit',
    simTotalHpp: 'COGS per',
    simSellingPrice: 'Selling Price',
    simManageBtn: 'Manage Recipe',

    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: 'Â© 2026. Built for Indonesian Culinary SMEs.',
    footerGuide: 'Cashier Guide',
    footerTax: 'SME Tax Support',
    footerPrivacy: 'Data Privacy',
    closeBtn: 'Close',
  },
};
