import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
  translateErrorMessage,
} from './supabaseClient';
import {
  mapAuditLogFromDb,
  mapCustomerFromDb,
  mapInventoryItemFromDb,
  mapNotificationFromDb,
  mapProductFromDb,
  mapRecipeFromDb,
  mapRoleFromDb,
  mapStockMovementFromDb,
  mapStoreSettingsFromDb,
  mapSupportTicketFromDb,
  mapTransactionFromDb,
} from './supabaseMappers';
import { mergeWithBrowserThemePreference } from '../context/themeStore';
import {
  clearAllSwrCaches,
  readWorkspaceMasterCache,
  writeWorkspaceMasterCache,
} from './swrCache';

export const DATA_SYNC_EVENT = 'pumpkinut:data-synced';

function createInitialDbState() {
  const cached = readWorkspaceMasterCache();
  return {
    hydrated: false,
    hydrating: false,
    allTransactionsHydrated: false,
    lastHydratedAt: null,
    lastError: null,
    activeUserId: cached?.userId || null,
    activeUserEmail: null,
    profile: null,
    activeRole: null,
    profiles: Array.isArray(cached?.profiles) ? cached.profiles : [],
    storeSettings: null,
    roles: Array.isArray(cached?.roles) ? cached.roles : [],
    rolePermissionsMatrix:
      cached?.rolePermissionsMatrix &&
      typeof cached.rolePermissionsMatrix === 'object'
        ? cached.rolePermissionsMatrix
        : {},
    accessAuditLogs: [],
    products: Array.isArray(cached?.products) ? cached.products : [],
    customers: Array.isArray(cached?.customers) ? cached.customers : [],
    inventoryItems: Array.isArray(cached?.inventoryItems)
      ? cached.inventoryItems
      : [],
    inventoryCustomCategories: Array.isArray(cached?.inventoryCustomCategories)
      ? cached.inventoryCustomCategories
      : [],
    recipes: Array.isArray(cached?.recipes) ? cached.recipes : [],
    stockMovements: [],
    transactionCategories: Array.isArray(cached?.transactionCategories)
      ? cached.transactionCategories
      : [],
    transactions: Array.isArray(cached?.recentTransactions)
      ? cached.recentTransactions
      : [],
    draftTransactions: [],
    financialAdjustments: Array.isArray(cached?.financialAdjustments)
      ? cached.financialAdjustments
      : [],
    financialAccountOverrides:
      cached?.financialAccountOverrides &&
      typeof cached.financialAccountOverrides === 'object'
        ? cached.financialAccountOverrides
        : {},
    supportTickets: [],
    helpPreferences: { bookmarkedIds: [], feedbackVotes: {} },
    dailyChecklist: { date: '', completedIds: [] },
    notifications: [],
    monthlySummary: [],
    auditLogs: [],
  };
}

export async function fetchRecentTransactionsFromSupabase(client, limit = 50) {
  const res = await client
    .from('transactions')
    .select('*')
    .neq('status', 'draft')
    .order('transaction_date', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);

  if (res.error) {
    return { data: null, error: res.error };
  }

  return { data: res.data || [], error: null };
}

export async function fetchAllTransactionsFromSupabase(client) {
  const pageSize = 1000;
  const firstRes = await client
    .from('transactions')
    .select('*', { count: 'exact' })
    .neq('status', 'draft')
    .order('transaction_date', { ascending: false })
    .order('id', { ascending: false })
    .range(0, pageSize - 1);

  if (firstRes.error) {
    return { data: null, error: firstRes.error };
  }

  const allRows = [...(firstRes.data || [])];
  const totalCount = Number(firstRes.count ?? allRows.length);

  if (totalCount > pageSize && allRows.length === pageSize) {
    const pagePromises = [];
    for (let from = pageSize; from < totalCount; from += pageSize) {
      pagePromises.push(
        client
          .from('transactions')
          .select('*')
          .neq('status', 'draft')
          .order('transaction_date', { ascending: false })
          .order('id', { ascending: false })
          .range(from, Math.min(totalCount - 1, from + pageSize - 1)),
      );
    }
    const extraResults = await Promise.all(pagePromises);
    for (const res of extraResults) {
      if (res.error) {
        return { data: null, error: res.error };
      }
      if (Array.isArray(res.data)) {
        allRows.push(...res.data);
      }
    }
  }

  return { data: allRows, error: null };
}

export const dbState = createInitialDbState();

let inFlightHydration = null;
let inFlightHydrationKey = null;

function withSyncTimeout(promise, ms, label) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(
        new Error(
          `Timeout saat ${label} (${Math.round(ms / 1000)} detik). Periksa koneksi ke server Supabase.`,
        ),
      );
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== null) clearTimeout(timerId);
  });
}

export function emitDataSync(scope = 'all') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(DATA_SYNC_EVENT, {
      detail: { scope, at: Date.now() },
    }),
  );
}

export function resetWorkspaceCache() {
  clearAllSwrCaches();
  const fresh = createInitialDbState();
  Object.keys(fresh).forEach((key) => {
    dbState[key] = fresh[key];
  });
  inFlightHydration = null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('pumpkinut_outlet_settings_v1');
    } catch {
      // Ignore storage access errors.
    }
  }
  emitDataSync('reset');
}

export function getAuditLogsByModule(moduleName, limit = 100) {
  return dbState.auditLogs
    .filter((entry) => !moduleName || entry.module === moduleName)
    .slice(0, limit);
}

export async function appendAuditLog({
  id,
  module,
  entityId = null,
  category = '',
  action = '',
  actor = 'Owner',
  target = '',
  summaryId,
  summaryEn = '',
}) {
  const client = requireSupabaseClient();
  const entry = {
    id:
      id ||
      `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    module,
    entity_id: entityId,
    category,
    action,
    actor,
    target,
    summary_id: summaryId,
    summary_en: summaryEn || summaryId,
    created_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from('audit_logs')
    .insert(entry)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan log audit ke database.',
        'Failed to save audit log to database.',
      ),
    );
  }

  const mapped = mapAuditLogFromDb(data);
  dbState.auditLogs = [mapped, ...dbState.auditLogs].slice(0, 250);
  emitDataSync('audit_logs');
  return mapped;
}

export async function persistNotificationToDb(notification) {
  const client = supabase;
  if (!client || !dbState.activeUserId || !notification) return null;

  const title = String(
    notification.title || notification.titleId || 'Notifikasi Toko',
  ).trim();
  const message = String(
    notification.message || notification.descId || title,
  ).trim();
  if (!title) return null;

  const payload = {
    title,
    message,
    type: notification.type || 'system',
    reference_id: notification.referenceId || null,
    target_route: notification.targetRoute || null,
    target_roles:
      Array.isArray(notification.targetRoles) &&
      notification.targetRoles.length > 0
        ? notification.targetRoles
        : null,
    dedup_key: notification.dedupKey || null,
    is_read: false,
    read_at: null,
  };

  let res;
  if (payload.dedup_key) {
    res = await client
      .from('store_notifications')
      .upsert(payload, { onConflict: 'dedup_key', ignoreDuplicates: true })
      .select('*')
      .maybeSingle();
  } else {
    res = await client
      .from('store_notifications')
      .insert(payload)
      .select('*')
      .maybeSingle();
  }

  if (!res.error && res.data) {
    const mapped = mapNotificationFromDb(res.data);
    dbState.notifications = [
      mapped,
      ...dbState.notifications.filter((item) => item.id !== mapped.id),
    ].slice(0, 50);
    emitDataSync('notifications');
    return mapped;
  }
  return null;
}

export async function hydrateWorkspaceData({
  force = false,
  userId = null,
  includeAllTransactions = false,
} = {}) {
  if (!supabase) {
    return dbState;
  }

  const targetUserId = userId || dbState.activeUserId;
  const requestKey = `${targetUserId || 'anon'}::single-store::${includeAllTransactions ? 'full' : 'lite'}`;

  if (
    !force &&
    dbState.hydrated &&
    (!includeAllTransactions || dbState.allTransactionsHydrated) &&
    !inFlightHydration
  ) {
    return dbState;
  }
  if (inFlightHydration && (!force || inFlightHydrationKey === requestKey)) {
    return inFlightHydration;
  }

  const client = requireSupabaseClient();
  dbState.hydrating = true;
  dbState.lastError = null;
  inFlightHydrationKey = requestKey;

  inFlightHydration = (async () => {
    try {
      const todayIso = new Date().toISOString().slice(0, 10);

      const [
        storeSettingsRes,
        rolesRes,
        productsRes,
        inventoryRes,
        invCatsRes,
        recipesRes,
        movementsRes,
        trxCatsRes,
        trxRes,
        adjRes,
        accOverrideRes,
        ticketsRes,
        helpPrefRes,
        checklistRes,
        notifRes,
        auditRes,
        profilesRes,
        accessAuditRes,
        monthlySummaryRes,
        customersRes,
      ] = await withSyncTimeout(
        Promise.all([
          client.from('store_settings').select('*').eq('id', 1).maybeSingle(),
          client.from('roles').select('*').order('id', { ascending: true }),
          client
            .from('menu_items')
            .select('*')
            .order('catalog_order', { ascending: true }),
          client
            .from('inventory_items')
            .select('*')
            .order('catalog_order', { ascending: true }),
          client
            .from('inventory_custom_categories')
            .select('*')
            .order('created_at', { ascending: true }),
          client.from('recipes').select('*').order('created_at', { ascending: true }),
          client
            .from('stock_movements')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(includeAllTransactions ? 500 : 100),
          client
            .from('transaction_categories')
            .select('*')
            .order('created_at', { ascending: true }),
          includeAllTransactions
            ? fetchAllTransactionsFromSupabase(client)
            : fetchRecentTransactionsFromSupabase(client, 10),
          client
            .from('financial_adjustments')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(150),
          client.from('financial_account_overrides').select('*'),
          includeAllTransactions
            ? client
                .from('support_tickets')
                .select('*')
                .order('updated_at', { ascending: false })
                .limit(200)
            : Promise.resolve({ data: null, error: null }),
          includeAllTransactions && targetUserId
            ? client
                .from('help_preferences')
                .select('*')
                .eq('user_id', targetUserId)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null }),
          includeAllTransactions
            ? client
                .from('daily_checklists')
                .select('*')
                .eq('work_date', todayIso)
                .limit(1)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null }),
          client
            .from('store_notifications')
            .select('*')
            .gte(
              'created_at',
              new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
            )
            .order('created_at', { ascending: false })
            .limit(20)
            .then((res) =>
              res.error
                ? { data: [], error: null }
                : {
                    data: (res.data || []).filter(
                      (row) =>
                        row?.title !== 'Transaksi Tercatat' &&
                        !String(row?.dedup_key || '').startsWith('trx-recorded-'),
                    ),
                    error: null,
                  },
            ),
          includeAllTransactions
            ? client
                .from('audit_logs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(250)
            : Promise.resolve({ data: null, error: null }),
          client
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: true })
            .then((res) => (res.error ? { data: [], error: null } : res)),
          includeAllTransactions
            ? client
                .from('access_audit_logs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(200)
                .then((res) => (res.error ? { data: [], error: null } : res))
            : Promise.resolve({ data: null, error: null }),
          client
            .from('monthly_finance_summary')
            .select('*')
            .order('periode', { ascending: true })
            .then((res) => (res.error ? { data: [], error: null } : res)),
          client
            .from('customers')
            .select('*')
            .order('created_at', { ascending: false })
            .then((res) => (res.error ? { data: [], error: null } : res)),
        ]),
        8000,
        'memuat data workspace',
      );

      const firstError = [
        storeSettingsRes,
        rolesRes,
        productsRes,
        inventoryRes,
        recipesRes,
        trxRes,
      ].find((res) => res?.error)?.error;

      if (firstError) {
        throw new Error(
          formatSupabaseError(
            firstError,
            'Gagal memuat data operasional dari database Supabase.',
            'Failed to load operational data from Supabase database.',
          ),
        );
      }

      dbState.storeSettings = storeSettingsRes.data
        ? mergeWithBrowserThemePreference(
            mapStoreSettingsFromDb(storeSettingsRes.data),
          )
        : null;
      if (dbState.storeSettings && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            'pumpkinut_outlet_settings_v1',
            JSON.stringify(dbState.storeSettings),
          );
        } catch {
          // Ignore storage quota errors.
        }
      }
      dbState.roles = (rolesRes.data || [])
        .map(mapRoleFromDb)
        .filter((r) => r.id === 'owner' || r.id === 'cashier');

      const matrix = {};
      dbState.roles.forEach((role) => {
        matrix[role.id] = { ...(role.capabilities || {}) };
      });
      dbState.rolePermissionsMatrix = matrix;

      dbState.products = (productsRes.data || []).map(mapProductFromDb);
      dbState.customers = (customersRes?.data || []).map(mapCustomerFromDb);
      dbState.inventoryItems = (inventoryRes.data || []).map(mapInventoryItemFromDb);
      dbState.inventoryCustomCategories = (invCatsRes.data || []).map((row) => ({
        id: row.id,
        group: row.category_group,
        labelId: row.label_id,
        labelEn: row.label_en,
        isCustom: row.is_custom !== false,
      }));
      dbState.recipes = (recipesRes.data || []).map(mapRecipeFromDb);
      dbState.stockMovements = (movementsRes.data || []).map(mapStockMovementFromDb);
      dbState.transactionCategories = (trxCatsRes.data || []).map((row) => ({
        id: row.id,
        type: row.type,
        labelId: row.label_id,
        labelEn: row.label_en,
        badgeId: row.badge_id,
        badgeEn: row.badge_en,
        icon: row.icon || 'Tag',
        isCustom: row.is_custom !== false,
      }));
      const mappedAllTrx = (trxRes.data || []).map(mapTransactionFromDb);
      dbState.transactions = mappedAllTrx.filter((t) => t.status !== 'draft');
      if (mappedAllTrx.some((t) => t.status === 'draft')) {
        dbState.draftTransactions = mappedAllTrx.filter((t) => t.status === 'draft');
      }

      dbState.financialAdjustments = (adjRes.data || []).map((row) => ({
        id: row.id,
        accountId: row.account_id,
        accountCode: row.account_code || '',
        accountNameId: row.account_name_id || '',
        accountNameEn: row.account_name_en || '',
        direction: row.direction,
        amount: Number(row.amount || 0),
        referenceNo: row.reference_no || '',
        reason: row.reason,
        createdBy: row.created_by || 'Owner',
        createdAt: row.created_at,
      }));

      const overridesMap = {};
      (accOverrideRes.data || []).forEach((row) => {
        overridesMap[row.account_id] = {
          status: row.status,
          subCategoryLabelId: row.sub_category_label_id,
          subCategoryLabelEn: row.sub_category_label_en,
          notesId: row.notes_id,
          updatedAt: row.updated_at,
        };
      });
      dbState.financialAccountOverrides = overridesMap;

      if (Array.isArray(ticketsRes?.data)) {
        dbState.supportTickets = ticketsRes.data.map(mapSupportTicketFromDb);
      }

      if (helpPrefRes?.data) {
        dbState.helpPreferences = {
          bookmarkedIds: Array.isArray(helpPrefRes.data.bookmarked_guide_ids)
            ? helpPrefRes.data.bookmarked_guide_ids
            : [],
          feedbackVotes: helpPrefRes.data.feedback_votes || {},
        };
      }

      if (checklistRes?.data) {
        dbState.dailyChecklist = {
          date: checklistRes.data.work_date,
          completedIds: Array.isArray(checklistRes.data.completed_ids)
            ? checklistRes.data.completed_ids
            : [],
        };
      }

      dbState.notifications = (notifRes.data || []).map(mapNotificationFromDb);
      dbState.monthlySummary = Array.isArray(monthlySummaryRes?.data)
        ? monthlySummaryRes.data
        : [];
      if (Array.isArray(auditRes?.data)) {
        dbState.auditLogs = auditRes.data.map(mapAuditLogFromDb);
      }
      dbState.profiles = Array.isArray(profilesRes?.data) ? profilesRes.data : [];
      if (Array.isArray(accessAuditRes?.data)) {
        dbState.accessAuditLogs = accessAuditRes.data.map((row) => ({
          id: row.id,
          category: row.category || 'role',
          action: row.action || row.category || 'role',
          actor: row.actor_name || 'Sistem',
          target: row.target_label || row.target_user_id || '-',
          summaryId: row.summary_id || '-',
          summaryEn: row.summary_en || row.summary_id || '-',
          at: row.created_at || new Date().toISOString(),
        }));
      }

      dbState.hydrated = true;
      if (includeAllTransactions) {
        dbState.allTransactionsHydrated = true;
      }
      dbState.lastHydratedAt = new Date().toISOString();
      writeWorkspaceMasterCache(dbState);
      emitDataSync(force ? 'all' : 'bootstrap');
      return dbState;
    } catch (err) {
      dbState.lastError = translateErrorMessage(err, {
        fallback: 'Gagal memuat data workspace.',
        context: 'Workspace Hydration',
      });
      throw err;
    } finally {
      dbState.hydrating = false;
      inFlightHydration = null;
      inFlightHydrationKey = null;
    }
  })();

  return inFlightHydration;
}
