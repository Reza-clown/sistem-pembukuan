export const SIDEBAR_CATEGORY_STORAGE_KEY = 'pumpkinut_sidebar_categories_v1';

export const SIDEBAR_CATEGORIES = [
  {
    id: 'overview',
    labelId: 'IKHTISAR',
    labelEn: 'OVERVIEW',
    items: [
      {
        id: 'dashboard',
        route: '/dashboard',
        icon: 'LayoutGrid',
        labelId: 'Dashboard',
        labelEn: 'Dashboard',
        requiredCapability: 'view',
      },
    ],
  },
  {
    id: 'operations',
    labelId: 'OPERASIONAL GERAI',
    labelEn: 'OUTLET OPERATIONS',
    items: [
      {
        id: 'inventory',
        route: '/menu-inventaris',
        icon: 'Package',
        labelId: 'Menu & Inventaris',
        labelEn: 'Menu & Inventory',
        requiredCapability: 'view',
      },
      {
        id: 'suppliers',
        route: '/manajemen-supplier',
        icon: 'Truck',
        labelId: 'Manajemen Supplier',
        labelEn: 'Supplier Management',
        requiredCapability: 'view',
      },
      {
        id: 'staff',
        route: '/mitra-gerai-staf',
        icon: 'Users',
        labelId: 'Tim Gerai & Staf',
        labelEn: 'Team & Staff',
        requiredCapability: 'view',
      },
    ],
  },
  {
    id: 'finance',
    labelId: 'KASIR & KEUANGAN',
    labelEn: 'POS & FINANCE',
    items: [
      {
        id: 'pos-entry',
        route: '/catat-transaksi',
        icon: 'Receipt',
        labelId: 'Catat Transaksi',
        labelEn: 'Record Transaction',
        requiredCapability: 'create',
      },
      {
        id: 'transactions',
        route: '/riwayat-transaksi',
        icon: 'History',
        labelId: 'Riwayat Transaksi',
        labelEn: 'Transaction History',
        requiredCapability: 'view',
      },
      {
        id: 'reports',
        route: '/laporan-keuangan',
        icon: 'BarChart3',
        labelId: 'Laporan Keuangan',
        labelEn: 'Financial Reports',
        requiredCapability: 'financial_access',
      },
      {
        id: 'integrations',
        route: '/integrasi-qris-bank',
        icon: 'QrCode',
        labelId: 'Integrasi QRIS & Bank',
        labelEn: 'QRIS & Bank Sync',
        requiredCapability: 'financial_access',
      },
    ],
  },
  {
    id: 'customers',
    labelId: 'PELANGGAN',
    labelEn: 'CUSTOMERS',
    items: [
      {
        id: 'reviews',
        route: '/ulasan-kepuasan',
        icon: 'Star',
        labelId: 'Ulasan & Kepuasan',
        labelEn: 'Reviews & Satisfaction',
        requiredCapability: 'view',
      },
    ],
  },
  {
    id: 'account-system',
    labelId: 'AKUN & SISTEM',
    labelEn: 'ACCOUNT & SYSTEM',
    items: [
      {
        id: 'outlet-settings',
        route: '/pengaturan-gerai',
        icon: 'Settings',
        labelId: 'Pengaturan Gerai',
        labelEn: 'Outlet Settings',
        requiredCapability: 'update',
      },
      {
        id: 'access-control',
        route: '/kelola-hak-akses',
        icon: 'ShieldCheck',
        labelId: 'Kelola Hak Akses',
        labelEn: 'Access Control',
        requiredCapability: 'staff_management',
      },
      {
        id: 'help-center',
        route: '/pusat-bantuan',
        icon: 'LifeBuoy',
        labelId: 'Pusat Bantuan',
        labelEn: 'Help Center',
        requiredCapability: 'view',
      },
    ],
  },
];

export const SIDEBAR_FOOTER_ITEMS = [
  {
    id: 'logout',
    route: '/login',
    icon: 'LogOut',
    labelId: 'Keluar Sistem',
    labelEn: 'Sign Out',
  },
];

export const MENU_ROUTE_MAP = SIDEBAR_CATEGORIES.reduce((acc, category) => {
  for (const item of category.items) {
    acc[item.id] = item.route;
  }
  return acc;
}, {});

export function getDefaultOpenCategories() {
  return SIDEBAR_CATEGORIES.reduce((acc, category) => {
    acc[category.id] = true;
    return acc;
  }, {});
}

export function findCategoryIdByMenuId(menuId) {
  if (!menuId) return null;
  const found = SIDEBAR_CATEGORIES.find((category) =>
    category.items.some((item) => item.id === menuId),
  );
  return found ? found.id : null;
}

export function resolveActiveMenuId(activeMenu, pathname) {
  if (pathname) {
    for (const category of SIDEBAR_CATEGORIES) {
      const matchedByRoute = category.items.find((item) => item.route === pathname);
      if (matchedByRoute) {
        if (matchedByRoute.id === 'dashboard' && activeMenu) {
          return activeMenu;
        }
        return matchedByRoute.id;
      }
    }
  }
  return activeMenu || 'dashboard';
}

export function filterCategoriesByAccess(categories, userPermissions = null) {
  if (!userPermissions || typeof userPermissions !== 'object') {
    return categories;
  }
  return categories
    .map((category) => ({
      ...category,
      items: category.items.filter(
        (item) =>
          !item.requiredCapability || Boolean(userPermissions[item.requiredCapability]),
      ),
    }))
    .filter((category) => category.items.length > 0);
}
