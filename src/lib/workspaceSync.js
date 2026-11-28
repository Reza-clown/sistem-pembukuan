import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from './supabaseClient';
import {
  mapAttendanceLogFromDb,
  mapAuditLogFromDb,
  mapComplaintFromDb,
  mapGoodsReceiptFromDb,
  mapIncentiveRecordFromDb,
  mapIncentiveSchemeFromDb,
  mapInventoryItemFromDb,
  mapNotificationFromDb,
  mapOutletFromDb,
  mapOutletSettingsFromDb,
  mapProductFromDb,
  mapPurchaseOrderFromDb,
  mapRecipeFromDb,
  mapReviewFromDb,
  mapReviewIntegrationFromDb,
  mapRoleFromDb,
  mapShiftAssignmentFromDb,
  mapShiftTemplateFromDb,
  mapStaffFromDb,
  mapStockMovementFromDb,
  mapSupplierFromDb,
  mapSupportTicketFromDb,
  mapTaxConfigFromDb,
  mapTaxPaymentFromDb,
  mapTransactionFromDb,
  mapWebhookLogFromDb,
} from './supabaseMappers';

export const DATA_SYNC_EVENT = 'pumpkinut:data-synced';

function createInitialDbState() {
  return {
    hydrated: false,
    hydrating: false,
    lastHydratedAt: null,
    lastError: null,
    activeUserId: null,
    activeUserEmail: null,
    activeOutletId: 'OUTLET-001',
    profile: null,
    activeStaffMember: null,
    activeOutlet: null,
    activeRole: null,
    profiles: [],
    outlets: [],
    outletSettings: null,
    roles: [],
    rolePermissionsMatrix: {},
    staffMembers: [],
    staffPermissionsMap: {},
    accessAuditLogs: [],
    suppliers: [],
    products: [],
    inventoryItems: [],
    inventoryCustomCategories: [],
    recipes: [],
    stockMovements: [],
    purchaseOrders: [],
    goodsReceipts: [],
    transactionCategories: [],
    transactions: [],
    cashRegisterShift: null,
    cashOpnameRecords: [],
    financialAdjustments: [],
    financialAccountOverrides: {},
    taxConfig: null,
    taxPayments: [],
    shiftTemplates: [],
    shiftAssignments: [],
    attendanceLogs: [],
    incentiveSchemes: [],
    incentiveRecords: [],
    reviews: [],
    reviewIntegrations: [],
    webhookLogs: [],
    complaints: [],
    supportTickets: [],
    helpPreferences: { bookmarkedIds: [], feedbackVotes: {} },
    dailyChecklist: { date: '', completedIds: [] },
    notifications: [],
    auditLogs: [],
  };
}

export const dbState = createInitialDbState();

let inFlightHydration = null;
let inFlightHydrationKey = null;

function withSyncTimeout(promise, ms, label) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`Timeout saat ${label} (${Math.round(ms / 1000)} detik). Periksa koneksi ke server Supabase.`));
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
  const fresh = createInitialDbState();
  Object.keys(fresh).forEach((key) => {
    dbState[key] = fresh[key];
  });
  inFlightHydration = null;
  emitDataSync('reset');
}

export function getAuditLogsByModule(moduleName, limit = 100) {
  return dbState.auditLogs
    .filter((entry) => !moduleName || entry.module === moduleName)
    .slice(0, limit);
}

export async function appendAuditLog({
  id,
  outletId,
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
    id: id || `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    outlet_id: outletId || dbState.activeOutletId || 'OUTLET-001',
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
  if (!client || !dbState.activeUserId) return null;
  const payload = {
    id: notification.id || `notif-${Date.now()}`,
    outlet_id: notification.outletId || dbState.activeOutletId || 'OUTLET-001',
    title_id: notification.titleId,
    title_en: notification.titleEn || notification.titleId,
    desc_id: notification.descId || '',
    desc_en: notification.descEn || notification.descId || '',
    time_id: notification.timeId || 'Baru saja',
    time_en: notification.timeEn || 'Just now',
    unread: notification.unread !== false,
    type: notification.type || 'info',
  };
  const { data, error } = await client
    .from('notifications')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();

  if (!error && data) {
    const mapped = mapNotificationFromDb(data);
    dbState.notifications = [
      mapped,
      ...dbState.notifications.filter((item) => item.id !== mapped.id),
    ].slice(0, 40);
    emitDataSync('notifications');
    return mapped;
  }
  return null;
}

export async function hydrateWorkspaceData({
  force = false,
  userId = null,
  outletId = null,
} = {}) {
  if (!supabase) {
    return dbState;
  }

  const targetUserId = userId || dbState.activeUserId;
  const targetOutletId = outletId || dbState.activeOutletId || 'OUTLET-001';
  const requestKey = `${targetUserId || 'anon'}::${targetOutletId}`;

  if (!force && dbState.hydrated && !inFlightHydration) {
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
        outletsRes,
        settingsRes,
        rolesRes,
        staffRes,
        staffPermsRes,
        suppliersRes,
        productsRes,
        inventoryRes,
        invCatsRes,
        recipesRes,
        movementsRes,
        poRes,
        grRes,
        trxCatsRes,
        trxRes,
        shiftStateRes,
        opnameRes,
        adjRes,
        accOverrideRes,
        taxCfgRes,
        taxPayRes,
        shiftTplRes,
        shiftAssignRes,
        attendanceRes,
        incSchemeRes,
        incRecRes,
        reviewsRes,
        integrationsRes,
        webhooksRes,
        complaintsRes,
        ticketsRes,
        helpPrefRes,
        checklistRes,
        notifRes,
        auditRes,
        profilesRes,
        accessAuditRes,
      ] = await withSyncTimeout(
        Promise.all([
          client.from('outlets').select('*').order('created_at', { ascending: true }),
          client.from('outlet_settings').select('*').eq('outlet_id', targetOutletId).maybeSingle(),
          client.from('roles').select('*').order('id', { ascending: true }),
          client.from('staff_members').select('*').order('created_at', { ascending: true }),
          client.from('staff_permissions').select('*'),
          client.from('suppliers').select('*').order('created_at', { ascending: true }),
          client.from('menu_items').select('*').order('catalog_order', { ascending: true }),
          client.from('inventory_items').select('*').order('catalog_order', { ascending: true }),
          client.from('inventory_custom_categories').select('*').order('created_at', { ascending: true }),
          client.from('recipes').select('*').order('created_at', { ascending: true }),
          client.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(500),
          client.from('purchase_orders').select('*').order('created_at', { ascending: false }).limit(250),
          client.from('goods_receipts').select('*').order('received_at', { ascending: false }).limit(250),
          client.from('transaction_categories').select('*').order('created_at', { ascending: true }),
          client.from('transactions').select('*').order('transaction_date', { ascending: false }).limit(500),
          client.from('cash_register_shifts').select('*').eq('outlet_id', targetOutletId).maybeSingle(),
          client.from('cash_opname_records').select('*').order('recorded_at', { ascending: false }).limit(100),
          client.from('financial_adjustments').select('*').order('created_at', { ascending: false }),
          client.from('financial_account_overrides').select('*'),
          client.from('tax_configs').select('*').eq('outlet_id', targetOutletId).maybeSingle(),
          client.from('tax_payments').select('*').order('payment_date', { ascending: false }),
          client.from('shift_templates').select('*').order('start_time', { ascending: true }),
          client.from('shift_assignments').select('*').order('work_date', { ascending: false }).limit(300),
          client.from('attendance_logs').select('*').order('work_date', { ascending: false }).limit(300),
          client.from('incentive_schemes').select('*').order('id', { ascending: true }),
          client.from('incentive_records').select('*').order('created_at', { ascending: false }).limit(250),
          client.from('reviews').select('*').order('source_created_at', { ascending: false }).limit(300),
          client.from('review_integrations').select('*').order('id', { ascending: true }),
          client.from('webhook_logs').select('*').order('received_at', { ascending: false }).limit(200),
          client.from('complaints').select('*').order('created_at', { ascending: false }).limit(200),
          client.from('support_tickets').select('*').order('updated_at', { ascending: false }).limit(200),
          targetUserId
            ? client.from('help_preferences').select('*').eq('user_id', targetUserId).maybeSingle()
            : Promise.resolve({ data: null, error: null }),
          client
            .from('daily_checklists')
            .select('*')
            .eq('outlet_id', targetOutletId)
            .eq('work_date', todayIso)
            .maybeSingle(),
          client.from('notifications').select('*').order('created_at', { ascending: false }).limit(40),
          client.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(250),
          client
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: true })
            .then((res) => (res.error ? { data: [], error: null } : res)),
          client
            .from('access_audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(200)
            .then((res) => (res.error ? { data: [], error: null } : res)),
        ]),
        15000,
        'memuat data workspace',
      );

      const firstError = [
        outletsRes,
        settingsRes,
        rolesRes,
        staffRes,
        staffPermsRes,
        suppliersRes,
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

      dbState.outlets = (outletsRes.data || []).map(mapOutletFromDb);
      dbState.outletSettings = settingsRes.data ? mapOutletSettingsFromDb(settingsRes.data) : null;
      dbState.roles = (rolesRes.data || []).map(mapRoleFromDb);

      const matrix = {};
      dbState.roles.forEach((role) => {
        matrix[role.id] = { ...(role.capabilities || {}) };
      });
      dbState.rolePermissionsMatrix = matrix;

      dbState.staffMembers = (staffRes.data || []).map(mapStaffFromDb);

      const permMap = {};
      (staffPermsRes.data || []).forEach((row) => {
        permMap[row.staff_id] = {
          permissionRole: row.permission_role,
          capabilities: row.capabilities || {},
          authorizedOutlets: Array.isArray(row.authorized_outlets)
            ? row.authorized_outlets
            : [row.outlet_id || 'OUTLET-001'],
          updatedAt: row.updated_at,
        };
      });
      dbState.staffPermissionsMap = permMap;

      dbState.suppliers = (suppliersRes.data || []).map(mapSupplierFromDb);
      dbState.products = (productsRes.data || []).map(mapProductFromDb);
      dbState.inventoryItems = (inventoryRes.data || []).map(mapInventoryItemFromDb);
      dbState.inventoryCustomCategories = (invCatsRes.data || []).map((row) => ({
        id: row.id,
        outletId: row.outlet_id,
        group: row.category_group,
        labelId: row.label_id,
        labelEn: row.label_en,
        isCustom: row.is_custom !== false,
      }));
      dbState.recipes = (recipesRes.data || []).map(mapRecipeFromDb);
      dbState.stockMovements = (movementsRes.data || []).map(mapStockMovementFromDb);
      dbState.purchaseOrders = (poRes.data || []).map(mapPurchaseOrderFromDb);
      dbState.goodsReceipts = (grRes.data || []).map(mapGoodsReceiptFromDb);
      dbState.transactionCategories = (trxCatsRes.data || []).map((row) => ({
        id: row.id,
        outletId: row.outlet_id,
        type: row.type,
        labelId: row.label_id,
        labelEn: row.label_en,
        badgeId: row.badge_id,
        badgeEn: row.badge_en,
        icon: row.icon || 'Tag',
        isCustom: row.is_custom !== false,
      }));
      dbState.transactions = (trxRes.data || []).map(mapTransactionFromDb);

      const sr = shiftStateRes.data;
      dbState.cashRegisterShift = sr
        ? {
            outletId: sr.outlet_id,
            shiftId: sr.shift_id,
            openingCashBalance: sr.opening_cash_balance != null ? Number(sr.opening_cash_balance) : null,
            includePriorBaseline: sr.include_prior_baseline !== false,
            shiftCloseTime: sr.shift_close_time || '21:00',
            cashierId: sr.cashier_id || null,
            cashierName: sr.cashier_name || null,
            drawerCode: sr.drawer_code || 'Laci #01',
            shiftScheduleLabel: sr.shift_schedule_label || null,
            openedAt: sr.opened_at || null,
            openingNote: sr.opening_note || '',
            history: Array.isArray(sr.history) ? sr.history : [],
            updatedAt: sr.updated_at,
          }
        : null;

      dbState.cashOpnameRecords = (opnameRes.data || []).map((row) => ({
        id: row.id,
        outletId: row.outlet_id,
        cashierId: row.cashier_id,
        cashierName: row.cashier_name,
        systemBalance: Number(row.system_balance || 0),
        countedAmount: Number(row.counted_amount || 0),
        difference: Number(row.difference || 0),
        status: row.status,
        notes: row.notes || '',
        recordedAt: row.recorded_at,
      }));

      dbState.financialAdjustments = (adjRes.data || []).map((row) => ({
        id: row.id,
        outletId: row.outlet_id,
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

      dbState.taxConfig = taxCfgRes.data ? mapTaxConfigFromDb(taxCfgRes.data) : null;
      dbState.taxPayments = (taxPayRes.data || []).map(mapTaxPaymentFromDb);
      dbState.shiftTemplates = (shiftTplRes.data || []).map(mapShiftTemplateFromDb);
      dbState.shiftAssignments = (shiftAssignRes.data || []).map(mapShiftAssignmentFromDb);
      dbState.attendanceLogs = (attendanceRes.data || []).map(mapAttendanceLogFromDb);
      dbState.incentiveSchemes = (incSchemeRes.data || []).map(mapIncentiveSchemeFromDb);
      dbState.incentiveRecords = (incRecRes.data || []).map(mapIncentiveRecordFromDb);
      dbState.reviews = (reviewsRes.data || []).map(mapReviewFromDb);
      dbState.reviewIntegrations = (integrationsRes.data || []).map(mapReviewIntegrationFromDb);
      dbState.webhookLogs = (webhooksRes.data || []).map(mapWebhookLogFromDb);
      dbState.complaints = (complaintsRes.data || []).map(mapComplaintFromDb);
      dbState.supportTickets = (ticketsRes.data || []).map(mapSupportTicketFromDb);

      dbState.helpPreferences = helpPrefRes.data
        ? {
            bookmarkedIds: Array.isArray(helpPrefRes.data.bookmarked_guide_ids)
              ? helpPrefRes.data.bookmarked_guide_ids
              : [],
            feedbackVotes: helpPrefRes.data.feedback_votes || {},
          }
        : { bookmarkedIds: [], feedbackVotes: {} };

      dbState.dailyChecklist = checklistRes.data
        ? {
            date: checklistRes.data.work_date,
            completedIds: Array.isArray(checklistRes.data.completed_ids)
              ? checklistRes.data.completed_ids
              : [],
          }
        : { date: todayIso, completedIds: [] };

      dbState.notifications = (notifRes.data || []).map(mapNotificationFromDb);
      dbState.auditLogs = (auditRes.data || []).map(mapAuditLogFromDb);
      dbState.profiles = Array.isArray(profilesRes?.data) ? profilesRes.data : [];
      dbState.accessAuditLogs = Array.isArray(accessAuditRes?.data)
        ? accessAuditRes.data.map((row) => ({
            id: row.id,
            category: row.category || 'role',
            action: row.action || row.category || 'role',
            actor: row.actor_name || 'Sistem',
            target: row.target_label || row.target_user_id || '-',
            summaryId: row.summary_id || '-',
            summaryEn: row.summary_en || row.summary_id || '-',
            at: row.created_at || new Date().toISOString(),
          }))
        : [];

      dbState.hydrated = true;
      dbState.lastHydratedAt = new Date().toISOString();
      dbState.lastError = null;
      emitDataSync('all');
      return dbState;
    } catch (error) {
      dbState.lastError = error?.message || 'Gagal memuat data workspace.';
      throw error;
    } finally {
      dbState.hydrating = false;
      inFlightHydration = null;
      inFlightHydrationKey = null;
    }
  })();

  return inFlightHydration;
}
