import { INITIAL_ROLE_PERMISSIONS } from './staffData';

export const ROLE_DEFAULT_MENUS = {
  owner: [
    'dashboard',
    'pos-entry',
    'transactions',
    'reports',
    'inventory',
    'suppliers',
    'staff',
    'reviews',
    'outlet-settings',
    'access-control',
    'help-center',
  ],
  manager: [
    'dashboard',
    'pos-entry',
    'transactions',
    'reports',
    'inventory',
    'suppliers',
    'staff',
    'reviews',
    'outlet-settings',
    'access-control',
    'help-center',
  ],
  supervisor: [
    'dashboard',
    'pos-entry',
    'transactions',
    'reports',
    'inventory',
    'suppliers',
    'staff',
    'reviews',
    'help-center',
  ],
  cashier: ['pos-entry', 'transactions', 'inventory', 'staff', 'reviews', 'help-center'],
  kitchen: ['inventory', 'staff', 'help-center'],
  logistics: ['inventory', 'suppliers', 'staff', 'help-center'],
};

export const ROLE_DEFAULT_LANDING_ROUTE = {
  owner: '/dashboard',
  manager: '/dashboard',
  supervisor: '/dashboard',
  cashier: '/catat-transaksi',
  kitchen: '/menu-inventaris',
  logistics: '/menu-inventaris',
};

export const ROUTE_TO_MENU_MAP = {
  '/dashboard': 'dashboard',
  '/catat-transaksi': 'pos-entry',
  '/riwayat-transaksi': 'transactions',
  '/laporan-keuangan': 'reports',
  '/menu-inventaris': 'inventory',
  '/manajemen-supplier': 'suppliers',
  '/mitra-gerai-staf': 'staff',
  '/ulasan-kepuasan': 'reviews',
  '/pengaturan-gerai': 'outlet-settings',
  '/kelola-hak-akses': 'access-control',
  '/hak-akses': 'access-control',
  '/pusat-bantuan': 'help-center',
};

export function normalizeRoleKey(roleId) {
  const raw = String(roleId || 'cashier').trim().toLowerCase();
  if (raw === 'admin') return 'manager';
  if (raw === 'kasir') return 'cashier';
  if (raw === 'finance' || raw === 'accounting') return 'supervisor';
  if (raw === 'inventory') return 'logistics';
  if (ROLE_DEFAULT_MENUS[raw]) return raw;
  return 'cashier';
}

export function computeEffectivePermissions({
  roleId = 'cashier',
  roleMatrix = null,
  customPermissions = null,
  staffOverrideCapabilities = null,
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
  const staffCaps =
    staffOverrideCapabilities && typeof staffOverrideCapabilities === 'object'
      ? staffOverrideCapabilities
      : {};

  const merged = {
    ...defaultRoleCaps,
    ...dbRoleCaps,
    ...customCaps,
    ...staffCaps,
  };

  if (normRole === 'owner') {
    return {
      ...merged,
      view: true,
      create: true,
      update: true,
      archive: true,
      approve: true,
      export: true,
      financial_access: true,
      shift_management: true,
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

  // Explicit per-menu override key inside custom_permissions / role capabilities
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

  // Capability-driven dynamic unlocks & restrictions from Matriks Role / Kelola
  if (menuId === 'access-control') {
    return Boolean(perms.staff_management);
  }
  if (menuId === 'reports') {
    return Boolean(perms.financial_access);
  }
  if (menuId === 'outlet-settings') {
    return normRole === 'manager' || Boolean(perms.staff_management);
  }
  if (menuId === 'pos-entry') {
    if (normRole === 'kitchen' || normRole === 'logistics') {
      return Boolean(perms.shift_management && perms.create);
    }
    return Boolean(perms.create);
  }
  if (menuId === 'staff') {
    if (normRole === 'cashier') {
      return Boolean(perms.shift_management || perms.staff_management);
    }
    return Boolean(
      ROLE_DEFAULT_MENUS[normRole]?.includes('staff') ||
        perms.shift_management ||
        perms.staff_management,
    );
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
  const preferred = ROLE_DEFAULT_LANDING_ROUTE[normRole] || '/dashboard';
  if (canAccessRoute(preferred, normRole, permissions)) {
    return preferred;
  }

  const priorityOrder = [
    '/dashboard',
    '/catat-transaksi',
    '/riwayat-transaksi',
    '/menu-inventaris',
    '/manajemen-supplier',
    '/mitra-gerai-staf',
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
