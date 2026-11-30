export const REVIEW_API_ENDPOINTS = {
  LIST: '/api/v1/reviews',
  IMPORT: '/api/v1/reviews/import',
  DETAIL: '/api/v1/reviews/:id',
  UPDATE: '/api/v1/reviews/:id',
  SUMMARY: '/api/v1/reviews/summary',
  ANALYZE_SENTIMENT: '/api/v1/reviews/:id/analyze',
  GET_SENTIMENT: '/api/v1/reviews/:id/sentiment',
  SENTIMENT_ANALYTICS: '/api/v1/reviews/analytics/sentiment',
  CHANNEL_ANALYTICS: '/api/v1/reviews/analytics/channels',
  PRODUCT_ANALYTICS: '/api/v1/reviews/analytics/products',
  CREATE_RESPONSE: '/api/v1/reviews/:id/responses',
  GET_RESPONSES: '/api/v1/reviews/:id/responses',
  UPDATE_RESPONSE: '/api/v1/reviews/responses/:responseId',
  INTEGRATIONS_LIST: '/api/v1/review-integrations',
  INTEGRATIONS_CREATE: '/api/v1/review-integrations',
  INTEGRATIONS_DETAIL: '/api/v1/review-integrations/:id',
  INTEGRATIONS_UPDATE: '/api/v1/review-integrations/:id',
  INTEGRATIONS_TEST: '/api/v1/review-integrations/:id/test',
  INTEGRATIONS_SYNC: '/api/v1/review-integrations/:id/sync',
  WEBHOOK_INGEST: '/api/v1/webhooks/reviews/:platform',
  WEBHOOK_LOGS: '/api/v1/webhooks/logs',
  WEBHOOK_STATUS: '/api/v1/webhooks/status',
  COMPLAINTS_LIST: '/api/v1/complaints',
  COMPLAINTS_CREATE: '/api/v1/complaints',
  COMPLAINTS_UPDATE: '/api/v1/complaints/:id',
  COMPLAINTS_ASSIGN: '/api/v1/complaints/:id/assign',
  COMPLAINTS_RESOLVE: '/api/v1/complaints/:id/resolve',
  EXPORT: '/api/v1/reviews/export',
};

// Extensible channel registry: adding a new marketplace only requires registering metadata here.
export const REVIEW_PLATFORMS = [
  {
    id: 'google_maps',
    label: 'Google Maps',
    shortLabel: 'Google Maps',
    showAsPrimaryTab: true,
    iconKey: 'map_pin',
    badgeTone: 'sky',
    ratingScale: 5,
    supportsOfficialReplyApi: false,
    connectionModeDefault: 'official_api',
    requirementsId:
      'Memerlukan akun Google Business Profile terverifikasi, OAuth2 scope business.manage di backend, serta Location ID gerai.',
    requirementsEn:
      'Requires a verified Google Business Profile account, backend OAuth2 business.manage scope, and outlet Location ID.',
    expectedEvents: ['review.created', 'review.updated'],
    sampleWebhookPath: '/api/v1/webhooks/reviews/google_maps',
  },
  {
    id: 'gofood',
    label: 'GoFood',
    shortLabel: 'GoFood',
    showAsPrimaryTab: true,
    iconKey: 'utensils',
    badgeTone: 'rose',
    ratingScale: 5,
    supportsOfficialReplyApi: false,
    connectionModeDefault: 'webhook',
    requirementsId:
      'Memerlukan akses GoBiz Merchant Partner API atau webhook feedback pesanan resmi yang ditandatangani backend.',
    requirementsEn:
      'Requires GoBiz Merchant Partner API authorization or signed official order feedback webhooks via backend.',
    expectedEvents: ['order.review.submitted', 'merchant.feedback.created'],
    sampleWebhookPath: '/api/v1/webhooks/reviews/gofood',
  },
  {
    id: 'grabfood',
    label: 'GrabFood',
    shortLabel: 'GrabFood',
    showAsPrimaryTab: true,
    iconKey: 'bike',
    badgeTone: 'emerald',
    ratingScale: 5,
    supportsOfficialReplyApi: false,
    connectionModeDefault: 'webhook',
    requirementsId:
      'Memerlukan kredensial GrabMerchant API / Partner Webhook dengan verifikasi HMAC signature di server.',
    requirementsEn:
      'Requires GrabMerchant API / Partner Webhook credentials with server-side HMAC signature verification.',
    expectedEvents: ['grabfood.review.created', 'grabfood.order.rated'],
    sampleWebhookPath: '/api/v1/webhooks/reviews/grabfood',
  },
  {
    id: 'shopeefood',
    label: 'ShopeeFood',
    shortLabel: 'ShopeeFood',
    showAsPrimaryTab: true,
    iconKey: 'shopping_bag',
    badgeTone: 'orange',
    ratingScale: 5,
    supportsOfficialReplyApi: false,
    connectionModeDefault: 'manual_import',
    requirementsId:
      'Gunakan ekspor CSV resmi dari Shopee Partner Merchant Portal apabila webhook mitra langsung belum aktif untuk gerai Anda.',
    requirementsEn:
      'Use official CSV export from Shopee Partner Merchant Portal until direct partner webhook access is provisioned.',
    expectedEvents: ['shopeefood.rating.synced', 'manual.csv.import'],
    sampleWebhookPath: '/api/v1/webhooks/reviews/shopeefood',
  },
  {
    id: 'manual_import',
    label: 'Manual / Impor',
    shortLabel: 'Manual',
    showAsPrimaryTab: false,
    iconKey: 'file_up',
    badgeTone: 'slate',
    ratingScale: 5,
    supportsOfficialReplyApi: false,
    connectionModeDefault: 'manual_import',
    requirementsId:
      'Masukan manual oleh staf gerai atau unggah file CSV rekap ulasan resmi dari dashboard merchant.',
    requirementsEn:
      'Manual staff entry or official CSV upload exported from merchant portals.',
    expectedEvents: ['manual.review.created', 'manual.csv.import'],
    sampleWebhookPath: '/api/v1/reviews/import',
  },
  {
    id: 'custom_webhook',
    label: 'Custom Webhook',
    shortLabel: 'Webhook',
    showAsPrimaryTab: false,
    iconKey: 'webhook',
    badgeTone: 'indigo',
    ratingScale: 5,
    supportsOfficialReplyApi: false,
    connectionModeDefault: 'webhook',
    requirementsId:
      'Endpoint HTTPS backend wajib memvalidasi header X-Pumpkin-Signature dan idempotency key (platform + externalReviewId).',
    requirementsEn:
      'Backend HTTPS endpoint must verify X-Pumpkin-Signature and idempotency key (platform + externalReviewId).',
    expectedEvents: ['review.ingested', 'review.updated'],
    sampleWebhookPath: '/api/v1/webhooks/reviews/custom_webhook',
  },
];

export const RESPONSE_TEMPLATES = [
  {
    id: 'positive',
    labelId: 'Ulasan Positif',
    labelEn: 'Positive Review',
    textId:
      'Terima kasih banyak atas ulasannya! Kami senang Anda menikmati produk PumpkinutFood. Kami tunggu kunjungan berikutnya.',
    textEn:
      'Thank you so much for your review! We are glad you enjoyed PumpkinutFood products and look forward to serving you again.',
  },
  {
    id: 'neutral',
    labelId: 'Ulasan Netral',
    labelEn: 'Neutral Review',
    textId:
      'Terima kasih atas masukan yang diberikan. Masukan Anda sangat berarti bagi kami untuk terus meningkatkan kualitas produk dan pelayanan.',
    textEn:
      'Thank you for sharing your feedback. Your input helps us keep improving our product quality and outlet service.',
  },
  {
    id: 'negative',
    labelId: 'Ulasan Negatif',
    labelEn: 'Negative Review',
    textId:
      'Terima kasih telah menyampaikan pengalaman Anda. Mohon maaf atas ketidaknyamanan yang terjadi. Kami akan mengevaluasi hal tersebut agar pelayanan kami dapat menjadi lebih baik.',
    textEn:
      'Thank you for letting us know about your experience. We sincerely apologize for the inconvenience and are reviewing this internally so our service improves.',
  },
  {
    id: 'delivery',
    labelId: 'Keluhan Pengiriman',
    labelEn: 'Delivery Complaint',
    textId:
      'Terima kasih sudah memberikan masukan. Mohon maaf atas kendala pengiriman yang dialami. Kami akan mengevaluasi proses pengemasan dan pengiriman agar pengalaman berikutnya lebih baik.',
    textEn:
      'Thank you for your feedback. We apologize for the delivery issue you experienced and are reviewing our packaging and dispatch process to improve future orders.',
  },
];

export const SENTIMENT_TOPICS = [
  { id: 'rasa', labelId: 'Kualitas Rasa', labelEn: 'Taste Quality' },
  { id: 'tekstur', labelId: 'Tekstur Makanan', labelEn: 'Food Texture' },
  { id: 'harga', labelId: 'Harga', labelEn: 'Pricing' },
  { id: 'kebersihan', labelId: 'Kebersihan', labelEn: 'Cleanliness' },
  { id: 'pelayanan', labelId: 'Pelayanan Kasir', labelEn: 'Cashier Service' },
  { id: 'kecepatan', labelId: 'Kecepatan Penyajian', labelEn: 'Serving Speed' },
  { id: 'pengiriman', labelId: 'Pengiriman', labelEn: 'Delivery' },
  { id: 'kemasan', labelId: 'Kemasan', labelEn: 'Packaging' },
  { id: 'ketersediaan_menu', labelId: 'Ketersediaan Menu', labelEn: 'Menu Availability' },
  { id: 'kepuasan_keseluruhan', labelId: 'Kepuasan Keseluruhan', labelEn: 'Overall Satisfaction' },
];

export const COMPLAINT_CATEGORIES = [
  { id: 'kualitas_produk', labelId: 'Kualitas Produk', labelEn: 'Product Quality' },
  { id: 'rasa_makanan', labelId: 'Rasa Makanan', labelEn: 'Food Taste' },
  { id: 'keterlambatan_pesanan', labelId: 'Keterlambatan Pesanan', labelEn: 'Order Delay' },
  { id: 'kesalahan_pesanan', labelId: 'Kesalahan Pesanan', labelEn: 'Wrong Order Item' },
  { id: 'kemasan', labelId: 'Kemasan & Kelengkapan', labelEn: 'Packaging & Utensils' },
  { id: 'pelayanan', labelId: 'Pelayanan', labelEn: 'Staff Service' },
  { id: 'kebersihan', labelId: 'Kebersihan', labelEn: 'Hygiene & Cleanliness' },
  { id: 'pembayaran', labelId: 'Pembayaran / Nota', labelEn: 'Payment / Receipt' },
  { id: 'lainnya', labelId: 'Lainnya', labelEn: 'Other' },
];

export const COMPLAINT_PRIORITIES = [
  { id: 'low', labelId: 'Rendah', labelEn: 'Low' },
  { id: 'medium', labelId: 'Sedang', labelEn: 'Medium' },
  { id: 'high', labelId: 'Tinggi', labelEn: 'High' },
  { id: 'critical', labelId: 'Kritis', labelEn: 'Critical' },
];

export const COMPLAINT_STATUSES = [
  { id: 'new', labelId: 'Baru', labelEn: 'New' },
  { id: 'in_progress', labelId: 'Sedang Ditangani', labelEn: 'In Progress' },
  { id: 'awaiting_customer', labelId: 'Menunggu Pelanggan', labelEn: 'Awaiting Customer' },
  { id: 'awaiting_supervisor', labelId: 'Menunggu Supervisor', labelEn: 'Awaiting Supervisor' },
  { id: 'resolved', labelId: 'Selesai', labelEn: 'Resolved' },
];

export const COMPLAINT_SOP_CONTENT = {
  quickStepsId: [
    'Respons ramah dan klarifikasi sopan maksimal 15 menit jika ulasan diterima saat jam operasional dan sistem pemantauan aktif.',
    'Cocokkan nomor nota kasir, waktu pesanan, dan jam shift petugas bila referensi transaksi tersedia.',
    'Tawarkan solusi sesuai kebijakan gerai setelah disetujui supervisor (tanpa menjanjikan kompensasi atau voucher otomatis).',
    'Catat detail keluhan pada tiket komplain untuk evaluasi dapur, kasir, atau pengemasan.',
    'Eskalasikan komplain prioritas Tinggi/Kritis kepada Supervisor atau Owner Toko.',
    'Pastikan tindak lanjut dan verifikasi penyelesaian tercatat sebelum menutup tiket.',
  ],
  quickStepsEn: [
    'Respond politely within 15 minutes during active operating hours when monitoring is enabled.',
    'Verify cashier receipt number, order time, and active shift staff whenever transaction data is linked.',
    'Offer resolutions aligned with outlet policy and supervisor approval (never promise automatic vouchers or refunds).',
    'Log the complaint details in the tracker for kitchen, cashier, or packaging evaluation.',
    'Escalate High or Critical complaints promptly to the Outlet Supervisor or Owner.',
    'Document resolution notes and verification before marking any complaint closed.',
  ],
  classificationsId: [
    {
      level: 'Prioritas Rendah / Sedang',
      criteria: 'Saran variasi menu, kelengkapan alat makan, atau antrean jam sibuk tanpa kerugian material.',
      sla: 'Klarifikasi awal <= 60 menit; tindak lanjut oleh Kasir / Shift Lead.',
    },
    {
      level: 'Prioritas Tinggi',
      criteria: 'Kesalahan item pesanan, kemasan rusak saat pengiriman, atau keterlambatan > 30 menit.',
      sla: 'Respons awal <= 15 menit saat jam operasional; wajib verifikasi nota oleh Supervisor.',
    },
    {
      level: 'Prioritas Kritis',
      criteria: 'Isu keamanan pangan, kebersihan serius, atau selisih tagihan pembayaran.',
      sla: 'Eskalasi langsung ke Owner / Manager Gerai <= 15 menit; dokumentasi foto & audit batch.',
    },
  ],
  classificationsEn: [
    {
      level: 'Low / Medium Priority',
      criteria: 'Menu suggestions, missing utensils, or peak-hour wait feedback without material loss.',
      sla: 'Initial reply <= 60 mins; handled by Cashier or Shift Lead.',
    },
    {
      level: 'High Priority',
      criteria: 'Wrong order item, damaged delivery packaging, or delay over 30 minutes.',
      sla: 'Initial reply <= 15 mins during operating hours; receipt verified by Supervisor.',
    },
    {
      level: 'Critical Priority',
      criteria: 'Food safety concern, serious hygiene issue, or payment discrepancy.',
      sla: 'Immediate escalation to Outlet Owner / Manager <= 15 mins with batch audit.',
    },
  ],
};

// Demo dataset for local preview until live platform webhook and Gen AI backend endpoints are connected.
export const INITIAL_REVIEWS = [];

export const INITIAL_INTEGRATIONS = [
  {
    id: 'INT-GMAPS-01',
    name: 'Google Business Profile Khas Cepu',
    platform: 'google_maps',
    connectionMode: 'official_api',
    webhookUrl: 'https://api.pumpkinit.com/v1/webhooks/reviews/google_maps',
    status: 'simulated',
    authStatus: 'simulasi_lokal',
    isActive: true,
    hasSecretConfigured: true,
    secretLast4: '9a2f',
    lastSyncedAt: '2026-11-19T18:10:00+07:00',
    receivedCount: 8,
    failedCount: 0,
    lastLatencyMs: 142,
    lastErrorSafe: null,
  },
  {
    id: 'INT-GOFOOD-01',
    name: 'GoFood Merchant Webhook (Khas Cepu)',
    platform: 'gofood',
    connectionMode: 'webhook',
    webhookUrl: 'https://api.pumpkinit.com/v1/webhooks/reviews/gofood',
    status: 'simulated',
    authStatus: 'simulasi_lokal',
    isActive: true,
    hasSecretConfigured: true,
    secretLast4: '4c81',
    lastSyncedAt: '2026-11-19T18:05:00+07:00',
    receivedCount: 6,
    failedCount: 0,
    lastLatencyMs: 168,
    lastErrorSafe: null,
  },
  {
    id: 'INT-GRAB-01',
    name: 'GrabFood Partner Webhook (Khas Cepu)',
    platform: 'grabfood',
    connectionMode: 'webhook',
    webhookUrl: 'https://api.pumpkinit.com/v1/webhooks/reviews/grabfood',
    status: 'simulated',
    authStatus: 'simulasi_lokal',
    isActive: true,
    hasSecretConfigured: true,
    secretLast4: '7d13',
    lastSyncedAt: '2026-11-19T17:58:00+07:00',
    receivedCount: 5,
    failedCount: 1,
    lastLatencyMs: 194,
    lastErrorSafe: '1 event spam ditahan oleh validasi skema.',
  },
  {
    id: 'INT-SPF-01',
    name: 'ShopeeFood Rekap CSV / Partner',
    platform: 'shopeefood',
    connectionMode: 'manual_import',
    webhookUrl: 'https://api.pumpkinit.com/v1/webhooks/reviews/shopeefood',
    status: 'manual_import',
    authStatus: 'manual_csv',
    isActive: true,
    hasSecretConfigured: false,
    secretLast4: null,
    lastSyncedAt: '2026-11-18T16:12:00+07:00',
    receivedCount: 4,
    failedCount: 0,
    lastLatencyMs: null,
    lastErrorSafe: null,
  },
];

export const INITIAL_WEBHOOK_LOGS = [];

export const INITIAL_COMPLAINTS = [];

export const REVIEW_COPY = {
  ID: {
    breadcrumbParent: 'MENU UTAMA',
    breadcrumbCurrent: 'ULASAN PELANGGAN',
    pageTitle: 'Ulasan Pelanggan',
    pageSubtitle: 'Pantau rating, sentimen, dan balasan ulasan gerai.',
    exportExcelBtn: 'Unduh Excel',
    addIntegrationBtn: 'Tambah Integrasi',
    importManualBtn: 'Input Manual',
    kpiTotalTitle: 'Total Ulasan',
    kpiRatingTitle: 'Rating Toko',
    kpiSentimentTitle: 'Sentimen Positif',
    kpiWebhookTitle: 'Status Kanal',
    searchPlaceholder: 'Cari pengulas, menu, atau isi ulasan...',
    resetFilter: 'Reset',
    tableTitle: 'Daftar Ulasan',
    totalDataSuffix: 'ulasan',
    webhookRightTitle: 'Status Webhook & Sinkronisasi',
    testSyncBtn: 'Uji Sinkronisasi',
    highlightsTitle: 'Menu Paling Disukai',
    satisfactionTargetLabel: 'Target Kepuasan',
    sopTitle: 'Komplain & SOP Penanganan',
    sopDesc: 'Tindak lanjuti ulasan di bawah bintang 4.',
    sopButton: 'Kelola Komplain & SOP',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: 'Â© 2026. Khusus Mitra UMKM Kuliner Indonesia.',
    footerGuide: 'Panduan Kasir',
    footerTax: 'Bantuan Pajak UMKM',
    footerPrivacy: 'Privasi Data',
    closeBtn: 'Tutup',
  },
  EN: {
    breadcrumbParent: 'MAIN MENU',
    breadcrumbCurrent: 'CUSTOMER REVIEWS',
    pageTitle: 'Customer Reviews',
    pageSubtitle: 'Track ratings, sentiment, and customer replies.',
    exportExcelBtn: 'Export Excel',
    addIntegrationBtn: 'Add Integration',
    importManualBtn: 'Manual Entry',
    kpiTotalTitle: 'Total Reviews',
    kpiRatingTitle: 'Store Rating',
    kpiSentimentTitle: 'Positive Sentiment',
    kpiWebhookTitle: 'Channel Status',
    searchPlaceholder: 'Search reviewer, menu, or comment...',
    resetFilter: 'Reset',
    tableTitle: 'Customer Reviews',
    totalDataSuffix: 'reviews',
    webhookRightTitle: 'Webhook & Sync Status',
    testSyncBtn: 'Test Sync',
    highlightsTitle: 'Top Rated Menus',
    satisfactionTargetLabel: 'Satisfaction Target',
    sopTitle: 'Complaints & SOP',
    sopDesc: 'Follow up on ratings below 4 stars.',
    sopButton: 'Manage Complaints & SOP',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: 'Â© 2026. Built for Indonesian Culinary SMEs.',
    footerGuide: 'Cashier Guide',
    footerTax: 'SME Tax Support',
    footerPrivacy: 'Data Privacy',
    closeBtn: 'Close',
  },
};
