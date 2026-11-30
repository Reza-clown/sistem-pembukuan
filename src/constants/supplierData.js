export const SUPPLIER_API_ENDPOINTS = {
  LIST: '/api/v1/suppliers',
  CREATE: '/api/v1/suppliers',
  DETAIL: '/api/v1/suppliers/:id',
  UPDATE: '/api/v1/suppliers/:id',
  STATUS: '/api/v1/suppliers/:id/status',
  DELETE: '/api/v1/suppliers/:id',
  GOODS_RECEIPTS: '/api/v1/goods-receipts',
};

export const SUPPLIER_CATEGORIES = [
  {
    id: 'raw_material',
    labelId: 'Bahan Baku',
    labelEn: 'Raw Materials',
    badgeClass:
      'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]',
  },
  {
    id: 'packaging',
    labelId: 'Kemasan',
    labelEn: 'Packaging',
    badgeClass:
      'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  },
  {
    id: 'both',
    labelId: 'Bahan Baku & Kemasan',
    labelEn: 'Ingredients & Packaging',
    badgeClass:
      'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  },
  {
    id: 'other',
    labelId: 'Lainnya',
    labelEn: 'Others',
    badgeClass:
      'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
  },
];

export const PO_STATUS_META = {
  draft: {
    labelId: 'Draft',
    labelEn: 'Draft',
    badge:
      'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
  },
  pending_approval: {
    labelId: 'Menunggu Persetujuan',
    labelEn: 'Pending Approval',
    badge:
      'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  },
  ordered: {
    labelId: 'Dipesan',
    labelEn: 'Ordered',
    badge:
      'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  },
  processing: {
    labelId: 'Diproses Supplier',
    labelEn: 'Processing by Supplier',
    badge:
      'border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]',
  },
  shipped: {
    labelId: 'Dikirim',
    labelEn: 'Shipped',
    badge:
      'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]',
  },
  partial_received: {
    labelId: 'Diterima Sebagian',
    labelEn: 'Partially Received',
    badge:
      'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
  },
  received: {
    labelId: 'Selesai Diterima',
    labelEn: 'Fully Received',
    badge:
      'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
  },
  cancelled: {
    labelId: 'Dibatalkan',
    labelEn: 'Cancelled',
    badge:
      'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
  },
};

export const INITIAL_SUPPLIERS = [];

export const SUPPLIER_COPY = {
  ID: {
    breadcrumbParent: 'MENU UTAMA',
    breadcrumbCurrent: 'DATA SUPPLIER',
    pageTitle: 'Data Supplier',
    pageSubtitle: 'Kelola daftar supplier, kontak, dan purchase order.',
    exportCsvBtn: 'Ekspor CSV',
    poListBtn: 'Daftar PO',
    addSupplierBtn: 'Tambah Supplier',
    kpiTotalLabel: 'Total Supplier',
    kpiActiveLabel: 'Supplier Aktif',
    kpiInactiveLabel: 'Nonaktif',
    kpiTotalPoLabel: 'Total PO',
    kpiTotalValueLabel: 'Total Pembelian',
    searchPlaceholder: 'Cari supplier...',
    categoryAll: 'Semua Kategori',
    statusAll: 'Semua Status',
    statusActive: 'Aktif',
    statusInactive: 'Nonaktif',
    resetFilterLabel: 'Reset',
    tableTitle: 'Daftar Supplier',
    totalDataSuffix: 'supplier',
    emptyTitle: 'Belum ada supplier',
    emptySub: 'Tambahkan supplier pertama untuk mulai membuat Purchase Order.',
    filteredEmptyTitle: 'Supplier tidak ditemukan',
    filteredEmptySub: 'Ubah kata kunci pencarian atau filter status/kategori.',
    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: 'Â© 2026. Khusus Mitra UMKM Kuliner Indonesia.',
    footerGuide: 'Panduan Supplier & PO',
    footerSync: 'Sinkronisasi Data',
    footerPrivacy: 'Privasi & Keamanan',
    closeBtn: 'Tutup',
  },
  EN: {
    breadcrumbParent: 'MAIN MENU',
    breadcrumbCurrent: 'SUPPLIERS',
    pageTitle: 'Suppliers',
    pageSubtitle: 'Manage supplier directory, contacts, and purchase orders.',
    exportCsvBtn: 'Export CSV',
    poListBtn: 'PO List',
    addSupplierBtn: 'Add Supplier',
    kpiTotalLabel: 'Total Suppliers',
    kpiActiveLabel: 'Active Suppliers',
    kpiInactiveLabel: 'Inactive',
    kpiTotalPoLabel: 'Total POs',
    kpiTotalValueLabel: 'Total Purchases',
    searchPlaceholder: 'Search suppliers...',
    categoryAll: 'All Categories',
    statusAll: 'All Statuses',
    statusActive: 'Active',
    statusInactive: 'Inactive',
    resetFilterLabel: 'Reset',
    tableTitle: 'Supplier Directory',
    totalDataSuffix: 'suppliers',
    emptyTitle: 'No suppliers yet',
    emptySub: 'Add your first supplier to start creating Purchase Orders.',
    filteredEmptyTitle: 'No matching suppliers',
    filteredEmptySub: 'Adjust your search keyword, category, or status filter.',
    footerBrand: 'PumpkinutFood Finance',
    footerCopyright: 'Â© 2026. Built for Indonesian Culinary SMEs.',
    footerGuide: 'Supplier & PO Guide',
    footerSync: 'Data Synchronization',
    footerPrivacy: 'Data Privacy',
    closeBtn: 'Close',
  },
};
