import {
  INITIAL_OUTLET_SETTINGS,
  OUTLET_SETTINGS_API_ENDPOINTS,
} from '../constants/outletSettingsData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import {
  mapStoreSettingsFromDb,
  mapStoreSettingsToDb,
} from '../lib/supabaseMappers';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import {
  getCurrentIsoNowWib,
  getTodayWibKey,
} from '../utils/dateFormatter';
import {
  validateBackupPayload,
  validateHardwareAndAlerts,
  validateOwnerAndSystem,
  validatePosAndReceipt,
  validateProfileAndHours,
  validateTaxAndBookkeeping,
} from '../utils/outletSettingsValidation';
import { recordAccessAuditLog } from './permissionService';
import { createStoreNotification } from './notificationService';
import { getSharedNotifications } from './transactionService';
import { deriveUserInitials, getActiveActorName } from '../utils/userIdentity';
import {
  mergeWithBrowserThemePreference,
  readStoredTheme,
  THEME_CHANGED_EVENT,
  writeStoredTheme,
} from '../context/themeStore';

export const OUTLET_SETTINGS_STORAGE_KEY = 'pumpkinut_outlet_settings_v1';
export const OUTLET_SETTINGS_AUDIT_KEY = 'pumpkinut_outlet_settings_audit_v1';
export const OUTLET_SETTINGS_UPDATED_EVENT = 'pumpkinut:outlet-settings-updated';

const SETTINGS_FRESH_TTL_MS = 30_000;
let lastSettingsFetchedAt = 0;

function syncThemeStorageKey(isDark) {
  writeStoredTheme(isDark ? 'dark' : 'light');
}

if (typeof window !== 'undefined') {
  window.addEventListener(THEME_CHANGED_EVENT, (event) => {
    const detail = event?.detail || {};
    const current = dbState.storeSettings || readCachedOutletSettings();
    if (!current) return;
    const nextSystem = {
      ...(current.system || {}),
      ...(detail.lang !== undefined ? { lang: detail.lang === 'EN' ? 'EN' : 'ID' } : {}),
      ...(detail.darkMode !== undefined ? { darkMode: Boolean(detail.darkMode) } : {}),
    };
    const nextSettings = { ...current, system: nextSystem };
    dbState.storeSettings = nextSettings;
    writeCachedOutletSettings(nextSettings);

    if (supabase && dbState.activeUserId) {
      void supabase
        .from('store_settings')
        .update({ system_prefs: nextSystem })
        .eq('id', 1);
    }
  });
}

function mergeWithDefaults(stored) {
  const base = INITIAL_OUTLET_SETTINGS;
  const src = stored && typeof stored === 'object' ? stored : {};
  const mergedProfile = { ...base.profile, ...(src.profile || {}) };
  if (
    typeof mergedProfile.name === 'string' &&
    mergedProfile.name.trim().toLowerCase() === 'gerai produksi khas cepu'
  ) {
    mergedProfile.name = 'PumpkinutFood Khas Cepu';
  }
  if (
    typeof mergedProfile.displayName === 'string' &&
    /pumpkinitufood/i.test(mergedProfile.displayName)
  ) {
    mergedProfile.displayName = mergedProfile.displayName.replace(
      /pumpkinitufood/gi,
      'PumpkinutFood',
    );
  }
  const unifiedName =
    String(mergedProfile.name || mergedProfile.displayName || base.profile.name).trim() ||
    base.profile.name;
  mergedProfile.name = unifiedName;
  mergedProfile.displayName = unifiedName;
  mergedProfile.openingHoursText =
    src.profile?.openingHoursText !== undefined
      ? String(src.profile.openingHoursText)
      : mergedProfile.openingHoursText ?? '';
  const rawDiscount = src.discount || {};
  const discountEnabled =
    rawDiscount.enabled !== undefined
      ? rawDiscount.enabled !== false
      : rawDiscount.discountEnabled !== undefined
        ? rawDiscount.discountEnabled !== false
        : src.discountEnabled !== undefined
          ? src.discountEnabled !== false
          : base.discount.enabled;
  const discountDefaultType = 'percent';
  const discountDefaultValue = 0;
  const allowCashierManualDiscount =
    rawDiscount.allowCashierManual !== undefined
      ? rawDiscount.allowCashierManual !== false
      : rawDiscount.allowCashierManualDiscount !== undefined
        ? rawDiscount.allowCashierManualDiscount !== false
        : src.allowCashierManualDiscount !== undefined
          ? src.allowCashierManualDiscount !== false
          : base.discount.allowCashierManual;
  const cashierMaxDiscountPercent = Math.max(
    0,
    Math.min(
      100,
      Number(
        rawDiscount.cashierMaxPercent ??
          rawDiscount.cashierMaxDiscountPercent ??
          src.cashierMaxDiscountPercent ??
          base.discount.cashierMaxPercent,
      ),
    ),
  );

  const mergedOwner = { ...base.owner, ...(src.owner || {}) };
  if (
    !mergedOwner.roleId ||
    String(mergedOwner.roleId).trim().toLowerCase() === 'owner gerai'
  ) {
    mergedOwner.roleId = 'Pemilik Toko';
  }

  const resolvedMonthlyTarget = Number(
    src.bookkeeping?.monthlyRevenueTarget ??
      src.bookkeeping?.dailyRevenueTarget ??
      src.monthlyRevenueTarget ??
      src.dailyRevenueTarget ??
      base.bookkeeping.monthlyRevenueTarget ??
      8000000,
  );
  const normalizedBookkeeping = {
    ...base.bookkeeping,
    ...(src.bookkeeping || {}),
    monthlyRevenueTarget: resolvedMonthlyTarget,
    dailyRevenueTarget: resolvedMonthlyTarget,
    taxEnabled: Boolean(
      src.bookkeeping?.taxEnabled ?? src.taxEnabled ?? base.bookkeeping.taxEnabled ?? false,
    ),
    taxRate: Math.max(
      0,
      Math.min(
        100,
        Number(src.bookkeeping?.taxRate ?? src.taxRate ?? base.bookkeeping.taxRate ?? 11) || 0,
      ),
    ),
  };

  return {
    ...base,
    ...src,
    monthlyRevenueTarget: resolvedMonthlyTarget,
    dailyRevenueTarget: resolvedMonthlyTarget,
    taxEnabled: normalizedBookkeeping.taxEnabled,
    taxRate: normalizedBookkeeping.taxRate,
    profile: mergedProfile,
    operatingHours: { ...base.operatingHours, ...(src.operatingHours || {}) },
    pos: {
      ...base.pos,
      ...(src.pos || {}),
      drawers:
        Array.isArray(src.pos?.drawers) && src.pos.drawers.length > 0
          ? src.pos.drawers
          : base.pos.drawers,
      qrisImageUrl: String(src.pos?.qrisImageUrl ?? base.pos.qrisImageUrl ?? '').trim(),
    },
    receipt: { ...base.receipt, ...(src.receipt || {}) },
    bookkeeping: normalizedBookkeeping,
    hardware: { ...base.hardware, ...(src.hardware || {}) },
    notifications: { ...base.notifications, ...(src.notifications || {}) },
    owner: mergedOwner,
    system: { ...base.system, ...(src.system || {}) },
    discountEnabled,
    allowCashierManualDiscount,
    cashierMaxDiscountPercent,
    discount: {
      ...base.discount,
      ...rawDiscount,
      enabled: discountEnabled,
      discountEnabled,
      defaultType: discountDefaultType,
      defaultValue: discountDefaultValue,
      allowCashierManual: allowCashierManualDiscount,
      allowCashierManualDiscount,
      cashierMaxPercent: cashierMaxDiscountPercent,
      cashierMaxDiscountPercent,
      presets: Array.isArray(rawDiscount.presets)
        ? rawDiscount.presets
        : base.discount.presets,
    },
  };
}

function deriveInitials(name) {
  return deriveUserInitials(name);
}

function readCachedOutletSettings() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OUTLET_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedOutletSettings(settings) {
  if (typeof window === 'undefined' || !settings) return;
  try {
    window.localStorage.setItem(OUTLET_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

function dispatchSettingsUpdated(settings) {
  dbState.storeSettings = settings;
  writeCachedOutletSettings(settings);
  emitDataSync('storeSettings');
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OUTLET_SETTINGS_UPDATED_EVENT, { detail: settings }),
  );
}

export function getOutletSettings() {
  const stored = dbState.storeSettings || readCachedOutletSettings();
  const merged = mergeWithBrowserThemePreference(mergeWithDefaults(stored));

  try {
    const resolvedTarget = Number(
      merged.bookkeeping?.monthlyRevenueTarget ??
        merged.bookkeeping?.dailyRevenueTarget ??
        8000000,
    );
    merged.monthlyRevenueTarget = resolvedTarget;
    merged.dailyRevenueTarget = resolvedTarget;
    merged.netMarginTarget = Number(merged.bookkeeping?.netMarginTargetPct ?? 32);
    merged.bookClosingDay = Number(merged.bookkeeping?.closingDayOfMonth ?? 28);
    merged.lowStockThreshold = Number(merged.bookkeeping?.lowStockThresholdPct ?? 10);
    merged.shuConfig = {
      reservePct: Number(merged.bookkeeping?.shuReservePct ?? 30),
      distributionPct: Number(merged.bookkeeping?.shuDistributionPct ?? 70),
    };
  } catch {
    // Keep stored defaults if coupled readers fail.
  }

  return merged;
}

export async function fetchOutletSettings({ force = false } = {}) {
  if (
    !force &&
    dbState.storeSettings &&
    lastSettingsFetchedAt > 0 &&
    Date.now() - lastSettingsFetchedAt < SETTINGS_FRESH_TTL_MS
  ) {
    return getOutletSettings();
  }

  const client = requireSupabaseClient();
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData?.session?.user) {
    return getOutletSettings();
  }

  const settingsRes = await client
    .from('store_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (settingsRes.error) {
    throw new Error(
      formatSupabaseError(
        settingsRes.error,
        'Gagal memuat pengaturan toko dari database.',
        'Failed to load store settings from database.',
      ),
    );
  }

  lastSettingsFetchedAt = Date.now();
  if (settingsRes.data) {
    const mapped = mergeWithBrowserThemePreference(
      mergeWithDefaults(mapStoreSettingsFromDb(settingsRes.data)),
    );
    dbState.storeSettings = mapped;
    if (dbState.activeUserId) {
      dispatchSettingsUpdated(mapped);
    } else {
      writeCachedOutletSettings(mapped);
    }
  }
  return getOutletSettings();
}

export function getOutletSettingsAuditLogs() {
  return getAuditLogsByModule('outlet_settings', 60).map((entry) => ({
    id: entry.id,
    section: entry.category || 'profile',
    actor: entry.actor,
    summaryId: entry.summaryId,
    summaryEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));
}

async function persistSettingsToDb(nextSettings) {
  const client = requireSupabaseClient();

  const { data, error } = await client
    .from('store_settings')
    .upsert(mapStoreSettingsToDb(nextSettings), {
      onConflict: 'id',
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan pengaturan toko ke database.',
        'Failed to save store settings to database.',
      ),
    );
  }

  return mergeWithDefaults(mapStoreSettingsFromDb(data));
}

async function appendSettingsAudit({ section, actor, summaryId, summaryEn }) {
  await appendAuditLog({
    module: 'outlet_settings',
    category: section,
    action: section,
    actor: actor || getActiveActorName(),
    target: section,
    summaryId,
    summaryEn,
  }).catch(() => {});
  return getOutletSettingsAuditLogs();
}

export async function saveOutletProfileAndHours(
  { profile, operatingHours },
  actorName,
  lang = 'ID',
) {
  const check = validateProfileAndHours(profile, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Data profil toko belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();
  const cleanName = String(profile.name ?? profile.displayName ?? '').trim();
  const cleanShortName =
    String(profile.shortName ?? current.profile.shortName ?? '').trim() ||
    cleanName.replace(/^(Gerai|Toko)\s+Produksi\s+/i, '').trim() ||
    cleanName;

  const draft = {
    ...current,
    profile: {
      ...current.profile,
      ...profile,
      code: String(profile.code ?? current.profile.code ?? '').trim(),
      name: cleanName,
      displayName: cleanName,
      shortName: cleanShortName,
      phone: String(profile.phone ?? '').trim(),
      instagram: String(profile.instagram ?? '').trim(),
      openingHoursText: String(profile.openingHoursText ?? '').trim(),
      address: String(profile.address ?? '').trim(),
      timezone: current.profile.timezone || 'Asia/Jakarta',
      operationalStatus: 'open',
    },
    operatingHours: operatingHours ? { ...operatingHours } : { ...current.operatingHours },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  const nextSettings = await persistSettingsToDb(draft);

  const auditLogs = await appendSettingsAudit({
    section: 'profile',
    actor,
    summaryId: `Profil toko "${cleanName}" diperbarui.`,
    summaryEn: `Store profile "${cleanName}" updated.`,
  });

  dispatchSettingsUpdated(nextSettings);
  return {
    settings: nextSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.UPDATE_PROFILE,
  };
}

export async function savePosAndReceiptSettings(
  { pos, receipt, discount },
  actorName,
  lang = 'ID',
) {
  const current = getOutletSettings();
  const effectiveDiscount = discount || current.discount;
  const check = validatePosAndReceipt(pos, receipt, effectiveDiscount, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan kasir atau struk belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const actor = actorName || getActiveActorName();
  const rawDrawers = Array.from(
    new Set(
      (pos.drawers || current.pos?.drawers || ['Laci #01'])
        .map((d) => String(d ?? '').trim())
        .filter(Boolean),
    ),
  );
  const cleanDrawers = rawDrawers.length > 0 ? rawDrawers : ['Laci #01'];
  const cleanOpeningCash = Math.max(0, Math.round(Number(pos.defaultOpeningCash) || 0));
  const discountEnabled =
    effectiveDiscount?.enabled !== undefined
      ? effectiveDiscount.enabled !== false
      : effectiveDiscount?.discountEnabled !== false;
  const allowCashierManualDiscount =
    effectiveDiscount?.allowCashierManual !== undefined
      ? effectiveDiscount.allowCashierManual !== false
      : effectiveDiscount?.allowCashierManualDiscount !== false;
  const cashierMaxDiscountPercent = Math.max(
    0,
    Math.min(
      100,
      Number(
        effectiveDiscount?.cashierMaxPercent ??
          effectiveDiscount?.cashierMaxDiscountPercent ??
          20,
      ),
    ),
  );
  const cleanDiscount = {
    enabled: discountEnabled,
    discountEnabled,
    defaultType: 'percent',
    defaultValue: 0,
    allowCashierManual: allowCashierManualDiscount,
    allowCashierManualDiscount,
    cashierMaxPercent: cashierMaxDiscountPercent,
    cashierMaxDiscountPercent,
    cashierMaxAmount: 0,
    presets: [],
  };

  const draft = {
    ...current,
    pos: {
      ...current.pos,
      ...pos,
      drawers: cleanDrawers,
      defaultOpeningCash: cleanOpeningCash,
      autoDeductRecipeStock: pos.autoDeductRecipeStock !== false,
      qrisImageUrl: String(
        pos.qrisImageUrl !== undefined ? pos.qrisImageUrl : current.pos?.qrisImageUrl || '',
      ).trim(),
      stationBadgeId: current.pos?.stationBadgeId || 'KASIR AKTIF #01',
      stationBadgeEn: current.pos?.stationBadgeEn || 'ACTIVE CASHIER #01',
    },
    receipt: {
      ...current.receipt,
      ...receipt,
      paperWidth: receipt.paperWidth === '58mm' ? '58mm' : '80mm',
      autoPrintOnSave: Boolean(receipt.autoPrintOnSave),
      invoicePrefix: 'INV',
      expensePrefix: 'EXP',
      headerNote: '',
      showLogo: true,
      showAddressAndPhone: true,
      showCashierName: true,
      showSocialHandle: true,
      footerNote: String(receipt.footerNote ?? '').trim(),
    },
    discountEnabled,
    allowCashierManualDiscount,
    cashierMaxDiscountPercent,
    discount: cleanDiscount,
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  const nextSettings = await persistSettingsToDb(draft);

  const auditLogs = await appendSettingsAudit({
    section: 'pos_receipt',
    actor,
    summaryId: `Aturan kasir & struk ${nextSettings.receipt.paperWidth} diperbarui.`,
    summaryEn: `POS & ${nextSettings.receipt.paperWidth} receipt rules updated.`,
  });

  dispatchSettingsUpdated(nextSettings);
  return {
    settings: nextSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.UPDATE_POS,
  };
}

export async function saveTaxAndBookkeepingSettings(
  { bookkeeping },
  actorName,
  lang = 'ID',
) {
  const check = validateTaxAndBookkeeping(bookkeeping, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan target & pembukuan belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();

  const resolvedMonthlyTarget = Math.max(
    0,
    Math.round(
      Number(
        bookkeeping?.monthlyRevenueTarget ?? bookkeeping?.dailyRevenueTarget,
      ) || 0,
    ),
  );
  const resolvedMarginTarget = Math.max(
    1,
    Math.min(100, Number(bookkeeping?.netMarginTargetPct) || 32),
  );
  const resolvedLowStock = Math.max(
    1,
    Math.min(
      100,
      Number.parseInt(
        bookkeeping?.lowStockThresholdPct ?? current.bookkeeping?.lowStockThresholdPct,
        10,
      ) || 10,
    ),
  );
  const resolvedClosingDay = Math.max(
    1,
    Math.min(
      28,
      Number.parseInt(
        bookkeeping?.closingDayOfMonth ?? current.bookkeeping?.closingDayOfMonth,
        10,
      ) || 28,
    ),
  );
  const resolvedShuReserve = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        Number(bookkeeping?.shuReservePct ?? current.bookkeeping?.shuReservePct) || 30,
      ),
    ),
  );
  const resolvedShuDistribution = 100 - resolvedShuReserve;
  const resolvedTaxEnabled = Boolean(
    bookkeeping?.taxEnabled ?? current.bookkeeping?.taxEnabled ?? false,
  );
  const resolvedTaxRate = Math.max(
    0,
    Math.min(
      100,
      Number(bookkeeping?.taxRate ?? current.bookkeeping?.taxRate ?? 11) || 0,
    ),
  );

  const draft = {
    ...current,
    monthlyRevenueTarget: resolvedMonthlyTarget,
    dailyRevenueTarget: resolvedMonthlyTarget,
    netMarginTarget: resolvedMarginTarget,
    bookClosingDay: resolvedClosingDay,
    lowStockThreshold: resolvedLowStock,
    taxEnabled: resolvedTaxEnabled,
    taxRate: resolvedTaxRate,
    shuConfig: {
      reservePct: resolvedShuReserve,
      distributionPct: resolvedShuDistribution,
    },
    bookkeeping: {
      ...current.bookkeeping,
      monthlyRevenueTarget: resolvedMonthlyTarget,
      dailyRevenueTarget: resolvedMonthlyTarget,
      netMarginTargetPct: resolvedMarginTarget,
      lowStockThresholdPct: resolvedLowStock,
      closingDayOfMonth: resolvedClosingDay,
      shuReservePct: resolvedShuReserve,
      shuDistributionPct: resolvedShuDistribution,
      taxEnabled: resolvedTaxEnabled,
      taxRate: resolvedTaxRate,
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  const nextSettings = await persistSettingsToDb(draft);

  const summaryId = `Target Pendapatan Rp ${resolvedMonthlyTarget.toLocaleString('id-ID')}/bln & Margin ${resolvedMarginTarget}% disimpan.`;
  const summaryEn = `Monthly revenue target & ${resolvedMarginTarget}% margin target saved.`;

  const auditLogs = await appendSettingsAudit({
    section: 'tax_finance',
    actor,
    summaryId,
    summaryEn,
  });

  await recordAccessAuditLog({
    actorName: actor,
    targetUserId: dbState.activeUserId || null,
    targetLabel: current?.profile?.displayName || current?.profile?.name || 'Toko Utama',
    entityId: 'STORE-001',
    category: 'settings',
    action: 'targets_updated',
    summaryId,
    summaryEn,
  }).catch(() => {});

  dispatchSettingsUpdated(nextSettings);
  return {
    settings: nextSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.UPDATE_TAX_FINANCE,
  };
}

export async function saveHardwareAndAlertsSettings(
  { hardware, notifications },
  actorName,
  lang = 'ID',
) {
  const check = validateHardwareAndAlerts(hardware, notifications, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan perangkat atau notifikasi belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();

  const draft = {
    ...current,
    hardware: {
      ...current.hardware,
      ...hardware,
      printerName: String(hardware.printerName).trim(),
      printerIp: String(hardware.printerIp ?? '').trim(),
    },
    notifications: {
      ...current.notifications,
      ...notifications,
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  const nextSettings = await persistSettingsToDb(draft);

  const auditLogs = await appendSettingsAudit({
    section: 'hardware_alerts',
    actor,
    summaryId: `Pengaturan printer "${nextSettings.hardware.printerName}" & pengingat operasional diperbarui.`,
    summaryEn: `Printer "${nextSettings.hardware.printerName}" & operational alert rules updated.`,
  });

  dispatchSettingsUpdated(nextSettings);
  return {
    settings: nextSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.UPDATE_HARDWARE_ALERTS,
  };
}

export async function saveOwnerAndSystemSettings(
  { owner, system },
  actorName,
  lang = 'ID',
) {
  const check = validateOwnerAndSystem(owner, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Profil owner atau preferensi sistem belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const cleanName = String(owner.name).trim();
  const actor = actorName || cleanName;

  const draft = {
    ...current,
    owner: {
      ...current.owner,
      ...owner,
      name: cleanName,
      initials: deriveInitials(cleanName),
      roleId: String(owner.roleId || current.owner.roleId).trim(),
      roleEn: String(owner.roleEn || current.owner.roleEn).trim(),
      email: String(owner.email).trim().toLowerCase(),
      phone: String(owner.phone ?? '').trim(),
    },
    system: {
      ...current.system,
      ...system,
      lang: system.lang === 'EN' ? 'EN' : 'ID',
      darkMode: Boolean(system.darkMode),
      currencyWithSpace: true,
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  syncThemeStorageKey(draft.system.darkMode);
  const nextSettings = await persistSettingsToDb(draft);

  const auditLogs = await appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: `Akun penanggung jawab (${cleanName}) & preferensi sistem diperbarui.`,
    summaryEn: `Owner account (${cleanName}) & system preferences updated.`,
  });

  dispatchSettingsUpdated(nextSettings);
  return {
    settings: nextSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.UPDATE_SYSTEM,
  };
}

export function updateAppearancePreference(patch = {}) {
  const current = getOutletSettings();
  const nextSettings = {
    ...current,
    system: {
      ...current.system,
      ...(patch.lang !== undefined ? { lang: patch.lang === 'EN' ? 'EN' : 'ID' } : {}),
      ...(patch.darkMode !== undefined ? { darkMode: Boolean(patch.darkMode) } : {}),
    },
  };
  if (patch.darkMode !== undefined) {
    syncThemeStorageKey(Boolean(patch.darkMode));
  }
  dispatchSettingsUpdated(nextSettings);

  if (supabase && dbState.activeUserId) {
    void supabase
      .from('store_settings')
      .update({ system_prefs: nextSettings.system })
      .eq('id', 1);
  }
  return nextSettings;
}

export async function sendTestOutletNotification(actorName, lang = 'ID') {
  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();
  await createStoreNotification({
    title:
      lang === 'ID'
        ? `Tes Notifikasi Toko (${current.profile.displayName})`
        : `Store Test Alert (${current.profile.displayName})`,
    message:
      lang === 'ID'
        ? `Notifikasi real-time aktif untuk ${current.profile.displayName}. Dikirim oleh ${actor}.`
        : `Realtime alerts active for ${current.profile.displayName}. Triggered by ${actor}.`,
    type: 'system',
    targetRoute: '/pengaturan-gerai',
  });

  void appendSettingsAudit({
    section: 'hardware_alerts',
    actor,
    summaryId:
      lang === 'ID'
        ? 'Tes notifikasi real-time dikirim ke lonceng Topbar.'
        : 'Test realtime notification delivered to Topbar bell.',
    summaryEn: 'Test realtime notification delivered to Topbar bell.',
  });

  return {
    notifications: getSharedNotifications(),
    auditLogs: getOutletSettingsAuditLogs(),
  };
}

export function exportLocalBackupSnapshot(actorName) {
  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();
  const entries = {
    [OUTLET_SETTINGS_STORAGE_KEY]: JSON.stringify(current),
  };

  const exportedAt = getCurrentIsoNowWib();
  const payload = {
    app: 'pumpkinut-finance',
    schemaVersion: 3,
    exportedAt,
    exportedBy: actor,
    storeCode: current.profile.code,
    storeName: current.profile.displayName,
    entries,
  };

  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const codeSlug = String(current.profile.code || 'CPU-01').replace(/[^A-Za-z0-9_-]/g, '');
  const filename = `Pumpkinut_Backup_${codeSlug}_${getTodayWibKey()}.json`;

  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  const keyCount = Object.keys(entries).length;
  void appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: `Cadangan JSON diekspor (${keyCount} modul pengaturan, ${filename}).`,
    summaryEn: `JSON settings backup exported (${keyCount} modules, ${filename}).`,
  });

  return {
    filename,
    keyCount,
    exportedAt,
    auditLogs: getOutletSettingsAuditLogs(),
  };
}

export async function restoreLocalBackupSnapshot(parsedJson, actorName, lang = 'ID') {
  const check = validateBackupPayload(parsedJson, lang);
  if (!check.isValid) {
    throw new Error(check.error);
  }

  const rawSettingsEntry = parsedJson.entries[OUTLET_SETTINGS_STORAGE_KEY];
  let parsedSettings = null;
  if (typeof rawSettingsEntry === 'string') {
    parsedSettings = JSON.parse(rawSettingsEntry);
  } else if (rawSettingsEntry && typeof rawSettingsEntry === 'object') {
    parsedSettings = rawSettingsEntry;
  }

  const restoredPayload = mergeWithDefaults(parsedSettings);
  const restoredSettings = await persistSettingsToDb(restoredPayload);
  if (parsedSettings?.system?.darkMode !== undefined) {
    syncThemeStorageKey(Boolean(restoredPayload.system.darkMode));
  }
  const finalRestored = mergeWithBrowserThemePreference(restoredSettings);
  const actor = actorName || getActiveActorName();

  const keys = Object.keys(parsedJson.entries);
  const auditLogs = await appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: `Pemulihan cadangan ke PostgreSQL selesai (${keys.length} modul dipulihkan).`,
    summaryEn: `Backup restore to PostgreSQL completed (${keys.length} modules restored).`,
  });

  dispatchSettingsUpdated(finalRestored);
  return {
    restoredKeyCount: keys.length,
    settings: finalRestored,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.BACKUP_RESTORE,
  };
}

export async function resetOutletSettingsToDefault(actorName) {
  const current = getOutletSettings();
  const actor = actorName || INITIAL_OUTLET_SETTINGS.owner.name;
  const activeBrowserTheme = readStoredTheme();

  const draft = {
    ...INITIAL_OUTLET_SETTINGS,
    system: {
      ...INITIAL_OUTLET_SETTINGS.system,
      lang: current.system.lang,
      darkMode:
        activeBrowserTheme !== null
          ? activeBrowserTheme === 'dark'
          : current.system.darkMode,
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  syncThemeStorageKey(Boolean(draft.system.darkMode));
  const resetSettings = await persistSettingsToDb(draft);

  const auditLogs = await appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: 'Pengaturan toko dikembalikan ke standar awal Khas Cepu (transaksi & stok tetap aman).',
    summaryEn: 'Store settings reset to Khas Cepu baseline (transactions & inventory preserved).',
  });

  dispatchSettingsUpdated(resetSettings);
  return {
    settings: resetSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.RESET,
  };
}
