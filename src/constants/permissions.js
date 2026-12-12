export const PERMISSION_CAPABILITIES = [
  {
    id: 'view',
    group: 'data',
    labelId: 'Lihat Data',
    labelEn: 'View',
    descId: 'Membaca daftar transaksi, stok menu & bahan, serta ringkasan operasional toko.',
    descEn: 'Read transactions, menu inventory, and store operational summaries.',
  },
  {
    id: 'create',
    group: 'data',
    labelId: 'Tambah Data',
    labelEn: 'Create',
    descId: 'Mencatat transaksi kasir, pemasukan, pengeluaran, serta entri menu & bahan.',
    descEn: 'Create POS transactions, income/expense entries, and menu or stock items.',
  },
  {
    id: 'update',
    group: 'data',
    labelId: 'Ubah Data',
    labelEn: 'Update',
    descId: 'Memperbarui entri transaksi, harga produk, atau penyesuaian stok.',
    descEn: 'Edit existing transactions, product prices, or stock adjustments.',
  },
  {
    id: 'archive',
    group: 'data',
    labelId: 'Arsip / Nonaktifkan',
    labelEn: 'Archive / Deactivate',
    descId: 'Menonaktifkan item menu, akun pengguna, atau mengarsipkan catatan lama.',
    descEn: 'Deactivate menu items, user accounts, or archive historical records.',
  },
  {
    id: 'export',
    group: 'management',
    labelId: 'Ekspor Rekap',
    labelEn: 'Export',
    descId: 'Mengunduh laporan CSV/Excel/PDF untuk transaksi dan pembukuan toko.',
    descEn: 'Download CSV/Excel/PDF exports for transactions and store bookkeeping.',
  },
  {
    id: 'financial_access',
    group: 'management',
    labelId: 'Akses Laporan Keuangan',
    labelEn: 'Financial Access',
    descId: 'Membuka ringkasan usaha, laporan laba rugi, dan nilai persediaan toko.',
    descEn: 'Access business overview, profit/loss reports, and inventory valuation.',
  },
  {
    id: 'staff_management',
    group: 'management',
    labelId: 'Kelola Anggota & Izin',
    labelEn: 'Access & Account Management',
    descId: 'Mengelola pengaturan toko, akun pengguna email, role RBAC, dan reset password.',
    descEn: 'Manage store settings, email user accounts, RBAC roles, and password resets.',
  },
];

export const PERMISSION_ROLES = [
  {
    id: 'owner',
    labelId: 'Owner',
    labelEn: 'Owner',
    descId: 'Akses penuh ke seluruh operasional toko, pengaturan, akun pengguna, dan laporan keuangan.',
    descEn: 'Full access across store operations, settings, user accounts, and financial reports.',
    scopeId: 'Toko Utama (Penuh)',
    scopeEn: 'Main Store (Full)',
  },
  {
    id: 'cashier',
    labelId: 'Kasir',
    labelEn: 'Cashier',
    descId: 'Mencatat transaksi kasir, melihat riwayat transaksi, dan membaca stok menu & bahan.',
    descEn: 'Records POS transactions, views transaction history, and reads menu & stock inventory.',
    scopeId: 'Kasir & Operasional Harian',
    scopeEn: 'Cashier & Daily Operations',
  },
];

export const INITIAL_ROLE_PERMISSIONS = {
  owner: {
    view: true,
    create: true,
    update: true,
    archive: true,
    export: true,
    financial_access: true,
    staff_management: true,
  },
  cashier: {
    view: true,
    create: true,
    update: false,
    archive: false,
    export: false,
    financial_access: false,
    staff_management: false,
  },
};

export const ROLE_DEFAULT_MENUS = {
  owner: [
    'dashboard',
    'pos-entry',
    'transactions',
    'customers',
    'sellers',
    'reports',
    'inventory',
    'outlet-settings',
    'access-control',
    'help-center',
  ],
  cashier: ['pos-entry', 'transactions', 'customers', 'sellers', 'inventory', 'help-center'],
};

export const ROLE_DEFAULT_LANDING_ROUTE = {
  owner: '/dashboard',
  cashier: '/catat-transaksi',
};

export const ROUTE_TO_MENU_MAP = {
  '/dashboard': 'dashboard',
  '/catat-transaksi': 'pos-entry',
  '/riwayat-transaksi': 'transactions',
  '/pelanggan': 'customers',
  '/seller': 'sellers',
  '/laporan-keuangan': 'reports',
  '/menu-inventaris': 'inventory',
  '/pengaturan-gerai': 'outlet-settings',
  '/kelola-hak-akses': 'access-control',
  '/hak-akses': 'access-control',
  '/pusat-bantuan': 'help-center',
};

export function normalizeRoleKey(roleId) {
  const raw = String(roleId || 'cashier').trim().toLowerCase();
  if (raw === 'owner') return 'owner';
  return 'cashier';
}

export function computeEffectivePermissions({
  roleId = 'cashier',
  roleMatrix = null,
  customPermissions = null,
} = {}) {
  const normRole = normalizeRoleKey(roleId);
  const defaultRoleCaps =
    INITIAL_ROLE_PERMISSIONS[normRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const dbRoleCaps =
    roleMatrix && typeof roleMatrix === 'object' && roleMatrix[normRole]
      ? roleMatrix[normRole]
      : {};
  const customCaps =
    customPermissions && typeof customPermissions === 'object'
      ? customPermissions
      : {};

  const rawMerged = {
    ...defaultRoleCaps,
    ...dbRoleCaps,
    ...customCaps,
  };

  const merged = PERMISSION_CAPABILITIES.reduce((acc, cap) => {
    acc[cap.id] = Boolean(rawMerged[cap.id]);
    return acc;
  }, {});

  // Keep any explicit menu_* boolean overrides intact
  for (const [key, value] of Object.entries(rawMerged)) {
    if (key.startsWith('menu_') && typeof value === 'boolean') {
      merged[key] = value;
    }
  }

  if (normRole === 'owner') {
    return {
      ...merged,
      view: true,
      create: true,
      update: true,
      archive: true,
      export: true,
      financial_access: true,
      staff_management: true,
    };
  }

  return merged;
}

export function canAccessMenu(menuId, roleId = 'owner', permissions = null) {
  if (!menuId) return true;
  if (menuId === 'logout') return true;
  if (menuId === 'help-center') return true;

  const normRole = normalizeRoleKey(roleId);
  const perms =
    permissions && typeof permissions === 'object'
      ? permissions
      : INITIAL_ROLE_PERMISSIONS[normRole] || INITIAL_ROLE_PERMISSIONS.cashier;

  const explicitKey = `menu_${menuId.replace(/-/g, '_')}`;
  if (typeof perms[explicitKey] === 'boolean') {
    return perms[explicitKey];
  }

  if (normRole === 'owner') {
    if (menuId === 'access-control' || menuId === 'dashboard') return true;
    return perms.view !== false;
  }

  if (perms.view === false) {
    return false;
  }

  if (menuId === 'access-control' || menuId === 'outlet-settings') {
    return Boolean(perms.staff_management);
  }
  if (menuId === 'reports' || menuId === 'dashboard') {
    return Boolean(perms.financial_access);
  }
  if (menuId === 'pos-entry') {
    return Boolean(perms.create);
  }

  const allowedByRole = ROLE_DEFAULT_MENUS[normRole] || ROLE_DEFAULT_MENUS.cashier;
  return allowedByRole.includes(menuId);
}

export function canAccessRoute(pathname, roleId = 'owner', permissions = null) {
  const cleanPath = String(pathname || '').split('?')[0];
  const menuId = ROUTE_TO_MENU_MAP[cleanPath];
  if (!menuId) return true;
  return canAccessMenu(menuId, roleId, permissions);
}

export function getDefaultLandingRoute(roleId = 'owner', permissions = null) {
  const normRole = normalizeRoleKey(roleId);
  const preferred = ROLE_DEFAULT_LANDING_ROUTE[normRole] || '/catat-transaksi';
  if (canAccessRoute(preferred, normRole, permissions)) {
    return preferred;
  }

  const priorityOrder = [
    '/dashboard',
    '/catat-transaksi',
    '/riwayat-transaksi',
    '/menu-inventaris',
    '/laporan-keuangan',
    '/pusat-bantuan',
  ];
  return (
    priorityOrder.find((route) => canAccessRoute(route, normRole, permissions)) ||
    '/pusat-bantuan'
  );
}

export function filterSidebarCategoriesByRole(
  categories,
  roleId = 'owner',
  permissions = null,
) {
  return categories
    .map((category) => ({
      ...category,
      items: category.items.filter((item) =>
        canAccessMenu(item.id, roleId, permissions),
      ),
    }))
    .filter((category) => category.items.length > 0);
}
