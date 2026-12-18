import { normalizeRoleKey } from '../constants/permissions';

export const FAQ_CATEGORIES = [
  {
    id: 'all',
    labelId: 'Semua',
    labelEn: 'All',
    ownerOnly: false,
  },
  {
    id: 'pos',
    labelId: 'Kasir & Struk',
    labelEn: 'POS & Receipt',
    ownerOnly: false,
  },
  {
    id: 'product_profit',
    labelId: 'Produk & Profit',
    labelEn: 'Products & Profit',
    ownerOnly: true,
  },
  {
    id: 'account_data',
    labelId: 'Akun & Data',
    labelEn: 'Account & Data',
    ownerOnly: true,
  },
];

export const HELP_FAQ_ITEMS = [
  {
    id: 'faq-pos-receipt',
    category: 'pos',
    roles: ['owner', 'cashier'],
    questionId: 'Cara mencatat transaksi, kirim nota WhatsApp, dan cetak struk',
    questionEn: 'How to record a sale, send a WhatsApp receipt, and print a bill',
    stepsId: [
      'Pilih produk di halaman Catat Transaksi (atau tekan Isi Cepat), atur jumlah pesanan, lalu pilih channel penjualan dan diskon bila ada.',
      'Pilih metode pembayaran (Tunai, Transfer Bank, atau QRIS), kemudian klik Simpan Transaksi atau Bayar & Cetak Struk.',
      'Pada jendela Nota Transaksi, isi nomor WhatsApp tujuan untuk mengirim nota, atau klik Cetak Struk / Simpan Gambar.',
    ],
    stepsEn: [
      'Select products on Record Transaction (or use Quick Fill), set quantities, and pick the sales channel or discount if applicable.',
      'Choose a payment method (Cash, Bank Transfer, or QRIS), then click Save Transaction or Pay & Print Receipt.',
      'In the Transaction Receipt dialog, enter the customer WhatsApp number to share the note, or click Print Receipt / Save Image.',
    ],
    ctaLabelId: 'Buka Catat Transaksi',
    ctaLabelEn: 'Open Record Transaction',
    route: '/catat-transaksi',
  },
  {
    id: 'faq-void-transaction',
    category: 'pos',
    roles: ['owner', 'cashier'],
    questionId: 'Salah input transaksi, bagaimana cara membatalkannya (Void)?',
    questionEn: 'Entered a wrong sale—how do I cancel (Void) a transaction?',
    stepsId: [
      'Buka halaman Riwayat Transaksi, lalu cari nota yang salah input lewat kotak pencarian atau filter tanggal.',
      'Buka detail transaksi tersebut, tekan tombol Batalkan (Void), lalu tuliskan alasan pembatalan.',
      'Setelah dikonfirmasi, transaksi ditandai batal, dikeluarkan dari total laporan, dan stok produk akan kembali otomatis.',
    ],
    stepsEn: [
      'Open Transaction History and locate the entry using the search bar or date filter.',
      'Open the transaction details, click Void Transaction, and enter a short cancellation reason.',
      'Once confirmed, the record is marked cancelled, excluded from totals, and product stock is restored automatically.',
    ],
    ctaLabelId: 'Buka Riwayat Transaksi',
    ctaLabelEn: 'Open Transaction History',
    route: '/riwayat-transaksi',
  },
  {
    id: 'faq-product-stock',
    category: 'product_profit',
    roles: ['owner'],
    questionId: 'Cara menambah foto produk, mengubah Harga Beli, dan memantau stok',
    questionEn: 'How to add product photos, update Cost Price, and monitor stock',
    stepsId: [
      'Buka halaman Menu & Stok Bahan, lalu klik Tambah Menu atau tombol ubah pada produk yang ingin diperbarui.',
      'Unggah foto produk bila diperlukan, lalu isi Harga Beli (Rp) dan Harga Jual (Rp) untuk langsung melihat pratinjau profit per unit.',
      'Atur jumlah stok dan batas peringatan minimum agar produk menipis otomatis muncul di daftar pantauan dan notifikasi toko.',
    ],
    stepsEn: [
      'Go to Menu & Stock, then click Add Menu or edit an existing product card.',
      'Upload a product photo if needed, and enter Cost Price and Selling Price to preview profit per unit immediately.',
      'Set the stock count and minimum alert threshold so low-stock items appear automatically in monitoring alerts.',
    ],
    ctaLabelId: 'Buka Menu & Stok',
    ctaLabelEn: 'Open Menu & Stock',
    route: '/menu-inventaris',
  },
  {
    id: 'faq-profit-calculation',
    category: 'product_profit',
    roles: ['owner'],
    questionId: 'Bagaimana cara sistem menghitung Pengeluaran dan Profit?',
    questionEn: 'How does the system calculate Expenses and Profit?',
    stepsId: [
      'Total Pendapatan dihitung dari jumlah seluruh penjualan aktif (harga jual bersih setelah diskon), tidak termasuk transaksi Void.',
      'Pengeluaran otomatis dihitung dari total Harga Beli produk yang terjual pada transaksi tersebut.',
      'Profit adalah selisih langsung antara Total Pendapatan dan Pengeluaran (Harga Jual bersih dikurangi Harga Beli) beserta marginnya.',
    ],
    stepsEn: [
      'Total Revenue sums all active sales (net selling price after discounts), excluding any Void transactions.',
      'Expenses are calculated automatically from the Cost Price of every sold product unit.',
      'Profit is the direct difference between Total Revenue and Expenses (net selling price minus cost price), along with margin percentage.',
    ],
    ctaLabelId: 'Buka Laporan Keuangan',
    ctaLabelEn: 'Open Financial Reports',
    route: '/laporan-keuangan',
  },
  {
    id: 'faq-activate-cashier',
    category: 'account_data',
    roles: ['owner'],
    questionId: 'Akun kasir sudah mendaftar tetapi belum bisa masuk, apa yang harus dilakukan?',
    questionEn: 'A cashier account registered but cannot sign in—what should I do?',
    stepsId: [
      'Buka halaman Hak Akses Akun dan temukan nama staf yang berstatus Menunggu Aktif pada daftar pengguna.',
      'Klik tombol Aktifkan di baris akun tersebut agar staf dapat langsung masuk menggunakan email dan kata sandinya.',
      'Jika kasir lupa kata sandi atau masih gagal masuk, klik ikon Kunci (Reset Sandi) di baris yang sama untuk membuat sandi baru.',
    ],
    stepsEn: [
      'Open Access Control and look for the staff member marked Pending Activation in the user list.',
      'Click Activate on that row so the cashier can sign in immediately with their registered email and password.',
      'If they forgot their password or still cannot log in, click the Key icon (Reset Password) on the same row to set a new one.',
    ],
    ctaLabelId: 'Buka Hak Akses',
    ctaLabelEn: 'Open Access Control',
    route: '/kelola-hak-akses',
  },
  {
    id: 'faq-backup-restore',
    category: 'account_data',
    roles: ['owner'],
    questionId: 'Cara mencadangkan (Backup) dan memulihkan data toko ke Excel',
    questionEn: 'How to back up and restore store data using Excel',
    stepsId: [
      'Buka halaman Pengaturan Toko, lalu pilih tab Akun, Tema & Backup.',
      'Klik tombol Unduh Backup Excel (.xlsx) untuk menyimpan salinan lengkap transaksi, produk, stok, dan data toko.',
      'Untuk mengembalikan data dari file cadangan, klik tombol Pulihkan Data di kartu yang sama lalu pilih file backup toko Anda.',
    ],
    stepsEn: [
      'Go to Store Settings and select the Account, Theme & Backup tab.',
      'Click Download Excel Backup (.xlsx) to save a complete copy of transactions, products, stock, and store settings.',
      'To restore from a saved file, click Restore Data in the same card and pick your backup spreadsheet.',
    ],
    ctaLabelId: 'Buka Pengaturan Toko',
    ctaLabelEn: 'Open Store Settings',
    route: '/pengaturan-gerai',
  },
  {
    id: 'faq-store-receipt-settings',
    category: 'account_data',
    roles: ['owner'],
    questionId: 'Cara mengubah nama toko, alamat, dan ukuran kertas struk (58mm / 80mm)',
    questionEn: 'How to change the store name, address, and receipt paper size (58mm / 80mm)',
    stepsId: [
      'Buka Pengaturan Toko -> tab Profil Toko untuk memperbarui nama toko, alamat, nomor WhatsApp, atau logo nota.',
      'Buka tab Kasir & Struk untuk mengganti ukuran kertas printer termal (58mm atau 80mm) serta catatan footer di bagian bawah struk.',
      'Tekan Simpan Perubahan agar seluruh pembaruan langsung tampil pada nota dan struk transaksi berikutnya.',
    ],
    stepsEn: [
      'Open Store Settings -> Store Profile tab to update your store name, address, WhatsApp number, or receipt logo.',
      'Switch to the POS & Receipt tab to choose thermal printer paper width (58mm or 80mm) and customize the receipt footer note.',
      'Click Save Changes so the updated layout applies to your next transactions immediately.',
    ],
    ctaLabelId: 'Buka Pengaturan Toko',
    ctaLabelEn: 'Open Store Settings',
    route: '/pengaturan-gerai',
  },
];

export function getVisibleFaqCategories(userRole = 'cashier') {
  const roleKey = normalizeRoleKey(userRole);
  if (roleKey !== 'owner') {
    return [];
  }
  return FAQ_CATEGORIES;
}

export function getVisibleFaqItems(userRole = 'cashier', category = 'all') {
  const roleKey = normalizeRoleKey(userRole);
  const roleFiltered = HELP_FAQ_ITEMS.filter((item) => {
    if (roleKey === 'owner') return true;
    return item.category === 'pos' && item.roles.includes('cashier');
  });

  if (roleKey !== 'owner' || !category || category === 'all') {
    return roleFiltered;
  }

  return roleFiltered.filter((item) => item.category === category);
}
