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
    labelId: 'Profil & Jam Operasional',
    labelEn: 'Profile & Hours',
    descId: 'Identitas gerai, status buka, kontak, alamat Cepu, dan jam layanan.',
    descEn: 'Outlet identity, open status, contact, address, and operating schedule.',
  },
  {
    id: 'pos_receipt',
    icon: 'Receipt',
    labelId: 'Kasir & Struk Thermal',
    labelEn: 'POS & Thermal Receipt',
    descId: 'Laci kasir, modal awal shift, kebijakan void, dan tata letak struk.',
    descEn: 'Cash drawers, default opening float, void policy, and receipt layout.',
  },
  {
    id: 'tax_finance',
    icon: 'Percent',
    labelId: 'Pajak & Pembukuan',
    labelEn: 'Tax & Bookkeeping',
    descId: 'Skema PB1/UMKM, service charge, target harian, dan rasio alokasi SHU.',
    descEn: 'PB1/SME tax scheme, service charge, daily targets, and SHU reserve split.',
  },
  {
    id: 'hardware_alerts',
    icon: 'Bell',
    labelId: 'Perangkat & Notifikasi',
    labelEn: 'Hardware & Alerts',
    descId: 'Printer struk, Soundbox QRIS 4G, dan pengingat operasional otomatis.',
    descEn: 'Thermal printer, 4G QRIS Soundbox, and automated operational alerts.',
  },
  {
    id: 'system_backup',
    icon: 'SlidersHorizontal',
    labelId: 'Akun, Tampilan & Backup',
    labelEn: 'Account, UI & Backup',
    descId: 'Profil owner, tema terang/gelap, bahasa, ekspor JSON, dan riwayat ubah.',
    descEn: 'Owner profile, light/dark theme, language, JSON backup, and audit log.',
  },
];

export const OPERATIONAL_STATUS_OPTIONS = [
  {
    id: 'open',
    labelId: 'Buka Normal',
    labelEn: 'Open Normally',
    badgeId: 'Gerai Buka',
    badgeEn: 'Open',
    descId: 'Menerima penjualan kasir langsung, takeaway, dan pesanan online.',
    descEn: 'Accepting counter POS sales, takeaway, and online delivery orders.',
  },
  {
    id: 'preorder_only',
    labelId: 'Pre-Order Saja',
    labelEn: 'Pre-Order Only',
    badgeId: 'Mode Pre-Order',
    badgeEn: 'Pre-Order Mode',
    descId: 'Produksi fokus pada pesanan hamper B2B dan pre-order terjadwal.',
    descEn: 'Production focused on B2B hampers and scheduled pre-orders.',
  },
  {
    id: 'temp_closed',
    labelId: 'Tutup Sementara',
    labelEn: 'Temporarily Closed',
    badgeId: 'Tutup Sementara',
    badgeEn: 'Temp Closed',
    descId: 'Gerai non-operasional sementara untuk perawatan alat atau libur resmi.',
    descEn: 'Outlet paused temporarily for equipment maintenance or holiday.',
  },
];

export const BUSINESS_CATEGORY_OPTIONS = [
  { id: 'bakery_coffee', labelId: 'Bakery, Pastry & Kedai Kopi', labelEn: 'Bakery, Pastry & Coffee Shop' },
  { id: 'culinary_store', labelId: 'Pusat Oleh-Oleh Kuliner', labelEn: 'Culinary Souvenir Store' },
  { id: 'cafe_resto', labelId: 'Kafe & Restoran Kasual', labelEn: 'Casual Cafe & Restaurant' },
  { id: 'central_kitchen', labelId: 'Dapur Produksi & Catering B2B', labelEn: 'Central Kitchen & B2B Catering' },
];

export const WEEKDAY_KEYS = [
  { key: 'mon', labelId: 'Senin', labelEn: 'Monday' },
  { key: 'tue', labelId: 'Selasa', labelEn: 'Tuesday' },
  { key: 'wed', labelId: 'Rabu', labelEn: 'Wednesday' },
  { key: 'thu', labelId: 'Kamis', labelEn: 'Thursday' },
  { key: 'fri', labelId: 'Jumat', labelEn: 'Friday' },
  { key: 'sat', labelId: 'Sabtu', labelEn: 'Saturday' },
  { key: 'sun', labelId: 'Minggu', labelEn: 'Sunday' },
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

export const TIMEZONE_OPTIONS = [
  { id: 'Asia/Jakarta', labelId: 'WIB (Asia/Jakarta, UTC+7)', labelEn: 'WIB (Asia/Jakarta, UTC+7)' },
  { id: 'Asia/Makassar', labelId: 'WITA (Asia/Makassar, UTC+8)', labelEn: 'WITA (Asia/Makassar, UTC+8)' },
  { id: 'Asia/Jayapura', labelId: 'WIT (Asia/Jayapura, UTC+9)', labelEn: 'WIT (Asia/Jayapura, UTC+9)' },
];

export const SESSION_TIMEOUT_OPTIONS = [
  { value: 15, labelId: '15 menit tidak aktif', labelEn: '15 minutes idle' },
  { value: 30, labelId: '30 menit tidak aktif', labelEn: '30 minutes idle' },
  { value: 60, labelId: '60 menit tidak aktif', labelEn: '60 minutes idle' },
  { value: 120, labelId: '120 menit tidak aktif', labelEn: '120 minutes idle' },
];

export const SETTINGS_FIELD_ID_MAPS = {
  profile: {
    profileName: 'settings-profile-name',
    profileDisplayName: 'settings-profile-display-name',
    profileCode: 'settings-profile-code',
    profilePhone: 'settings-profile-phone',
    profileEmail: 'settings-profile-email',
    profileAddress: 'settings-profile-address',
    profilePostalCode: 'settings-profile-postal',
    hours_mon: 'settings-hours-mon-open',
    hours_tue: 'settings-hours-tue-open',
    hours_wed: 'settings-hours-wed-open',
    hours_thu: 'settings-hours-thu-open',
    hours_fri: 'settings-hours-fri-open',
    hours_sat: 'settings-hours-sat-open',
    hours_sun: 'settings-hours-sun-open',
  },
  pos_receipt: {
    posDrawers: 'settings-pos-new-drawer',
    posOpeningCash: 'settings-pos-opening-cash',
    posShiftCloseTime: 'settings-pos-shift-close',
    posVarianceThreshold: 'settings-pos-variance-threshold',
    receiptInvoicePrefix: 'settings-receipt-inv-prefix',
    receiptExpensePrefix: 'settings-receipt-exp-prefix',
    receiptFooterNote: 'settings-receipt-footer-note',
  },
  tax_finance: {
    taxNameId: 'settings-tax-name',
    ratePct: 'settings-tax-rate',
    dueDayOfMonth: 'settings-tax-due-day',
    serviceChargePct: 'settings-tax-service-charge',
    dailyRevenueTarget: 'settings-book-daily-target',
    netMarginTargetPct: 'settings-book-margin-target',
    lowStockThresholdPct: 'settings-book-low-stock',
    closingDayOfMonth: 'settings-book-closing-day',
    shuSplit: 'settings-book-shu-reserve',
  },
  hardware_alerts: {
    printerName: 'settings-hw-printer-name',
    printerIp: 'settings-hw-printer-ip',
    summaryTarget: 'settings-notif-summary-target',
  },
  system_backup: {
    ownerName: 'settings-owner-name',
    ownerEmail: 'settings-owner-email',
    ownerRole: 'settings-owner-role',
  },
};

export const INITIAL_OUTLET_SETTINGS = {
  profile: {
    id: 'OUTLET-001',
    code: 'CPU-01',
    name: 'Gerai Produksi Khas Cepu',
    displayName: 'PumpkinItuFood Khas Cepu',
    shortName: 'Khas Cepu',
    category: 'bakery_coffee',
    operationalStatus: 'open',
    phone: '0812-8899-2341',
    email: 'kasir.cepu@pumpkinutfood.id',
    instagram: '@pumpkinutfood.cepu',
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
    shiftCloseTime: '21:00',
    stationBadgeId: 'KASIR AKTIF #01',
    stationBadgeEn: 'ACTIVE CASHIER #01',
    opnameVarianceThreshold: 10000,
    requirePinForVoid: true,
    requireVoidReason: true,
    autoDeductRecipeStock: true,
  },
  receipt: {
    paperWidth: '80mm',
    autoPrintOnSave: false,
    invoicePrefix: 'INV',
    expensePrefix: 'EXP',
    showLogo: true,
    showAddressAndPhone: true,
    showCashierName: true,
    showTaxLine: true,
    showSocialHandle: true,
    headerNote: 'Oleh-Oleh Labu Madu & Kopi Khas Cepu',
    footerNote:
      'Terima kasih telah berkunjung ke Pumpkinut Khas Cepu. Simpan struk ini sebagai bukti transaksi.',
  },
  taxExtras: {
    taxMode: 'exclusive',
    serviceChargePct: 0,
    roundingMode: 'none',
  },
  bookkeeping: {
    dailyRevenueTarget: 8000000,
    netMarginTargetPct: 32,
    lowStockThresholdPct: 20,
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
    newTransaction: true,
    lowStock: true,
    qrisSettlement: true,
    taxDueReminder: true,
    taxReminderDaysBefore: 3,
    opnameVariance: true,
    lowRatingReview: true,
    dailyClosingSummary: true,
    summaryChannel: 'whatsapp',
    summaryTarget: '0812-8899-2341',
  },
  owner: {
    name: 'Arif Yuridul Firdaus',
    initials: 'AY',
    roleId: 'Owner Gerai',
    roleEn: 'Outlet Owner',
    email: 'arif.firdaus@pumpkinutfood.id',
    phone: '0812-8899-2341',
  },
  system: {
    lang: 'ID',
    darkMode: false,
    currencyWithSpace: true,
    sessionIdleTimeoutMin: 30,
  },
  updatedAt: '2026-11-19T08:00:00+07:00',
  updatedBy: 'Arif Yuridul Firdaus',
};

export const OUTLET_SETTINGS_COPY = {
  ID: {
    breadcrumbParent: 'AKUN & SISTEM',
    breadcrumbCurrent: 'PENGATURAN GERAI',
    pageTitle: 'Pengaturan Gerai & Preferensi Sistem',
    pageSubtitle:
      'Kelola identitas Gerai Produksi Khas Cepu, aturan kasir dan struk thermal, pajak PB1, perangkat pendukung, serta cadangan konfigurasi lokal.',
    unsavedBannerText: 'Ada perubahan yang belum disimpan pada bagian ini.',
    discardBtn: 'Batalkan Perubahan',
    saveSectionBtn: 'Simpan Pengaturan',
    savingBtn: 'Menyimpan...',
    errorSummaryTitle: 'Periksa kembali beberapa kolom berikut sebelum menyimpan:',
    loadingLabel: 'Memuat pengaturan gerai...',
    errorTitle: 'Gagal memuat konfigurasi gerai',
    errorDesc:
      'Terjadi gangguan saat membaca preferensi lokal gerai. Muat ulang untuk melanjutkan.',
    retryBtn: 'Muat Ulang Pengaturan',
    emptyTitle: 'Konfigurasi gerai belum diterapkan',
    emptyDesc:
      'Mode Simulasi Kosong sedang aktif. Terapkan konfigurasi standar Gerai Produksi Khas Cepu atau isi pengaturan baru dari awal.',
    applyBaselineBtn: 'Terapkan Standar Khas Cepu',
    startFreshBtn: 'Mulai Isi Manual',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: '© 2026. Pengaturan Operasional Gerai Khas Cepu.',
    footerGuide: 'Panduan Pengaturan Gerai',
    footerTax: 'Kepatuhan Pajak Daerah',
    footerPrivacy: 'Privasi & Penyimpanan Lokal',
    closeBtn: 'Tutup',
  },
  EN: {
    breadcrumbParent: 'ACCOUNT & SYSTEM',
    breadcrumbCurrent: 'OUTLET SETTINGS',
    pageTitle: 'Outlet Settings & System Preferences',
    pageSubtitle:
      'Configure Khas Cepu Production Outlet identity, cashier & thermal receipt rules, local PB1 tax, connected hardware, and local backup snapshots.',
    unsavedBannerText: 'You have unsaved changes in this section.',
    discardBtn: 'Discard Changes',
    saveSectionBtn: 'Save Settings',
    savingBtn: 'Saving...',
    errorSummaryTitle: 'Review the fields below before saving:',
    loadingLabel: 'Loading outlet settings...',
    errorTitle: 'Unable to load outlet configuration',
    errorDesc:
      'A temporary issue occurred while reading local outlet preferences. Retry to continue.',
    retryBtn: 'Reload Settings',
    emptyTitle: 'Outlet configuration not applied yet',
    emptyDesc:
      'Empty Simulation Mode is active. Apply the Khas Cepu Production Outlet baseline or configure settings manually.',
    applyBaselineBtn: 'Apply Khas Cepu Baseline',
    startFreshBtn: 'Configure Manually',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: '© 2026. Khas Cepu Outlet Operations Config.',
    footerGuide: 'Outlet Settings Guide',
    footerTax: 'Local Tax Compliance',
    footerPrivacy: 'Privacy & Local Storage',
    closeBtn: 'Close',
  },
};
