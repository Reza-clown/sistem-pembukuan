export const OUTLET_SETTINGS_API_ENDPOINTS = {
  GET: '/api/v1/outlet-settings',
  UPDATE_PROFILE: '/api/v1/outlet-settings/profile',
  UPDATE_POS: '/api/v1/outlet-settings/pos-receipt',
  UPDATE_TAX_FINANCE: '/api/v1/outlet-settings/tax-bookkeeping',
  UPDATE_HARDWARE_ALERTS: '/api/v1/outlet-settings/hardware-alerts',
  UPDATE_SYSTEM: '/api/v1/outlet-settings/system',
  AUDIT_LOGS: '/api/v1/outlet-settings/audit-logs',
  BACKUP_EXPORT: '/api/v1/outlet-settings/backup',
  BACKUP_RESTORE: '/api/v1/outlet-settings/restore',
  RESET: '/api/v1/outlet-settings/reset',
};

export const OUTLET_SETTINGS_TABS = [
  {
    id: 'profile',
    icon: 'Store',
    labelId: 'Profil Toko',
    labelEn: 'Store Profile',
  },
  {
    id: 'pos_receipt',
    icon: 'Receipt',
    labelId: 'Kasir & Struk',
    labelEn: 'POS & Receipt',
  },
  {
    id: 'tax_finance',
    icon: 'Target',
    labelId: 'Target Usaha',
    labelEn: 'Business Targets',
  },
  {
    id: 'hardware_alerts',
    icon: 'Bell',
    labelId: 'Perangkat & Notifikasi',
    labelEn: 'Devices & Alerts',
  },
  {
    id: 'system_backup',
    icon: 'SlidersHorizontal',
    labelId: 'Akun, Tema & Backup',
    labelEn: 'Account & Backup',
  },
];

export const PRINTER_CONNECTION_OPTIONS = [
  { id: 'usb', labelId: 'Kabel USB (Komputer Kasir)', labelEn: 'USB Cable (POS Terminal)' },
  { id: 'bluetooth', labelId: 'Bluetooth Thermal', labelEn: 'Bluetooth Thermal' },
  { id: 'lan', labelId: 'Jaringan LAN / Wi-Fi (IP)', labelEn: 'LAN / Wi-Fi Network (IP)' },
  { id: 'browser', labelId: 'Dialog Cetak Browser Standar', labelEn: 'Standard Browser Print Dialog' },
];

export const RECEIPT_WIDTH_OPTIONS = [
  { id: '58mm', labelId: '58mm (Thermal Mini)', labelEn: '58mm (Compact Roll)' },
  { id: '80mm', labelId: '80mm (Standar Kasir)', labelEn: '80mm (Standard Counter)' },
];

export const ROUNDING_MODE_OPTIONS = [
  { id: 'none', labelId: 'Tanpa Pembulatan', labelEn: 'No Rounding' },
  { id: 'nearest_100', labelId: 'Bulatkan ke Rp 100 terdekat', labelEn: 'Nearest Rp 100' },
  { id: 'nearest_500', labelId: 'Bulatkan ke Rp 500 terdekat', labelEn: 'Nearest Rp 500' },
];

export const SETTINGS_FIELD_ID_MAPS = {
  profile: {
    profileName: 'settings-profile-name',
    profilePhone: 'settings-profile-phone',
    profileAddress: 'settings-profile-address',
  },
  pos_receipt: {
    posOpeningCash: 'settings-pos-opening-cash',
    discountMaxPercent: 'settings-discount-max-pct',
    receiptFooterNote: 'settings-receipt-footer-note',
  },
  tax_finance: {
    dailyRevenueTarget: 'settings-book-monthly-target',
    monthlyRevenueTarget: 'settings-book-monthly-target',
    netMarginTargetPct: 'settings-book-margin-target',
  },
  hardware_alerts: {
    printerName: 'settings-hw-printer-name',
    printerIp: 'settings-hw-printer-ip',
  },
  system_backup: {
    ownerName: 'settings-owner-name',
    ownerEmail: 'settings-owner-email',
    ownerRole: 'settings-owner-role',
  },
};

export const INITIAL_OUTLET_SETTINGS = {
  profile: {
    code: '',
    name: 'PumpkinutFood Khas Cepu',
    displayName: 'PumpkinutFood Khas Cepu',
    shortName: 'Khas Cepu',
    category: 'traditional_snacks',
    operationalStatus: 'open',
    phone: '0812-8899-2341',
    email: 'kasir.cepu@pumpkinutfood.id',
    instagram: '@pumpkinutfood.cepu',
    openingHoursText: '',
    address: 'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah',
    city: 'Kabupaten Blora',
    postalCode: '58315',
    timezone: 'Asia/Jakarta',
  },
  operatingHours: {
    mon: { enabled: true, openTime: '07:00', closeTime: '22:00' },
    tue: { enabled: true, openTime: '07:00', closeTime: '22:00' },
    wed: { enabled: true, openTime: '07:00', closeTime: '22:00' },
    thu: { enabled: true, openTime: '07:00', closeTime: '22:00' },
    fri: { enabled: true, openTime: '07:00', closeTime: '22:00' },
    sat: { enabled: true, openTime: '07:00', closeTime: '22:00' },
    sun: { enabled: true, openTime: '07:00', closeTime: '22:00' },
  },
  pos: {
    drawers: ['Laci #01', 'Laci #02'],
    defaultOpeningCash: 500000,
    stationBadgeId: 'KASIR AKTIF #01',
    stationBadgeEn: 'ACTIVE CASHIER #01',
    requirePinForVoid: true,
    requireVoidReason: true,
    autoDeductRecipeStock: true,
  },
  discountEnabled: true,
  allowCashierManualDiscount: true,
  cashierMaxDiscountPercent: 20,
  discount: {
    enabled: true,
    discountEnabled: true,
    defaultType: 'percent',
    defaultValue: 0,
    allowCashierManual: true,
    allowCashierManualDiscount: true,
    cashierMaxPercent: 20,
    cashierMaxDiscountPercent: 20,
    cashierMaxAmount: 0,
    presets: [],
  },
  receipt: {
    paperWidth: '80mm',
    autoPrintOnSave: false,
    invoicePrefix: 'INV',
    expensePrefix: 'EXP',
    showLogo: true,
    showAddressAndPhone: true,
    showCashierName: true,
    showSocialHandle: true,
    headerNote: '',
    footerNote:
      'Terima kasih telah berkunjung ke Pumpkinut Khas Cepu. Simpan struk ini sebagai bukti transaksi.',
  },
  bookkeeping: {
    monthlyRevenueTarget: 8000000,
    dailyRevenueTarget: 8000000,
    netMarginTargetPct: 32,
    lowStockThresholdPct: 10,
    closingDayOfMonth: 28,
    shuReservePct: 30,
    shuDistributionPct: 70,
  },
  hardware: {
    printerName: 'Epson TM-T82X Thermal',
    printerConnection: 'usb',
    printerIp: '192.168.1.120',
    autoCutPaper: true,
    openDrawerOnCash: true,
  },
  notifications: {
    soundEnabled: true,
    newTransaction: true,
    lowStock: true,
    bankSettlement: true,
  },
  owner: {
    name: 'Owner Toko',
    initials: 'OT',
    roleId: 'Pemilik Toko',
    roleEn: 'Store Owner',
    email: '',
    phone: '',
  },
  system: {
    lang: 'ID',
    darkMode: false,
    currencyWithSpace: true,
  },
  updatedAt: '2026-11-19T08:00:00+07:00',
  updatedBy: 'System',
};

export const OUTLET_SETTINGS_COPY = {
  ID: {
    breadcrumbParent: 'AKUN & SISTEM',
    breadcrumbCurrent: 'PENGATURAN TOKO',
    pageTitle: 'Pengaturan Toko',
    pageSubtitle: 'Atur profil toko, kasir, target usaha, dan preferensi aplikasi.',
    unsavedBannerText: 'Ada perubahan yang belum disimpan pada bagian ini.',
    discardBtn: 'Batalkan Perubahan',
    saveSectionBtn: 'Simpan Pengaturan',
    savingBtn: 'Menyimpan...',
    errorSummaryTitle: 'Periksa kembali beberapa kolom berikut sebelum menyimpan:',
    loadingLabel: 'Memuat pengaturan toko...',
    errorTitle: 'Gagal memuat konfigurasi toko',
    errorDesc:
      'Terjadi gangguan saat membaca preferensi lokal toko. Muat ulang untuk melanjutkan.',
    retryBtn: 'Muat Ulang Pengaturan',
    emptyTitle: 'Konfigurasi toko belum diterapkan',
    emptyDesc:
      'Mode Simulasi Kosong sedang aktif. Terapkan konfigurasi standar PumpkinutFood Khas Cepu atau isi pengaturan baru dari awal.',
    applyBaselineBtn: 'Terapkan Standar Khas Cepu',
    startFreshBtn: 'Mulai Isi Manual',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: '© 2026. Pengaturan Operasional Toko Khas Cepu.',
    footerGuide: 'Panduan Pengaturan Toko',
    footerPrivacy: 'Privasi & Penyimpanan Lokal',
    closeBtn: 'Tutup',
  },
  EN: {
    breadcrumbParent: 'ACCOUNT & SYSTEM',
    breadcrumbCurrent: 'STORE SETTINGS',
    pageTitle: 'Store Settings',
    pageSubtitle: 'Configure store profile, POS, targets, and app preferences.',
    unsavedBannerText: 'You have unsaved changes in this section.',
    discardBtn: 'Discard Changes',
    saveSectionBtn: 'Save Settings',
    savingBtn: 'Saving...',
    errorSummaryTitle: 'Review the fields below before saving:',
    loadingLabel: 'Loading store settings...',
    errorTitle: 'Unable to load store configuration',
    errorDesc:
      'A temporary issue occurred while reading local store preferences. Retry to continue.',
    retryBtn: 'Reload Settings',
    emptyTitle: 'Store configuration not applied yet',
    emptyDesc:
      'Empty Simulation Mode is active. Apply the Khas Cepu Store baseline or configure settings manually.',
    applyBaselineBtn: 'Apply Khas Cepu Baseline',
    startFreshBtn: 'Configure Manually',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: '© 2026. Khas Cepu Store Operations Config.',
    footerGuide: 'Store Settings Guide',
    footerPrivacy: 'Privacy & Local Storage',
    closeBtn: 'Close',
  },
};
