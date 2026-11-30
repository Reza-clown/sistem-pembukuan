export const HELP_CENTER_API_ENDPOINTS = {
  GUIDES: '/api/v1/help/guides',
  FAQS: '/api/v1/help/faqs',
  DIAGNOSTICS: '/api/v1/help/diagnostics',
  TICKETS_LIST: '/api/v1/support/tickets',
  TICKETS_CREATE: '/api/v1/support/tickets',
  TICKET_DETAIL: '/api/v1/support/tickets/:id',
  TICKET_REPLIES: '/api/v1/support/tickets/:id/replies',
  TICKET_STATUS: '/api/v1/support/tickets/:id/status',
};

export const HELP_CENTER_TABS = [
  {
    id: 'guides',
    icon: 'BookOpen',
    labelId: 'Panduan & Checklist',
    labelEn: 'Guides & Checklist',
  },
  {
    id: 'faq',
    icon: 'HelpCircle',
    labelId: 'FAQ',
    labelEn: 'FAQ',
  },
  {
    id: 'diagnostics',
    icon: 'Activity',
    labelId: 'Diagnostik',
    labelEn: 'Diagnostics',
  },
  {
    id: 'tickets',
    icon: 'Ticket',
    labelId: 'Tiket',
    labelEn: 'Tickets',
  },
  {
    id: 'shortcuts',
    icon: 'Compass',
    labelId: 'Pintasan & Kamus',
    labelEn: 'Shortcuts & Glossary',
  },
];

export const HELP_MODULE_FILTERS = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'pos', labelId: 'Kasir', labelEn: 'POS' },
  { id: 'payments', labelId: 'Bank & Kas', labelEn: 'Bank & Cash' },
  { id: 'inventory', labelId: 'Inventaris', labelEn: 'Inventory' },
  { id: 'finance', labelId: 'Laporan', labelEn: 'Reports' },
  { id: 'staff_settings', labelId: 'Akun & Pengaturan', labelEn: 'Account & Settings' },
];

export const QUICK_SEARCH_SUGGESTIONS = {
  ID: ['Void Transaksi', 'Resep & Stok', 'Target & SHU', 'Backup JSON', 'Hak Akses'],
  EN: ['Void Transaction', 'Recipes & Stock', 'Targets & SHU', 'JSON Backup', 'Access Control'],
};

export const DAILY_CLOSING_CHECKLIST = [
  {
    id: 'chk-pending-trx',
    labelId: 'Pastikan tidak ada transaksi berstatus Pending',
    labelEn: 'Verify no Pending orders remain open',
    actionLabelId: 'Riwayat Transaksi',
    actionLabelEn: 'Transactions',
    actionRoute: '/riwayat-transaksi',
  },
  {
    id: 'chk-low-stock',
    labelId: 'Cek bahan baku yang stoknya menipis',
    labelEn: 'Check low raw-material stock',
    actionLabelId: 'Inventaris',
    actionLabelEn: 'Inventory',
    actionRoute: '/menu-inventaris',
  },
  {
    id: 'chk-daily-backup',
    labelId: 'Unduh backup JSON harian tutup buku',
    labelEn: 'Download daily JSON backup file',
    actionLabelId: 'Unduh Backup',
    actionLabelEn: 'Download Backup',
    actionType: 'backup',
  },
];

export const HELP_GUIDES = [
  {
    id: 'guide-pos-shift',
    module: 'pos',
    titleId: 'Saldo Kas Awal, Laci Kasir & Struk Thermal',
    titleEn: 'Opening Cash Balance, Drawers & Thermal Receipts',
    summaryId: 'Atur daftar laci kasir aktif, modal uang kembalian awal, dan format struk 58mm atau 80mm.',
    summaryEn: 'Configure active cash drawers, opening float balance, and 58mm or 80mm receipt formatting.',
    actionLabelId: 'Buka Pengaturan Kasir & Struk',
    actionLabelEn: 'Open POS & Receipt Settings',
    actionRoute: '/pengaturan-gerai',
    actionState: { initialTab: 'pos_receipt' },
    stepsId: [
      'Buka menu Pengaturan Toko lalu pilih tab Kasir & Struk Thermal.',
      'Pastikan daftar laci kasir aktif (misalnya Laci #01 dan Laci #02) sudah sesuai meja kasir yang beroperasi.',
      'Isi Saldo Awal Kas Default (contoh: Rp 500.000) dan catatan kaki struk sesuai informasi toko.',
      'Pilih lebar kertas printer thermal (80mm Standar atau 58mm Mini) lalu periksa pratinjau struk di sisi kanan sebelum menekan Simpan Pengaturan.',
    ],
    stepsEn: [
      'Open Store Settings and select the POS & Thermal Receipt tab.',
      'Confirm the active drawer list (such as Drawer #01 and Drawer #02) matches physical counters in use.',
      'Set the Default Opening Cash Float and receipt footer copy.',
      'Choose thermal paper width (80mm Standard or 58mm Mini), check the live receipt preview, and click Save Settings.',
    ],
    noteId: 'Perubahan saldo awal dan catatan kaki struk langsung diterapkan pada struk baru di menu Catat Transaksi.',
    noteEn: 'Changes to opening float and receipt footer apply immediately to new receipts in Record Transaction.',
  },
  {
    id: 'guide-void-audit',
    module: 'pos',
    titleId: 'Membatalkan Transaksi (Void) & Memulihkan Stok Otomatis',
    titleEn: 'Voiding Transactions & Automatic Stock Reversal',
    summaryId: 'Prosedur aman pembatalan transaksi kasir yang salah input tanpa merusak jejak audit buku kas.',
    summaryEn: 'Safe procedure for voiding misentered cashier records while preserving the ledger audit trail.',
    actionLabelId: 'Buka Riwayat Transaksi',
    actionLabelEn: 'Open Transaction History',
    actionRoute: '/riwayat-transaksi',
    stepsId: [
      'Masuk ke halaman Riwayat Transaksi lalu cari nomor transaksi atau nama pelanggan di kolom pencarian.',
      'Klik baris transaksi untuk membuka panel detail dan audit trail.',
      'Pilih aksi Batalkan (Void), isi alasan pembatalan minimal 3 karakter (misalnya: salah pilih metode pembayaran), dan pastikan akun memiliki izin ubah/arsip dari Owner.',
    ],
    stepsEn: [
      'Go to Transaction History and search by transaction ID or customer name.',
      'Click the transaction row to inspect its details and audit trail.',
      'Choose Void Transaction, enter a reason of at least 3 characters, and ensure your account has Owner-approved edit permissions.',
    ],
    noteId: 'Transaksi yang di-void tidak dihapus dari daftar, melainkan ditandai status Dibatalkan dan stok bahan resep yang sempat terpotong akan dikembalikan otomatis.',
    noteEn: 'Voided entries stay visible with Cancelled status for audit clarity, and linked recipe stock deductions are reversed automatically.',
  },
  {
    id: 'guide-recipe-stock',
    module: 'inventory',
    titleId: 'Pemotongan Stok Resep Otomatis & Penyesuaian Gudang',
    titleEn: 'Automatic Recipe Stock Deduction & Stock Adjustment',
    summaryId: 'Pahami cara penjualan POS mengurangi stok gramasi bahan baku dan cara melakukan penyesuaian fisik.',
    summaryEn: 'Understand how POS sales deduct ingredient stock by recipe weight and how to record adjustments.',
    actionLabelId: 'Kelola Menu & Inventaris',
    actionLabelEn: 'Manage Menu & Inventory',
    actionRoute: '/menu-inventaris',
    stepsId: [
      'Buka halaman Menu & Inventaris lalu pilih produk jadi untuk memeriksa komposisi resep (BOM) dan HPP per porsi.',
      'Saat kasir menyimpan transaksi penjualan lunas dari Catat Transaksi dengan memilih item menu, sistem otomatis memotong stok bahan baku sesuai takaran resep jika fitur Potong Stok Otomatis aktif.',
      'Gunakan tombol Penyesuaian Stok (Tambah / Koreksi / Rusak) jika selisih fisik gudang terjadi karena penyusutan atau bahan kedaluwarsa.',
    ],
    stepsEn: [
      'Open Menu & Inventory and inspect a menu item recipe bill-of-materials and portion COGS.',
      'When a completed sale with menu items is saved in Record Transaction, raw material stock deducts automatically when Auto Deduct Recipe Stock is enabled.',
      'Use Stock Adjustment (Restock / Correction / Spoilage) whenever physical kitchen counts differ from ledger quantities.',
    ],
    noteId: 'Ambang batas peringatan stok menipis (%) dapat diubah dari Pengaturan Toko -> Target & Pembukuan.',
    noteEn: 'The low-stock alert threshold (%) can be tuned under Store Settings -> Targets & Bookkeeping.',
  },
  {
    id: 'guide-tax-shu',
    module: 'finance',
    titleId: 'Mengatur Target Omzet Harian & Alokasi SHU',
    titleEn: 'Configuring Daily Revenue Targets & SHU Profit Split',
    summaryId: 'Sesuaikan target omzet harian, margin bersih, serta rasio cadangan modal dan bagi hasil toko.',
    summaryEn: 'Adjust daily revenue targets, net margin targets, capital reserve ratio, and profit sharing split.',
    actionLabelId: 'Buka Target & Pembukuan',
    actionLabelEn: 'Open Targets & Bookkeeping',
    actionRoute: '/pengaturan-gerai',
    actionState: { initialTab: 'tax_finance' },
    stepsId: [
      'Buka Pengaturan Toko -> Target & Pembukuan.',
      'Isi Target Omzet Harian dan Target Margin Bersih (%) sesuai proyeksi toko.',
      'Atur rasio Cadangan Modal dan Bagi Hasil Pemilik agar berjumlah tepat 100%.',
      'Simpan pengaturan lalu buka Ringkasan Usaha & Laporan Keuangan untuk memantau capaian target.',
    ],
    stepsEn: [
      'Go to Store Settings -> Targets & Bookkeeping.',
      'Set daily revenue target and target net margin (%) for store performance tracking.',
      'Ensure Capital Reserve % plus Owner Distribution % equals 100%.',
      'Save settings and check Business Overview & Financial Reports to track progress.',
    ],
    noteId: 'Sistem otomatis menolak penyimpanan jika total rasio Cadangan Modal dan SHU tidak berjumlah 100%.',
    noteEn: 'Saving is blocked with a clear validation summary if Reserve % and SHU Distribution % do not total 100%.',
  },
  {
    id: 'guide-staff-access',
    module: 'staff_settings',
    titleId: 'Mengelola Akun Email, Role RBAC & Mengganti Password User',
    titleEn: 'Managing User Email Accounts, RBAC Roles & Password Resets',
    summaryId: 'Kelola akun login email pengguna, ubah informasi dasar, atur izin per modul, serta perbarui password akun.',
    summaryEn: 'Manage user email accounts, edit basic info, customize RBAC permissions, and update account login passwords.',
    actionLabelId: 'Buka Kelola Hak Akses',
    actionLabelEn: 'Open Access Control',
    actionRoute: '/kelola-hak-akses',
    actionState: { activeTab: 'users' },
    stepsId: [
      'Masuk ke menu Kelola Hak Akses di sidebar.',
      'Pilih akun pengguna untuk membuka pengaturan Informasi Dasar, Role & Permissions, dan Ganti Password.',
      'Untuk mengganti password pengguna yang lupa atau perlu rotasi berkala, buka tab Ganti Password, masukkan password baru minimal 8 karakter kombinasi huruf dan angka, lalu simpan.',
    ],
    stepsEn: [
      'Open Access Control from the sidebar.',
      'Select a user account to open Basic Info, Role & Permissions, and Change Password settings.',
      'To reset a forgotten password or enforce rotation, open the Change Password tab, enter a new 8+ character password with letters and numbers, and save.',
    ],
    noteId: 'Password akun tidak pernah disimpan dalam teks mentah di localStorage; mode demo hanya mencatat metadata konfigurasi dan hash SHA-256 di memori sesi.',
    noteEn: 'Account passwords are never stored in plain text in localStorage; demo mode uses configuration metadata and volatile SHA-256 session hashes only.',
  },
  {
    id: 'guide-backup-restore',
    module: 'staff_settings',
    titleId: 'Ekspor Cadangan Data Lokal (JSON) & Pemulihan Perangkat',
    titleEn: 'Exporting Local JSON Backup & Device Restore',
    summaryId: 'Amankan seluruh buku kas sebelum membersihkan cache browser atau saat memindahkan kasir ke komputer baru.',
    summaryEn: 'Preserve all bookkeeping data before clearing browser cache or moving to a replacement terminal.',
    actionLabelId: 'Buka Akun, Tampilan & Backup',
    actionLabelEn: 'Open Account, UI & Backup',
    actionRoute: '/pengaturan-gerai',
    actionState: { initialTab: 'system_backup' },
    stepsId: [
      'Buka Pengaturan Toko -> Akun, Tampilan & Backup lalu gulir ke kartu Cadangan & Pemulihan Data Lokal (JSON).',
      'Klik Unduh Backup Lengkap (.json) untuk menyimpan seluruh data berawalan pumpkinut_ dari browser ini.',
      'Untuk memulihkan di perangkat baru, klik Pulihkan dari File (.json), pilih arsip hasil unduhan, periksa ringkasan toko pada modal konfirmasi, lalu konfirmasi pemulihan.',
      'Simpan file backup di folder terpisah atau cloud drive internal toko minimal seminggu sekali.',
    ],
    stepsEn: [
      'Open Store Settings -> Account, UI & Backup and scroll to Local Backup & Restore (JSON).',
      'Click Download Full Backup (.json) to archive all pumpkinut_ modules stored in this browser.',
      'To restore on another terminal, click Restore from File (.json), inspect the outlet summary in the confirmation modal, and confirm.',
      'Store weekly backup files outside browser storage (such as an external folder or internal drive).',
    ],
    noteId: 'File JSON backup mengecualikan kredensial rahasia dan password mentah agar aman dibagikan ke tim admin.',
    noteEn: 'Backup JSON exports exclude raw secrets and plaintext passwords so files remain safe for administrative archiving.',
  },
];

export const HELP_FAQS = [
  {
    id: 'faq-auto-stock',
    module: 'inventory',
    questionId: 'Mengapa stok bahan baku di Menu & Inventaris tidak berkurang setelah saya mencatat transaksi?',
    questionEn: 'Why did raw material stock not decrease after recording a sales transaction?',
    answerId:
      'Pemotongan stok resep otomatis hanya berjalan jika tiga syarat terpenuhi: (1) transaksi berstatus lunas (bukan Pending/Void), (2) item dipilih dari daftar Menu pada form Catat Transaksi sehingga data komposisi resep terlampir, dan (3) opsi Potong Stok Resep Otomatis di Pengaturan Toko -> Kasir & Struk Thermal dalam keadaan aktif.',
    answerEn:
      'Automatic recipe deduction runs only when three conditions are met: (1) the transaction is completed (not Pending or Voided), (2) menu items were selected inside Record Transaction so BOM quantities are attached, and (3) Auto Deduct Recipe Stock is enabled under Store Settings -> POS & Thermal Receipt.',
    actionLabelId: 'Periksa Pengaturan Kasir',
    actionLabelEn: 'Check POS Settings',
    actionRoute: '/pengaturan-gerai',
    actionState: { initialTab: 'pos_receipt' },
  },
  {
    id: 'faq-void-vs-delete',
    module: 'pos',
    questionId: 'Apa bedanya membatalkan (Void) transaksi dengan menghapus catatan kas?',
    questionEn: 'What is the difference between voiding a transaction and deleting an entry?',
    answerId:
      'Pumpkinut Finance tidak menghapus catatan transaksi kasir secara permanen agar nomor struk dan laporan keuangan tetap bisa diaudit. Aksi Void mengubah status transaksi menjadi Dibatalkan, mencatat alasan serta nama pelaku di Audit Trail, mengecualikan nominal dari omzet, dan mengembalikan stok bahan baku resep yang sempat terpotong.',
    answerEn:
      'Pumpkinut Finance never deletes ledger entries so receipt sequences and financial books remain auditable. Voiding marks the entry Cancelled, appends actor and reason to the audit trail, excludes the amount from revenue totals, and reverses recipe inventory deductions.',
    actionLabelId: 'Buka Riwayat Transaksi',
    actionLabelEn: 'Open Transaction History',
    actionRoute: '/riwayat-transaksi',
  },
  {
    id: 'faq-reset-settings',
    module: 'staff_settings',
    questionId: 'Apakah menekan "Reset Pengaturan Toko" akan menghapus transaksi kasir dan data stok saya?',
    questionEn: 'Does clicking "Reset Store Settings" delete my transactions or inventory stock?',
    answerId:
      'Tidak. Tombol Reset Pengaturan Toko hanya mengembalikan profil toko, jam operasional, daftar laci default, dan format struk ke standar awal PumpkinutFood Khas Cepu. Seluruh transaksi kasir, akun pengguna, dan stok inventaris bahan baku tetap aman.',
    answerEn:
      'No. Resetting Store Settings only restores store identity, operating hours, default drawers, and receipt layout to the Khas Cepu baseline. Cashier transactions, user accounts, and inventory stock remain untouched.',
    actionLabelId: 'Buka Pengaturan Backup & Reset',
    actionLabelEn: 'Open Backup & Reset Settings',
    actionRoute: '/pengaturan-gerai',
    actionState: { initialTab: 'system_backup' },
  },
  {
    id: 'faq-transfer-device',
    module: 'staff_settings',
    questionId: 'Bagaimana cara memindahkan data pembukuan ke laptop atau browser kasir lain?',
    questionEn: 'How do I transfer bookkeeping data to another cashier laptop or browser?',
    answerId:
      'Gunakan tombol Unduh Backup Lengkap (.json) pada Pengaturan Toko -> Akun, Tampilan & Backup, lalu pilih Pulihkan dari File (.json) di perangkat tujuan.',
    answerEn:
      'Download a Full Backup (.json) from Store Settings -> Account, UI & Backup and restore that file on the destination browser.',
    actionLabelId: 'Unduh Backup Sekarang',
    actionLabelEn: 'Download Backup Now',
    actionType: 'backup',
  },
  {
    id: 'faq-user-password',
    module: 'staff_settings',
    questionId: 'Pengguna lupa password login email atau akun perlu dinonaktifkan sementara, bagaimana caranya?',
    questionEn: 'A user forgot their email login password or needs temporary deactivation. How do I handle it?',
    answerId:
      'Owner dapat membuka menu Hak Akses Akun, memilih akun pengguna terkait, lalu mengganti password melalui tab Ganti Password atau mengubah status akun menjadi Nonaktif di tab Informasi Dasar.',
    answerEn:
      'The Owner can open Access Control, select the user account, and update their password under Change Password or deactivate access under Basic Info.',
    actionLabelId: 'Buka Hak Akses Akun',
    actionLabelEn: 'Open Access Control',
    actionRoute: '/kelola-hak-akses',
    actionState: { activeTab: 'users' },
  },
  {
    id: 'faq-shu-split',
    module: 'finance',
    questionId: 'Bagaimana cara kerja rasio Cadangan Modal dan Bagi Hasil (SHU) pada Pengaturan Toko?',
    questionEn: 'How does the Capital Reserve and SHU Distribution ratio work in Store Settings?',
    answerId:
      'Persentase Cadangan Modal (default 30%) dan Bagi Hasil Pemilik / SHU (default 70%) digunakan sebagai acuan pembagian laba bersih bulanan toko. Sistem memastikan kedua angka selalu berjumlah tepat 100% agar tidak ada selisih alokasi laba saat tutup buku tanggal 28.',
    answerEn:
      'Capital Reserve (default 30%) and Owner Distribution / SHU (default 70%) guide monthly net profit allocation. Validation enforces that both percentages sum to exactly 100% before saving.',
    actionLabelId: 'Atur Rasio SHU',
    actionLabelEn: 'Configure SHU Ratio',
    actionRoute: '/pengaturan-gerai',
    actionState: { initialTab: 'tax_finance' },
  },
];

export const TICKET_CATEGORIES = [
  { id: 'pos_cashier', labelId: 'Kasir POS & Void Transaksi', labelEn: 'POS Register & Void' },
  { id: 'bank_transfer', labelId: 'Transfer Bank & Pembukuan', labelEn: 'Bank Transfer & Bookkeeping' },
  { id: 'inventory_recipe', labelId: 'Menu, Resep & Stok Gudang', labelEn: 'Menu, Recipes & Inventory' },
  { id: 'finance_reports', labelId: 'Laporan Keuangan', labelEn: 'Financial Reports' },
  { id: 'account_access', labelId: 'Akun Email & Hak Akses', labelEn: 'Email Account & Access' },
];

export const TICKET_PRIORITIES = [
  { id: 'normal', labelId: 'Normal (Pertanyaan / Bantuan Rutin)', labelEn: 'Normal (Routine Assistance)' },
  { id: 'high', labelId: 'Tinggi (Menghambat Operasional Kasir)', labelEn: 'High (Impacting Cashier Operations)' },
  { id: 'urgent', labelId: 'Mendesak (Transaksi Kasir Terhenti)', labelEn: 'Urgent (POS Register Blocked)' },
];

export const TICKET_STATUS_META = {
  open: {
    labelId: 'Menunggu Admin',
    labelEn: 'Open',
    tone: 'amber',
  },
  in_progress: {
    labelId: 'Sedang Ditangani',
    labelEn: 'In Progress',
    tone: 'sky',
  },
  resolved: {
    labelId: 'Selesai',
    labelEn: 'Resolved',
    tone: 'emerald',
  },
};

export const TICKET_FIELD_ID_MAP = {
  category: 'help-ticket-category',
  priority: 'help-ticket-priority',
  subject: 'help-ticket-subject',
  description: 'help-ticket-description',
  reporterName: 'help-ticket-reporter-name',
  reporterEmail: 'help-ticket-reporter-email',
};

export const INITIAL_SUPPORT_TICKETS = [];

export const HELP_KEYBOARD_SHORTCUTS = [
  {
    keys: '/',
    actionId: 'Fokus langsung ke kotak pencarian Pusat Bantuan',
    actionEn: 'Focus the Help Center search input',
  },
  {
    keys: 'Escape',
    actionId: 'Menutup modal panduan, detail tiket, atau panel dropdown yang sedang terbuka',
    actionEn: 'Close open guide modals, ticket details, or dropdown menus',
  },
  {
    keys: 'Tab / Shift + Tab',
    actionId: 'Berpindah fokus antar tombol, input formulir, dan daftar tab secara berurutan',
    actionEn: 'Move keyboard focus sequentially across controls and tabs',
  },
  {
    keys: 'Arrow Left / Right',
    actionId: 'Berpindah antar tab pada bilah navigasi Pusat Bantuan',
    actionEn: 'Switch between tabs in the Help Center tablist',
  },
];

export const HELP_GLOSSARY = [
  {
    term: 'HPP / COGS',
    titleId: 'Harga Pokok Penjualan',
    titleEn: 'Cost of Goods Sold',
    descId: 'Total biaya bahan baku dan kemasan berdasarkan takaran resep per porsi menu yang terjual.',
    descEn: 'Direct ingredient and packaging cost derived from each menu item recipe bill of materials.',
  },
  {
    term: 'Void Transaksi',
    titleId: 'Pembatalan Transaksi Tercatat',
    titleEn: 'Recorded Transaction Void',
    descId: 'Penandaan transaksi sebagai Dibatalkan dengan alasan wajib dan pencatatan audit tanpa menghapus riwayat nomor nota.',
    descEn: 'Marking an erroneous entry Cancelled with a mandatory audit reason while keeping the receipt sequence intact.',
  },
  {
    term: 'SHU & Cadangan Modal',
    titleId: 'Sisa Hasil Usaha & Cadangan Toko',
    titleEn: 'Net Profit Distribution & Capital Reserve',
    descId: 'Pembagian laba bersih bulanan menjadi pos Cadangan Pengembangan Toko dan Bagi Hasil Pemilik yang jumlah keduanya harus 100%.',
    descEn: 'Monthly net profit allocation split between store capital reserves and owner distribution totaling 100%.',
  },
];

export const HELP_MODULE_DIRECTORY = [
  {
    id: 'dashboard',
    route: '/dashboard',
    titleId: 'Ringkasan Usaha',
    titleEn: 'Business Overview',
    descId: 'Pantau omzet, laba bersih, grafik penjualan, dan menu terlaris.',
    descEn: 'Monitor revenue, net profit, sales charts, and top-selling menus.',
  },
  {
    id: 'pos-entry',
    route: '/catat-transaksi',
    titleId: 'Catat Transaksi',
    titleEn: 'Record Transaction',
    descId: 'Input pemasukan penjualan POS, pengeluaran toko, dan cetak struk.',
    descEn: 'Record POS sales, store expenses, and print thermal receipts.',
  },
  {
    id: 'transactions',
    route: '/riwayat-transaksi',
    titleId: 'Riwayat Transaksi',
    titleEn: 'Transaction History',
    descId: 'Cari struk lama, filter metode bayar, lakukan koreksi atau void, serta ekspor CSV.',
    descEn: 'Search receipts, filter payment channels, edit or void entries, and export CSV.',
  },
  {
    id: 'inventory',
    route: '/menu-inventaris',
    titleId: 'Menu & Stok Bahan',
    titleEn: 'Menu & Stock',
    descId: 'Kelola stok bahan baku, resep BOM, HPP per porsi, dan penyesuaian stok.',
    descEn: 'Manage raw ingredients, recipe BOMs, portion COGS, and stock adjustments.',
  },
  {
    id: 'reports',
    route: '/laporan-keuangan',
    titleId: 'Laporan Keuangan',
    titleEn: 'Financial Reports',
    descId: 'Tinjau laporan laba rugi, arus kas, margin bersih, dan koreksi pembukuan.',
    descEn: 'Review Profit & Loss, cash flow, net margins, and bookkeeping adjustments.',
  },
  {
    id: 'outlet-settings',
    route: '/pengaturan-gerai',
    titleId: 'Pengaturan Toko',
    titleEn: 'Store Settings',
    descId: 'Konfigurasi profil Cepu, jam operasional, lebar struk, target omzet, dan backup JSON.',
    descEn: 'Configure Cepu store profile, hours, receipt format, targets, and JSON backups.',
  },
  {
    id: 'access-control',
    route: '/kelola-hak-akses',
    titleId: 'Hak Akses Akun',
    titleEn: 'Access Control',
    descId: 'Kelola akun Owner dan Kasir serta atur izin fitur per akun.',
    descEn: 'Manage Owner and Cashier accounts and fine-grained feature permissions.',
  },
];

export const HELP_CENTER_COPY = {
  ID: {
    breadcrumbParent: 'AKUN & SISTEM',
    breadcrumbCurrent: 'PUSAT BANTUAN',
    pageTitle: 'Pusat Bantuan',
    pageSubtitle: 'Panduan singkat, cek status toko, dan bantuan admin.',
    searchLabel: 'Cari panduan, FAQ, atau tiket',
    searchPlaceholder: 'Cari topik (cth: void, resep, target omzet, backup)...',
    clearSearchBtn: 'Hapus',
    quickTopicsLabel: 'Topik cepat:',
    searchResultsTitle: 'Hasil Pencarian',
    searchMatchesUnit: 'hasil',
    searchNoMatchTitle: 'Tidak ada hasil yang cocok',
    searchNoMatchDesc: 'Coba kata kunci lain atau buat tiket bantuan.',
    createTicketFromSearchBtn: 'Buat Tiket',
    loadingLabel: 'Memuat Pusat Bantuan...',
    errorTitle: 'Gagal memuat Pusat Bantuan',
    errorDesc: 'Muat ulang untuk mencoba lagi.',
    retryBtn: 'Muat Ulang',
    emptyTitle: 'Pusat Bantuan Kosong',
    emptyDesc: 'Pulihkan tampilan atau buat tiket bantuan baru.',
    restoreViewBtn: 'Tampilkan Kembali',
    openTicketEmptyBtn: 'Buat Tiket',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: '© 2026. Pusat Bantuan Operasional.',
    footerUsage: 'Panduan',
    footerPrivacy: 'Privasi',
    footerContact: 'Kontak Admin',
    closeBtn: 'Tutup',
    sampleTicketNotice: 'Contoh',
  },
  EN: {
    breadcrumbParent: 'ACCOUNT & SYSTEM',
    breadcrumbCurrent: 'HELP CENTER',
    pageTitle: 'Help Center',
    pageSubtitle: 'Quick guides, store checks, and support.',
    searchLabel: 'Search guides, FAQs, or tickets',
    searchPlaceholder: 'Search topic (e.g. void, recipes, targets, backup)...',
    clearSearchBtn: 'Clear',
    quickTopicsLabel: 'Quick topics:',
    searchResultsTitle: 'Search Results',
    searchMatchesUnit: 'matches',
    searchNoMatchTitle: 'No matching results',
    searchNoMatchDesc: 'Try another keyword or create a support ticket.',
    createTicketFromSearchBtn: 'Create Ticket',
    loadingLabel: 'Loading Help Center...',
    errorTitle: 'Unable to load Help Center',
    errorDesc: 'Reload to try again.',
    retryBtn: 'Reload',
    emptyTitle: 'Help Center Empty',
    emptyDesc: 'Restore the workspace or open a new support ticket.',
    restoreViewBtn: 'Restore View',
    openTicketEmptyBtn: 'Create Ticket',
    footerBrand: 'Pumpkinutfood Finance',
    footerCopyright: 'Â© 2026. Operations Help Center.',
    footerUsage: 'Guide',
    footerPrivacy: 'Privacy',
    footerContact: 'Contact Admin',
    closeBtn: 'Close',
    sampleTicketNotice: 'Sample',
  },
};
