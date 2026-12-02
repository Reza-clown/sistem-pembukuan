export const AUTH_CONTEXT_CACHE_KEY = 'pumpkinut_auth_ctx_v1';
export const DASHBOARD_SWR_CACHE_KEY = 'pumpkinut_dashboard_swr_v1';
export const WORKSPACE_MASTER_CACHE_KEY = 'pumpkinut_workspace_cache_v1';

function safeParseJson(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function safeReadStorage(key) {
  if (typeof window === 'undefined') return null;
  try {
    return safeParseJson(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

function safeWriteStorage(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
}

function safeRemoveStorage(key) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions.
  }
}

export function readAuthContextCache(userId = null) {
  const cached = safeReadStorage(AUTH_CONTEXT_CACHE_KEY);
  if (!cached || !cached.userId) return null;
  if (userId && cached.userId !== userId) return null;
  return cached;
}

export function writeAuthContextCache({
  userId,
  profile,
  roleInfo,
  storeSettings,
  permissions,
}) {
  if (!userId || !permissions) return;
  safeWriteStorage(AUTH_CONTEXT_CACHE_KEY, {
    userId,
    profile: profile || null,
    roleInfo: roleInfo || null,
    storeSettings: storeSettings || null,
    permissions,
    savedAt: Date.now(),
  });
}

export function readDashboardSwrStore() {
  const cached = safeReadStorage(DASHBOARD_SWR_CACHE_KEY);
  if (!cached) {
    return { entries: {}, recentTransactions: [], savedAt: 0 };
  }
  return {
    entries:
      cached.entries && typeof cached.entries === 'object' ? cached.entries : {},
    recentTransactions: Array.isArray(cached.recentTransactions)
      ? cached.recentTransactions
      : [],
    savedAt: Number(cached.savedAt) || 0,
  };
}

export function writeDashboardSwrEntry(cacheKey, data, fetchedAt = Date.now()) {
  if (!cacheKey || !data) return;
  const current = readDashboardSwrStore();
  const nextEntries = { ...current.entries, [cacheKey]: { data, fetchedAt } };
  // Keep at most 8 cached period+chartMode views in localStorage to stay compact
  const keys = Object.keys(nextEntries);
  if (keys.length > 8) {
    keys
      .sort(
        (a, b) =>
          (nextEntries[a]?.fetchedAt || 0) - (nextEntries[b]?.fetchedAt || 0),
      )
      .slice(0, keys.length - 8)
      .forEach((oldKey) => {
        delete nextEntries[oldKey];
      });
  }
  safeWriteStorage(DASHBOARD_SWR_CACHE_KEY, {
    ...current,
    entries: nextEntries,
    savedAt: Date.now(),
  });
}

export function writeDashboardRecentTransactions(transactions = []) {
  if (!Array.isArray(transactions)) return;
  const current = readDashboardSwrStore();
  safeWriteStorage(DASHBOARD_SWR_CACHE_KEY, {
    ...current,
    recentTransactions: transactions.slice(0, 15),
    savedAt: Date.now(),
  });
}

export function clearDashboardSwrStore() {
  safeRemoveStorage(DASHBOARD_SWR_CACHE_KEY);
}

export function readWorkspaceMasterCache() {
  const cached = safeReadStorage(WORKSPACE_MASTER_CACHE_KEY);
  if (!cached) return null;
  return cached;
}

export function writeWorkspaceMasterCache(state) {
  if (!state || typeof state !== 'object') return;
  safeWriteStorage(WORKSPACE_MASTER_CACHE_KEY, {
    userId: state.activeUserId || null,
    products: Array.isArray(state.products) ? state.products : [],
    inventoryItems: Array.isArray(state.inventoryItems)
      ? state.inventoryItems
      : [],
    inventoryCustomCategories: Array.isArray(state.inventoryCustomCategories)
      ? state.inventoryCustomCategories
      : [],
    recipes: Array.isArray(state.recipes) ? state.recipes : [],
    transactionCategories: Array.isArray(state.transactionCategories)
      ? state.transactionCategories
      : [],
    roles: Array.isArray(state.roles) ? state.roles : [],
    profiles: Array.isArray(state.profiles) ? state.profiles : [],
    rolePermissionsMatrix:
      state.rolePermissionsMatrix &&
      typeof state.rolePermissionsMatrix === 'object'
        ? state.rolePermissionsMatrix
        : {},
    cashRegisterShift: state.cashRegisterShift || null,
    financialAdjustments: Array.isArray(state.financialAdjustments)
      ? state.financialAdjustments.slice(0, 80)
      : [],
    financialAccountOverrides:
      state.financialAccountOverrides &&
      typeof state.financialAccountOverrides === 'object'
        ? state.financialAccountOverrides
        : {},
    recentTransactions: Array.isArray(state.transactions)
      ? state.transactions.slice(0, 25)
      : [],
    savedAt: Date.now(),
  });
}

export function clearAllSwrCaches() {
  safeRemoveStorage(AUTH_CONTEXT_CACHE_KEY);
  safeRemoveStorage(DASHBOARD_SWR_CACHE_KEY);
  safeRemoveStorage(WORKSPACE_MASTER_CACHE_KEY);
}
