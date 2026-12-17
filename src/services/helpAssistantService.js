import { normalizeRoleKey } from '../constants/permissions.js';

const HELP_CHAT_STORAGE_PREFIX = 'pumpkinut_help_chat_v1';

/**
 * Quick suggestion chips shown in the Welcome / Empty state per role.
 */
export const HELP_QUICK_PROMPTS = {
  owner: [
    'Cara catat penjualan & pilih produk',
    'Cara baca Ringkasan Usaha & Laporan Keuangan',
    'Cara tambah akun Kasir di Hak Akses',
    'Cara ubah harga menu & cek stok bahan',
  ],
  cashier: [
    'Cara catat transaksi penjualan baru',
    'Perbedaan metode Tunai, Transfer & Shopee',
    'Cara cek dan cari nota di Riwayat Transaksi',
    'Cara lihat harga & sisa stok produk',
  ],
};

export function getHelpQuickPrompts(userRole = 'cashier') {
  const roleKey = normalizeRoleKey(userRole);
  return HELP_QUICK_PROMPTS[roleKey] || HELP_QUICK_PROMPTS.cashier;
}

/**
 * Per-user localStorage chat persistence so Owner and Kasir histories never mix.
 */
function getChatStorageKey(userId) {
  const safeId = String(userId || 'guest').trim() || 'guest';
  return `${HELP_CHAT_STORAGE_PREFIX}_${safeId}`;
}

export function loadHelpChatHistory(userId) {
  try {
    const raw = window.localStorage.getItem(getChatStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (msg) =>
        msg &&
        typeof msg.id === 'string' &&
        (msg.role === 'user' || msg.role === 'assistant') &&
        typeof msg.text === 'string',
    );
  } catch {
    return [];
  }
}

export function saveHelpChatHistory(userId, messages) {
  try {
    const safeMessages = Array.isArray(messages)
      ? messages
          .filter((msg) => msg && !msg.isStreaming && typeof msg.text === 'string' && msg.text.trim())
          .slice(-40)
      : [];
    window.localStorage.setItem(getChatStorageKey(userId), JSON.stringify(safeMessages));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearHelpChatHistory(userId) {
  try {
    window.localStorage.removeItem(getChatStorageKey(userId));
  } catch {
    // Ignore storage errors
  }
}

function normalizePromptText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\w\s&/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Kata kunci harus cocok sebagai kata utuh
const PREFIX = '(?:me|men|mem|meng|meny|di|ber|ter|pe|pen|pem|peng)?';
const SUFFIX = '(?:nya|kah|lah|pun|mu|ku|an|kan|i)?';

const hasWord = (text, kw) =>
  new RegExp(`(?<![a-z0-9])${PREFIX}${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${SUFFIX}(?![a-z0-9])`).test(text);

// Kata umum ini juga muncul di luar konteks usaha
// jadi baru dihitung kalau kalimatnya juga menyebut hal tentang toko/aplikasi (SHOP_CONTEXT)
const GENERIC_KEYWORDS = new Set([
  'harga', 'stok', 'bahan', 'menu', 'produk', 'resep', 'biaya', 'beban', 'listrik', 'gas', 'transfer', 'channel',
  'laporan', 'riwayat', 'laba', 'rugi', 'ekspor', 'pengaturan', 'cadangan', 'backup', 'restore', 'tema',
  'notifikasi', 'role', 'izin', 'panduan', 'password', 'printer', 'whatsapp',
]);

const SHOP_CONTEXT = [
  'brownies', 'eggroll', 'kecimpring', 'opak', 'stik', 'toko', 'kasir', 'owner', 'aplikasi', 'app', 'pumpkinut',
  'pumpkinutfood', 'nota', 'struk', 'transaksi', 'penjualan', 'pelanggan', 'akun', 'data', 'shopee', 'tunai',
  'bca', 'mandiri', 'qris', 'ubah', 'ganti', 'cek', 'atur', 'tambah', 'hapus', 'catat', 'input', 'edit', 'kelola',
  'cetak', 'sisa',
];

// Kalimat bertanya ("halo, siapa orang itu?") bukan sapaan biasa
const QUESTION_WORDS = ['siapa', 'apa', 'apakah', 'berapa', 'bagaimana', 'gimana', 'kapan', 'dimana', 'kenapa', 'mengapa'];
const hasShopContext = (text) => SHOP_CONTEXT.some((kw) => hasWord(text, kw));

function matchesAny(text, keywords) {
  return keywords.some((kw) => hasWord(text, kw) && (!GENERIC_KEYWORDS.has(kw) || hasShopContext(text)));
}

function buildRoleRoute(isOwner, ownerRoute, cashierFallbackRoute = null) {
  if (isOwner) return ownerRoute;
  return cashierFallbackRoute;
}

/**
 * Local smart keyword-based knowledge base covering the final PumpkinutFood Finance app.
 * Returns { text, suggestedRoute, followUps } matching the backend response contract.
 */
function resolveLocalAssistantResponse({ prompt, userRole, userName }) {
  const q = normalizePromptText(prompt);
  const roleKey = normalizeRoleKey(userRole);
  const isOwner = roleKey === 'owner';
  const displayName = String(userName || '').trim() || (isOwner ? 'Owner' : 'Kasir');

  // 1. Cara catat penjualan & pilih produk
  if (
    matchesAny(q, [
      'catat penjualan',
      'catat transaksi',
      'transaksi penjualan',
      'pilih produk',
      'input penjualan',
      'buat pesanan',
      'jual produk',
      'rekomendasi penjualan',
    ])
  ) {
    return {
      text: [
        `Berikut langkah cepat mencatat penjualan di **Catat Transaksi**:`,
        `1. Buka menu **Catat Transaksi** pada panel navigasi kiri.`,
        `2. Pastikan jenis transaksi berada di tab **Pemasukan**.`,
        `3. Pilih produk yang dibeli dari 5 menu aktif (**Brownies**, **Eggroll**, **Kecimpring**, **Opak**, atau **Stik**), lalu atur **jumlah (qty)** dan **diskon** jika ada. Nominal total akan terhitung otomatis.`,
        `4. Pilih **Channel Penjualan** (**Toko Fisik**, **WhatsApp**, atau **Shopee**) — metode pembayaran akan menyesuaikan secara otomatis.`,
        `5. Isi nama pelanggan atau nomor nota bila perlu, lalu klik **Simpan Transaksi**. Stok produk/bahan langsung diperbarui dan Anda bisa mencetak struk.`,
      ].join('\n\n'),
      suggestedRoute: {
        path: '/catat-transaksi',
        label: 'Buka Catat Transaksi',
        menuId: 'pos-entry',
      },
      followUps: [
        'Perbedaan metode Tunai, Transfer & Shopee',
        'Cara catat pengeluaran toko',
        'Cara cek dan cari nota di Riwayat Transaksi',
      ],
    };
  }

  // 2. Perbedaan metode Tunai, Transfer & Shopee + Channel Penjualan
  if (
    matchesAny(q, [
      'tunai',
      'transfer',
      'shopee',
      'shopeepay',
      'metode pembayaran',
      'channel',
      'whatsapp',
      'toko fisik',
      'bca',
      'mandiri',
    ])
  ) {
    return {
      text: [
        `PumpkinutFood menyediakan **3 channel penjualan** dan **3 metode pembayaran** yang saling terhubung agar pembukuan kas dan rekening tetap rapi:`,
        `- **Tunai (Laci Kasir):** Digunakan untuk transaksi **Toko Fisik**. Uang langsung menambah saldo **Kas Fisik Laci** kasir.`,
        `- **Transfer Bank (BCA / Mandiri):** Tersedia untuk **Toko Fisik** dan **WhatsApp**. Dana masuk langsung ke rekening bank toko sehingga **tidak mengubah** saldo kas fisik laci. Pastikan mutasi masuk sudah sesuai sebelum menyerahkan pesanan.`,
        `- **ShopeePay / Transfer Shopee:** Khusus pemasukan dari channel **Shopee**. Dicatat sebagai saldo penjualan Shopee (hanya tersedia untuk transaksi pemasukan).`,
      ].join('\n\n'),
      suggestedRoute: {
        path: '/catat-transaksi',
        label: 'Buka Catat Transaksi',
        menuId: 'pos-entry',
      },
      followUps: [
        'Cara catat transaksi penjualan baru',
        'Cara cek dan cari nota di Riwayat Transaksi',
        isOwner ? 'Cara baca Ringkasan Usaha & Laporan Keuangan' : 'Cara lihat harga & sisa stok produk',
      ],
    };
  }

  // 3. Pengeluaran toko & 6 kategori pengeluaran
  if (
    matchesAny(q, [
      'pengeluaran',
      'beban',
      'biaya',
      'bahan baku',
      'kemasan',
      'upah karyawan',
      'listrik',
      'gas',
      'ongkir',
    ]) &&
    !matchesAny(q, ['laporan keuangan', 'ringkasan usaha', 'laba rugi'])
  ) {
    return {
      text: [
        `Untuk mencatat biaya operasional atau belanja kebutuhan toko, Anda bisa menggunakan form **Pengeluaran**:`,
        `1. Buka menu **Catat Transaksi** lalu pilih tab **Pengeluaran**.`,
        `2. Pilih salah satu dari **6 kategori pengeluaran** yang tersedia: **Bahan Baku**, **Kemasan**, **Upah Karyawan**, **Listrik & Gas**, **Ongkir & Biaya Platform**, atau **Lain-lain**.`,
        `3. Masukkan nominal, pilih metode pembayaran (**Tunai** dari laci kasir atau **Transfer** dari rekening BCA/Mandiri), dan tulis deskripsi singkat.`,
        `4. Klik **Simpan Pengeluaran** agar arus kas keluar langsung tercatat di pembukuan.`,
      ].join('\n\n'),
      suggestedRoute: {
        path: '/catat-transaksi',
        label: 'Buka Catat Transaksi',
        menuId: 'pos-entry',
      },
      followUps: [
        'Cara cek dan cari nota di Riwayat Transaksi',
        isOwner ? 'Cara baca Ringkasan Usaha & Laporan Keuangan' : 'Cara lihat harga & sisa stok produk',
        'Perbedaan metode Tunai, Transfer & Shopee',
      ],
    };
  }

  // 4. Riwayat Transaksi, cari nota, cetak struk, void/edit
  if (
    matchesAny(q, [
      'riwayat',
      'nota',
      'struk',
      'cari transaksi',
      'batalkan transaksi',
      'void',
      'edit transaksi',
      'hapus transaksi',
      'cetak ulang',
    ])
  ) {
    const ownerExtras = isOwner
      ? `4. Sebagai **Owner**, Anda juga bisa memilih **Edit Transaksi**, **Batalkan Transaksi (Void)** bila terjadi kesalahan input, atau klik **Ekspor CSV** untuk mengunduh rekap.`
      : `4. Jika ada transaksi yang perlu diubah atau dibatalkan, silakan hubungi **Owner** karena fitur Edit dan Batalkan Transaksi khusus untuk akun Owner.`;

    return {
      text: [
        `Anda dapat memeriksa seluruh catatan penjualan dan pengeluaran di menu **Riwayat Transaksi**:`,
        `1. Buka **Riwayat Transaksi** pada sidebar.`,
        `2. Gunakan kolom pencarian untuk mencari **nomor nota/struk**, **nama produk**, **pelanggan**, atau **nama kasir**.`,
        `3. Saring data berdasarkan jenis (**Semua / Pemasukan / Pengeluaran**), metode pembayaran (**Tunai / Transfer Bank / ShopeePay**), atau rentang tanggal.`,
        ownerExtras,
        `- Klik ikon detail atau tombol **Cetak Struk** pada baris transaksi untuk melihat rincian lengkap dan mencetak ulang nota.`,
      ].join('\n\n'),
      suggestedRoute: {
        path: '/riwayat-transaksi',
        label: 'Buka Riwayat Transaksi',
        menuId: 'transactions',
      },
      followUps: [
        'Cara catat transaksi penjualan baru',
        'Perbedaan metode Tunai, Transfer & Shopee',
        isOwner ? 'Cara baca Ringkasan Usaha & Laporan Keuangan' : 'Cara lihat harga & sisa stok produk',
      ],
    };
  }

  // 5. Ringkasan Usaha & Laporan Keuangan (Owner vs Kasir)
  if (
    matchesAny(q, [
      'ringkasan usaha',
      'laporan keuangan',
      'dashboard',
      'laba',
      'rugi',
      'omzet',
      'arus kas',
      'hpp',
      'shu',
      'ekspor',
      'laporan',
    ])
  ) {
    if (!isOwner) {
      return {
        text: [
          `Halo ${displayName}, menu **Ringkasan Usaha** dan **Laporan Keuangan** hanya tersedia untuk akun **Owner**.`,
          `Untuk pekerjaan kasir harian, Anda tetap bisa memantau transaksi yang sudah dicatat melalui menu **Riwayat Transaksi** atau mencetak struk ulang dari sana.`,
        ].join('\n\n'),
        suggestedRoute: {
          path: '/riwayat-transaksi',
          label: 'Buka Riwayat Transaksi',
          menuId: 'transactions',
        },
        followUps: [
          'Cara cek dan cari nota di Riwayat Transaksi',
          'Cara catat transaksi penjualan baru',
          'Menu apa saja yang bisa diakses Kasir?',
        ],
      };
    }

    const asksReportSpecifically = matchesAny(q, ['laporan keuangan', 'laba', 'rugi', 'arus kas', 'shu', 'ekspor']);
    return {
      text: [
        `Kedua halaman ini saling melengkapi untuk memantau kesehatan keuangan toko:`,
        `**1. Ringkasan Usaha**`,
        `- Menampilkan **Total Penjualan**, **Pengeluaran**, **Laba Bersih**, grafik tren **Penjualan & Laba Bersih**, daftar **Menu Paling Laris**, serta **Catatan Kasir Terbaru**.`,
        `- Gunakan pemilih periode di kanan atas (**Semua Periode**, **Tahun**, **Bulan Ini**, atau **Hari Ini**) untuk membandingkan performa.`,
        `**2. Laporan Keuangan**`,
        `- Menampilkan rincian pos pembukuan dalam 5 tab: **Semua**, **Pemasukan**, **HPP** (biaya resep produk terjual), **Operasional** (6 kategori beban), dan **Cadangan & SHU**.`,
        `- Cek panel **Ringkasan Kas & Bank** untuk memastikan saldo **Kas Fisik Laci** dan rekening bank sudah seimbang, lalu gunakan **Ekspor Laporan** untuk mengunduh rekap CSV/Excel/PDF.`,
      ].join('\n\n'),
      suggestedRoute: asksReportSpecifically
        ? {
            path: '/laporan-keuangan',
            label: 'Buka Laporan Keuangan',
            menuId: 'reports',
          }
        : {
            path: '/dashboard',
            label: 'Buka Ringkasan Usaha',
            menuId: 'dashboard',
          },
      followUps: [
        'Cara ubah harga menu & cek stok bahan',
        'Cara tambah akun Kasir di Hak Akses',
        'Cara backup data toko di Pengaturan Toko',
      ],
    };
  }

  // 6. Hak Akses Akun, Tambah Kasir, Ganti / Reset Password
  if (
    matchesAny(q, [
      'hak akses',
      'tambah akun',
      'akun kasir',
      'tambah kasir',
      'password',
      'kata sandi',
      'ganti password',
      'lupa password',
      'reset password',
      'role',
      'izin',
    ])
  ) {
    if (!isOwner) {
      return {
        text: [
          `Pengelolaan akun pengguna dan pembagian izin di menu **Hak Akses Akun** hanya dapat dilakukan oleh **Owner**.`,
          `Jika Anda perlu mengganti atau mereset kata sandi:`,
          `1. Hubungi **Owner** toko untuk memperbarui password atau mengirim email reset dari menu **Hak Akses Akun**.`,
          `2. Atau jika berada di halaman login, klik tautan **Lupa Password?** untuk menerima instruksi reset ke email akun Anda.`,
        ].join('\n\n'),
        suggestedRoute: null,
        followUps: [
          'Menu apa saja yang bisa diakses Kasir?',
          'Cara catat transaksi penjualan baru',
          'Cara cek dan cari nota di Riwayat Transaksi',
        ],
      };
    }

    return {
      text: [
        `Anda dapat menambah akun Kasir baru, mengatur hak akses, maupun mengganti password melalui menu **Hak Akses Akun**:`,
        `**Cara Tambah Akun Kasir Baru:**`,
        `1. Buka menu **Hak Akses Akun** di sidebar.`,
        `2. Klik tombol **+ Tambah Akun** di kanan atas.`,
        `3. Masukkan **Nama Lengkap**, **Email** login, pilih role **Kasir**, dan buat **Password awal**.`,
        `4. Simpan akun — kasir dapat langsung masuk menggunakan email dan password tersebut (otomatis mendapat 4 menu kasir).`,
        `**Cara Ganti atau Reset Password:**`,
        `- Klik akun pada daftar pengguna, buka tab keamanan/password untuk **Ubah Password**, atau kirim tautan reset ke email pengguna. Di halaman login juga tersedia menu **Lupa Password?**.`,
      ].join('\n\n'),
      suggestedRoute: {
        path: '/kelola-hak-akses',
        label: 'Buka Hak Akses Akun',
        menuId: 'access-control',
      },
      followUps: [
        'Menu apa saja yang bisa diakses Owner dan Kasir?',
        'Cara atur profil dan jam operasional toko',
        'Cara baca Ringkasan Usaha & Laporan Keuangan',
      ],
    };
  }

  // 7. Menu, Harga, Produk, Resep & Stok Bahan
  if (
    matchesAny(q, [
      'harga',
      'stok',
      'bahan',
      'menu',
      'resep',
      'inventaris',
      'produk',
      'brownies',
      'eggroll',
      'kecimpring',
      'opak',
      'stik',
      'kemasan',
      'restock',
    ])
  ) {
    if (isOwner) {
      return {
        text: [
          `Semua daftar produk, harga jual, resep HPP, dan stok bahan dikelola di menu **Menu & Stok Bahan**:`,
          `- **5 Produk Utama Toko:** **Brownies** (Rp18.500), **Eggroll** (Rp18.000), **Kecimpring** (Rp16.500), **Opak** (Rp13.500), dan **Stik** (Rp13.500).`,
          `- **Cara Ubah Harga Menu:** Buka tab **Menu**, klik aksi **Edit** pada produk yang ingin diubah, perbarui **Harga Jual**, lalu simpan.`,
          `- **Cara Cek Stok & Restock:** Buka tab **Bahan Baku** atau **Kemasan** untuk memantau sisa stok, atau lihat panel **Perlu Restock** untuk item yang menipis dan lakukan penyesuaian stok saat belanja baru.`,
          `- **Kelola Resep HPP:** Klik **Kelola Resep** untuk mengatur komposisi bahan per produk sehingga HPP dan pengurangan stok berjalan otomatis.`,
        ].join('\n\n'),
        suggestedRoute: {
          path: '/menu-inventaris',
          label: 'Buka Menu & Stok Bahan',
          menuId: 'inventory',
        },
        followUps: [
          'Cara catat penjualan & pilih produk',
          'Cara baca Ringkasan Usaha & Laporan Keuangan',
          'Cara catat pengeluaran bahan baku',
        ],
      };
    }

    return {
      text: [
        `Sebagai **Kasir**, Anda dapat mengecek daftar harga produk dan sisa stok terkini melalui menu **Menu & Stok Bahan**:`,
        `1. Buka menu **Menu & Stok Bahan** di sidebar.`,
        `2. Gunakan tab **Menu** untuk melihat 5 produk aktif beserta harganya (**Brownies** Rp18.500, **Eggroll** Rp18.000, **Kecimpring** Rp16.500, **Opak** Rp13.500, **Stik** Rp13.500).`,
        `3. Gunakan tab **Bahan Baku** atau **Kemasan** (atau kolom pencarian) untuk melihat sisa stok yang masih tersedia.`,
        `- Catatan: Perubahan harga menu atau penyesuaian stok hanya bisa dilakukan oleh akun **Owner**.`,
      ].join('\n\n'),
      suggestedRoute: {
        path: '/menu-inventaris',
        label: 'Buka Menu & Stok Bahan',
        menuId: 'inventory',
      },
      followUps: [
        'Cara catat transaksi penjualan baru',
        'Perbedaan metode Tunai, Transfer & Shopee',
        'Cara cek dan cari nota di Riwayat Transaksi',
      ],
    };
  }

  // 8. Pengaturan Toko, Struk, Tema & Backup JSON
  if (
    matchesAny(q, [
      'pengaturan',
      'profil toko',
      'jam operasional',
      'jam buka',
      'printer',
      'ukuran struk',
      'backup',
      'cadangan',
      'restore',
      'dark mode',
      'tema',
      'notifikasi',
    ])
  ) {
    if (!isOwner) {
      return {
        text: [
          `Menu **Pengaturan Toko** (profil toko, jam operasional, pengaturan struk, dan backup JSON) hanya dapat diakses oleh **Owner**.`,
          `Untuk mengganti tampilan **Mode Terang / Mode Gelap** atau bahasa (**ID / EN**), Anda bisa langsung menekan tombol ikon matahari/bulan atau pemilih bahasa di bilah atas aplikasi.`,
        ].join('\n\n'),
        suggestedRoute: null,
        followUps: [
          'Cara catat transaksi penjualan baru',
          'Cara lihat harga & sisa stok produk',
          'Menu apa saja yang bisa diakses Kasir?',
        ],
      };
    }

    return {
      text: [
        `Seluruh konfigurasi toko tersedia di menu **Pengaturan Toko** yang terbagi menjadi 5 bagian:`,
        `1. **Profil & Jam:** Mengatur nama toko, alamat, status operasional (**Buka Normal / Pre-Order / Tutup Sementara**), dan jam buka harian.`,
        `2. **Kasir & Struk:** Mengatur koneksi printer thermal, ukuran kertas (**58mm / 80mm**), serta pesan catatan kaki di struk.`,
        `3. **Target & Pembukuan:** Mengatur target penjualan dan preferensi pembukuan toko.`,
        `4. **Perangkat & Notifikasi:** Mengatur peringatan stok menipis dan notifikasi operasional.`,
        `5. **Akun, Tema & Backup:** Mengunduh cadangan data (**Backup JSON**) atau memulihkan data toko.`,
      ].join('\n\n'),
      suggestedRoute: {
        path: '/pengaturan-gerai',
        label: 'Buka Pengaturan Toko',
        menuId: 'outlet-settings',
      },
      followUps: [
        'Cara tambah akun Kasir di Hak Akses',
        'Cara ubah harga menu & cek stok bahan',
        'Cara baca Ringkasan Usaha & Laporan Keuangan',
      ],
    };
  }

  // 9. Daftar Menu & Peran Owner vs Kasir
  if (
    matchesAny(q, [
      'daftar menu',
      'fitur apa',
      'bisa diakses',
      'menu kasir',
      'menu owner',
      'perbedaan owner',
      'cara pakai aplikasi',
      'panduan',
    ])
  ) {
    return {
      text: isOwner
        ? [
            `Sebagai **Owner**, Anda memiliki akses penuh ke **8 menu utama** PumpkinutFood Finance:`,
            `1. **Ringkasan Usaha:** Pantau omzet, laba bersih, grafik penjualan, dan menu terlaris.`,
            `2. **Catat Transaksi:** Input pemasukan penjualan (5 produk, 3 channel, 3 metode pembayaran) dan 6 kategori pengeluaran.`,
            `3. **Riwayat Transaksi:** Cari nota, cetak ulang struk, edit/batalkan transaksi, dan ekspor CSV.`,
            `4. **Laporan Keuangan:** Tinjau laba rugi, HPP resep, arus kas bank & laci, serta ekspor laporan.`,
            `5. **Menu & Stok Bahan:** Kelola 5 menu produk, harga jual, resep HPP, bahan baku, dan kemasan.`,
            `6. **Pengaturan Toko:** Atur profil toko, jam buka, printer struk, notifikasi, dan backup JSON.`,
            `7. **Hak Akses Akun:** Tambah akun Kasir, atur izin peran, dan reset password.`,
            `8. **Pusat Bantuan:** Asisten AI ini untuk panduan operasional kapan saja.`,
          ].join('\n\n')
        : [
            `Sebagai **Kasir**, Anda memiliki akses terfokus ke **4 menu utama** untuk kelancaran operasional harian:`,
            `1. **Catat Transaksi:** Mencatat penjualan 5 produk (**Brownies**, **Eggroll**, **Kecimpring**, **Opak**, **Stik**) serta pengeluaran operasional toko.`,
            `2. **Riwayat Transaksi:** Mencari nota/struk, memfilter riwayat transaksi, dan mencetak ulang struk.`,
            `3. **Menu & Stok Bahan:** Mengecek harga jual menu serta sisa stok bahan baku dan kemasan.`,
            `4. **Pusat Bantuan:** Bertanya kepada Asisten AI seputar cara penggunaan kasir dan pembukuan.`,
          ].join('\n\n'),
      suggestedRoute: buildRoleRoute(
        isOwner,
        { path: '/dashboard', label: 'Buka Ringkasan Usaha', menuId: 'dashboard' },
        { path: '/catat-transaksi', label: 'Buka Catat Transaksi', menuId: 'pos-entry' },
      ),
      followUps: isOwner
        ? [
            'Cara catat penjualan & pilih produk',
            'Cara baca Ringkasan Usaha & Laporan Keuangan',
            'Cara tambah akun Kasir di Hak Akses',
          ]
        : [
            'Cara catat transaksi penjualan baru',
            'Perbedaan metode Tunai, Transfer & Shopee',
            'Cara lihat harga & sisa stok produk',
          ],
    };
  }

  // 10. Sapaan / Ucapan Terima Kasih
  if (
    matchesAny(q, [
      'halo',
      'hai',
      'pagi',
      'siang',
      'sore',
      'malam',
      'terima kasih',
      'makasih',
      'thanks',
      'ok',
      'oke',
      'siap',
    ]) &&
    q.split(' ').length <= 5 &&
    !QUESTION_WORDS.some((w) => hasWord(q, w))
  ) {
    return {
      text: `Halo ${displayName}! Senang bisa membantu. Anda bisa langsung menanyakan cara mencatat transaksi, pengecekan nota, daftar harga & stok produk, atau panduan fitur lainnya di **PumpkinutFood Finance**.`,
      suggestedRoute: null,
      followUps: isOwner
        ? [
            'Cara catat penjualan & pilih produk',
            'Cara baca Ringkasan Usaha & Laporan Keuangan',
            'Cara tambah akun Kasir di Hak Akses',
          ]
        : [
            'Cara catat transaksi penjualan baru',
            'Perbedaan metode Tunai, Transfer & Shopee',
            'Cara cek dan cari nota di Riwayat Transaksi',
          ],
    };
  }

  // 11. Fallback natural & sopan untuk pertanyaan di luar topik spesifik
  return {
    text: [
      `Maaf ${displayName}, saya belum menemukan panduan yang persis cocok dengan pertanyaan **"${String(prompt || '').trim()}"**.`,
      isOwner
        ? `Saya siap membantu seputar operasional **PumpkinutFood Finance**, mulai dari pencatatan penjualan & pengeluaran, perbedaan metode **Tunai / Transfer / Shopee**, pelacakan nota, pengelolaan harga menu & stok bahan, pembacaan **Laporan Keuangan**, hingga **Pengaturan Toko** dan **Hak Akses Akun**.`
        : `Saya siap membantu seputar operasional **Kasir PumpkinutFood Finance**, mulai dari cara mencatat transaksi penjualan & pengeluaran, perbedaan metode **Tunai / Transfer / Shopee**, pencarian nota di **Riwayat Transaksi**, hingga pengecekan harga & sisa stok produk.`,
      `Silakan pilih salah satu topik di bawah ini atau tulis pertanyaan Anda dengan kata kunci yang lebih spesifik.`,
    ].join('\n\n'),
    suggestedRoute: null,
    followUps: isOwner
      ? [
          'Cara catat penjualan & pilih produk',
          'Cara baca Ringkasan Usaha & Laporan Keuangan',
          'Cara ubah harga menu & cek stok bahan',
        ]
      : [
          'Cara catat transaksi penjualan baru',
          'Perbedaan metode Tunai, Transfer & Shopee',
          'Cara lihat harga & sisa stok produk',
        ],
  };
}

/**
 * Main Help Assistant entry point.
 *
 * @param {Object} params
 * @param {string} params.prompt
 * @param {Array<{role: string, text: string}>} [params.history]
 * @param {'owner'|'cashier'} [params.userRole]
 * @param {string} [params.userName]
 * @returns {Promise<{ text: string, suggestedRoute: { path: string, label: string, menuId?: string } | null, followUps: string[] }>}
 */
export async function askHelpAssistant({
  prompt,
  history = [],
  userRole = 'cashier',
  userName = '',
} = {}) {
  void history;

  // ============================================================================
  // [BACKEND INTEGRATION HOOK]
  // Di tahap integrasi berikutnya, ganti pemanggilan lokal di bawah ini dengan
  // request ke Supabase Edge Function / Gemini API (misal `supabase.functions.invoke('help-assistant', { body: { prompt, history, userRole, userName } })`)
  // dengan tetap mengembalikan struktur `{ text, suggestedRoute, followUps }`.
  // ============================================================================

  // Simulasi jeda pemrosesan singkat agar transisi indikator "Sedang menyiapkan jawaban..." terasa natural
  await new Promise((resolve) => {
    window.setTimeout(resolve, 420);
  });

  return resolveLocalAssistantResponse({
    prompt,
    userRole,
    userName,
  });
}
