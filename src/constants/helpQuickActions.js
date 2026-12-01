import { canAccessMenu, normalizeRoleKey } from './permissions';

/**
 * Menu shortcuts shown in the "Pintasan Menu" dropdown in Pusat Bantuan.
 * Filtered at runtime with `canAccessMenu` (7 for Owner, 3 for Kasir).
 */
export const HELP_MENU_SHORTCUTS = [
  {
    menuId: 'dashboard',
    route: '/dashboard',
    icon: 'LayoutGrid',
    label: 'Ringkasan Usaha',
    desc: 'Omzet, laba bersih & grafik toko',
  },
  {
    menuId: 'pos-entry',
    route: '/catat-transaksi',
    icon: 'Receipt',
    label: 'Catat Transaksi',
    desc: 'Input penjualan & pengeluaran',
  },
  {
    menuId: 'transactions',
    route: '/riwayat-transaksi',
    icon: 'History',
    label: 'Riwayat Transaksi',
    desc: 'Cari nota & cetak ulang struk',
  },
  {
    menuId: 'reports',
    route: '/laporan-keuangan',
    icon: 'BarChart3',
    label: 'Laporan Keuangan',
    desc: 'Laba rugi, HPP & arus kas',
  },
  {
    menuId: 'inventory',
    route: '/menu-inventaris',
    icon: 'Package',
    label: 'Menu & Stok Bahan',
    desc: 'Harga menu, resep & sisa stok',
  },
  {
    menuId: 'outlet-settings',
    route: '/pengaturan-gerai',
    icon: 'Settings',
    label: 'Pengaturan Toko',
    desc: 'Profil, jam buka, struk & backup',
  },
  {
    menuId: 'access-control',
    route: '/kelola-hak-akses',
    icon: 'ShieldCheck',
    label: 'Hak Akses Akun',
    desc: 'Kelola akun kasir & password',
  },
];

export function getAccessibleHelpMenuShortcuts(userRole = 'cashier', permissions = null) {
  const roleKey = normalizeRoleKey(userRole);
  return HELP_MENU_SHORTCUTS.filter((item) =>
    canAccessMenu(item.menuId, roleKey, permissions),
  );
}

/**
 * Role-specific quick topics for the "Topik Cepat" popover (4 items per role).
 */
export const HELP_QUICK_TOPICS = {
  owner: [
    {
      id: 'owner-pos',
      title: 'Catat Transaksi',
      subtitle: 'Panduan catat penjualan, produk & metode bayar',
      prompt: 'Cara catat penjualan & pilih produk',
    },
    {
      id: 'owner-inventory',
      title: 'Menu & Stok',
      subtitle: 'Tambah/ubah harga menu & pantau stok bahan',
      prompt: 'Cara ubah harga menu & cek stok bahan',
    },
    {
      id: 'owner-reports',
      title: 'Laporan & Omzet',
      subtitle: 'Baca Ringkasan Usaha & ekspor Laporan Keuangan',
      prompt: 'Cara baca Ringkasan Usaha & Laporan Keuangan',
    },
    {
      id: 'owner-account-store',
      title: 'Akun & Toko',
      subtitle: 'Tambah akun Kasir & ubah pengaturan toko',
      prompt: 'Cara tambah akun Kasir di Hak Akses',
    },
  ],
  cashier: [
    {
      id: 'cashier-pos',
      title: 'Catat Penjualan',
      subtitle: 'Langkah cepat input transaksi kasir',
      prompt: 'Cara catat transaksi penjualan baru',
    },
    {
      id: 'cashier-payment',
      title: 'Metode Pembayaran',
      subtitle: 'Aturan Tunai, Transfer Bank & ShopeePay/Transfer Shopee',
      prompt: 'Perbedaan metode Tunai, Transfer & Shopee',
    },
    {
      id: 'cashier-history',
      title: 'Cek Riwayat Nota',
      subtitle: 'Cari transaksi & cetak ulang struk',
      prompt: 'Cara cek dan cari nota di Riwayat Transaksi',
    },
    {
      id: 'cashier-stock',
      title: 'Harga & Stok',
      subtitle: 'Cek harga menu & ketersediaan produk',
      prompt: 'Cara lihat harga & sisa stok produk',
    },
  ],
};

export function getHelpQuickTopics(userRole = 'cashier') {
  const roleKey = normalizeRoleKey(userRole);
  return HELP_QUICK_TOPICS[roleKey] || HELP_QUICK_TOPICS.cashier;
}

/**
 * Context-aware 3 quick suggestions inside the Slide-Over Drawer,
 * tailored by the active route and strictly respecting RBAC role.
 */
export function getDrawerContextualSuggestions(pathname = '/', userRole = 'cashier') {
  const roleKey = normalizeRoleKey(userRole);
  const isOwner = roleKey === 'owner';
  const cleanPath = String(pathname || '').split('?')[0];

  if (cleanPath === '/catat-transaksi') {
    return isOwner
      ? [
          'Cara catat penjualan & pilih produk',
          'Perbedaan metode Tunai, Transfer & Shopee',
          'Cara catat pengeluaran toko',
        ]
      : [
          'Cara catat transaksi penjualan baru',
          'Perbedaan metode Tunai, Transfer & Shopee',
          'Cara catat pengeluaran toko',
        ];
  }

  if (cleanPath === '/riwayat-transaksi') {
    return isOwner
      ? [
          'Cara cek dan cari nota di Riwayat Transaksi',
          'Cara edit atau batalkan transaksi (Void)',
          'Perbedaan metode Tunai, Transfer & Shopee',
        ]
      : [
          'Cara cek dan cari nota di Riwayat Transaksi',
          'Cara catat transaksi penjualan baru',
          'Perbedaan metode Tunai, Transfer & Shopee',
        ];
  }

  if (cleanPath === '/menu-inventaris') {
    return isOwner
      ? [
          'Cara ubah harga menu & cek stok bahan',
          'Cara kelola resep HPP & pantau restock',
          'Cara catat penjualan & pilih produk',
        ]
      : [
          'Cara lihat harga & sisa stok produk',
          'Cara catat transaksi penjualan baru',
          'Cara cek dan cari nota di Riwayat Transaksi',
        ];
  }

  if (isOwner && cleanPath === '/laporan-keuangan') {
    return [
      'Cara baca Ringkasan Usaha & Laporan Keuangan',
      'Perbedaan metode Tunai, Transfer & Shopee',
      'Cara catat pengeluaran toko',
    ];
  }

  if (isOwner && cleanPath === '/dashboard') {
    return [
      'Cara baca Ringkasan Usaha & Laporan Keuangan',
      'Cara catat penjualan & pilih produk',
      'Cara ubah harga menu & cek stok bahan',
    ];
  }

  if (isOwner && cleanPath === '/pengaturan-gerai') {
    return [
      'Cara atur profil, jam buka & backup JSON di Pengaturan Toko',
      'Cara tambah akun Kasir di Hak Akses',
      'Cara baca Ringkasan Usaha & Laporan Keuangan',
    ];
  }

  if (isOwner && (cleanPath === '/kelola-hak-akses' || cleanPath === '/hak-akses')) {
    return [
      'Cara tambah akun Kasir di Hak Akses',
      'Cara ganti atau reset password akun',
      'Menu apa saja yang bisa diakses Owner dan Kasir?',
    ];
  }

  return isOwner
    ? [
        'Cara catat penjualan & pilih produk',
        'Cara baca Ringkasan Usaha & Laporan Keuangan',
        'Cara ubah harga menu & cek stok bahan',
      ]
    : [
        'Cara catat transaksi penjualan baru',
        'Perbedaan metode Tunai, Transfer & Shopee',
        'Cara cek dan cari nota di Riwayat Transaksi',
      ];
}
