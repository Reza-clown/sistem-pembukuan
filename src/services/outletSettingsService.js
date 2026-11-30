import { TAX_SCHEME_OPTIONS } from '../constants/financialData';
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
  mapOutletSettingsFromDb,
  mapOutletSettingsToDb,
  mapTaxConfigFromDb,
} from '../lib/supabaseMappers';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import {
  formatWibTime,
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
import { getShiftConfig, updateShiftDefaults } from './cashRegisterService';
import { recordAccessAuditLog } from './permissionService';
import { getOutlets, syncPrimaryOutletFromSettings } from './staffService';
import { getTaxConfig, updateTaxConfig } from './taxService';
import { addSharedNotification } from './transactionService';
import { deriveUserInitials, getActiveActorName } from '../utils/userIdentity';

export const OUTLET_SETTINGS_STORAGE_KEY = 'pumpkinut_outlet_settings_v1';
export const OUTLET_SETTINGS_AUDIT_KEY = 'pumpkinut_outlet_settings_audit_v1';
export const OUTLET_SETTINGS_UPDATED_EVENT = 'pumpkinut:outlet-settings-updated';

const THEME_PREF_KEY = 'pumpkinut_theme_v1';

function syncThemeStorageKey(isDark) {
  try {
    window.localStorage.setItem(THEME_PREF_KEY, isDark ? 'dark' : 'light');
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

function mergeWithDefaults(stored) {
  const base = INITIAL_OUTLET_SETTINGS;
  const src = stored && typeof stored === 'object' ? stored : {};
  const mergedProfile = { ...base.profile, ...(src.profile || {}) };
  if (
    typeof mergedProfile.displayName === 'string' &&
    /pumpkinitufood/i.test(mergedProfile.displayName)
  ) {
    mergedProfile.displayName = mergedProfile.displayName.replace(
      /pumpkinitufood/gi,
      'PumpkinutFood',
    );
  }
  return {
    ...base,
    ...src,
    profile: mergedProfile,
    operatingHours: { ...base.operatingHours, ...(src.operatingHours || {}) },
    pos: {
      ...base.pos,
      ...(src.pos || {}),
      drawers:
        Array.isArray(src.pos?.drawers) && src.pos.drawers.length > 0
          ? src.pos.drawers
          : base.pos.drawers,
    },
    receipt: { ...base.receipt, ...(src.receipt || {}) },
    taxExtras: { ...base.taxExtras, ...(src.taxExtras || {}) },
    bookkeeping: { ...base.bookkeeping, ...(src.bookkeeping || {}) },
    hardware: { ...base.hardware, ...(src.hardware || {}) },
    notifications: { ...base.notifications, ...(src.notifications || {}) },
    owner: { ...base.owner, ...(src.owner || {}) },
    system: { ...base.system, ...(src.system || {}) },
  };
}

function deriveInitials(name) {
  return deriveUserInitials(name);
}

function dispatchSettingsUpdated(settings) {
  dbState.outletSettings = settings;
  emitDataSync('outletSettings');
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OUTLET_SETTINGS_UPDATED_EVENT, { detail: settings }),
  );
}

export function getOutletSettings() {
  const stored = dbState.outletSettings;
  const merged = mergeWithDefaults(stored);

  if (!stored) {
    try {
      const explicitTheme = window.localStorage.getItem(THEME_PREF_KEY);
      if (explicitTheme === 'dark' || explicitTheme === 'light') {
        merged.system.darkMode = explicitTheme === 'dark';
      }
    } catch {
      // Ignore storage access errors.
    }
  }

  try {
    const liveTax = getTaxConfig();
    if (liveTax && typeof liveTax === 'object') {
      const schemeOpt = TAX_SCHEME_OPTIONS.find((opt) => opt.id === liveTax.schemeId);
      const rateNum = Number(liveTax.ratePct);
      const resolvedRate = Number.isFinite(rateNum)
        ? rateNum
        : Number(merged.taxExtras?.taxRate ?? 10);
      const resolvedScheme =
        merged.taxExtras?.taxScheme || schemeOpt?.dbScheme || 'PBJT';
      const resolvedLabel =
        liveTax.shortCode || merged.taxExtras?.taxLabel || 'PB1';
      const resolvedDueDay = Number.parseInt(
        liveTax.dueDayOfMonth ?? merged.taxExtras?.taxDueDay ?? 15,
        10,
      ) || 15;
      const resolvedNpwpd = String(
        liveTax.npwpd ?? merged.taxExtras?.npwpd ?? '',
      ).trim();

      merged.taxExtras.taxScheme = resolvedScheme;
      merged.taxExtras.taxLabel = resolvedLabel;
      merged.taxExtras.taxRate = resolvedRate;
      merged.taxExtras.taxDueDay = resolvedDueDay;
      merged.taxExtras.npwpd = resolvedNpwpd;
      if (merged.taxExtras.taxEnabled === undefined) {
        merged.taxExtras.taxEnabled = resolvedScheme !== 'NON_PAJAK';
      }
      if (liveTax.taxMode) {
        merged.taxExtras.taxMode = liveTax.taxMode;
      }
      if (liveTax.serviceChargePct !== undefined) {
        merged.taxExtras.serviceChargePct = Number(liveTax.serviceChargePct) || 0;
      }
      if (liveTax.roundingMode) {
        merged.taxExtras.roundingMode = liveTax.roundingMode;
      }

      merged.taxEnabled = Boolean(merged.taxExtras.taxEnabled);
      merged.taxScheme = resolvedScheme;
      merged.taxLabel = resolvedLabel;
      merged.taxRate = resolvedRate;
      merged.taxDueDay = resolvedDueDay;
      merged.npwpd = resolvedNpwpd;
      merged.taxPriceMode = merged.taxExtras.taxMode || 'exclusive';
      merged.serviceChargeRate = Number(merged.taxExtras.serviceChargePct) || 0;
    }

    merged.dailyRevenueTarget = Number(merged.bookkeeping?.dailyRevenueTarget ?? 8000000);
    merged.netMarginTarget = Number(merged.bookkeeping?.netMarginTargetPct ?? 32);
    merged.bookClosingDay = Number(merged.bookkeeping?.closingDayOfMonth ?? 28);
    merged.lowStockThreshold = Number(merged.bookkeeping?.lowStockThresholdPct ?? 10);
    merged.shuConfig = {
      reservePct: Number(merged.bookkeeping?.shuReservePct ?? 30),
      distributionPct: Number(merged.bookkeeping?.shuDistributionPct ?? 70),
    };

    const shiftConfig = getShiftConfig();
    if (shiftConfig && typeof shiftConfig === 'object') {
      if (
        shiftConfig.openingCashBalance !== null &&
        shiftConfig.openingCashBalance !== undefined &&
        !stored?.pos?.defaultOpeningCash
      ) {
        merged.pos.defaultOpeningCash = shiftConfig.openingCashBalance;
      }
      if (shiftConfig.shiftCloseTime && !stored?.pos?.shiftCloseTime) {
        merged.pos.shiftCloseTime = shiftConfig.shiftCloseTime;
      }
    }
    const outlets = getOutlets();
    if (
      Array.isArray(outlets) &&
      outlets[0]?.drawers?.length > 0 &&
      !stored?.pos?.drawers
    ) {
      merged.pos.drawers = outlets[0].drawers;
    }
  } catch {
    // Keep stored defaults if coupled readers fail.
  }

  return merged;
}

export async function fetchOutletSettings(targetOutletId = null) {
  const client = requireSupabaseClient();
  const outletId = targetOutletId || dbState.activeOutletId || 'OUTLET-001';
  const [settingsRes, taxCfgRes] = await Promise.all([
    client.from('outlet_settings').select('*').eq('outlet_id', outletId).maybeSingle(),
    client.from('tax_configs').select('*').eq('outlet_id', outletId).maybeSingle(),
  ]);

  if (settingsRes.error) {
    throw new Error(
      formatSupabaseError(
        settingsRes.error,
        'Gagal memuat pengaturan gerai dari database.',
        'Failed to load outlet settings from database.',
      ),
    );
  }

  if (taxCfgRes.data) {
    dbState.taxConfig = mapTaxConfigFromDb(taxCfgRes.data);
  }

  if (settingsRes.data) {
    const mapped = mergeWithDefaults(mapOutletSettingsFromDb(settingsRes.data));
    dbState.outletSettings = mapped;
    dispatchSettingsUpdated(mapped);
  } else {
    emitDataSync('tax');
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
  const outletId =
    nextSettings.outletId ||
    nextSettings.profile?.id ||
    dbState.activeOutletId ||
    'OUTLET-001';

  const { data, error } = await client
    .from('outlet_settings')
    .upsert(mapOutletSettingsToDb(nextSettings, outletId), {
      onConflict: 'outlet_id',
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan pengaturan gerai ke database.',
        'Failed to save outlet settings to database.',
      ),
    );
  }

  return mergeWithDefaults(mapOutletSettingsFromDb(data));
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
  const check = validateProfileAndHours(profile, operatingHours, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Data profil atau jam operasional belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();
  const cleanCode = String(profile.code).trim().toUpperCase();
  const cleanName = String(profile.name).trim();
  const cleanDisplayName = String(profile.displayName).trim();
  const cleanShortName =
    String(profile.shortName ?? '').trim() ||
    cleanName.replace(/^Gerai\s+Produksi\s+/i, '').trim() ||
    cleanName;

  const draft = {
    ...current,
    profile: {
      ...current.profile,
      ...profile,
      code: cleanCode,
      name: cleanName,
      displayName: cleanDisplayName,
      shortName: cleanShortName,
      phone: String(profile.phone ?? '').trim(),
      email: String(profile.email ?? '').trim().toLowerCase(),
      instagram: String(profile.instagram ?? '').trim(),
      address: String(profile.address ?? '').trim(),
      city: String(profile.city ?? '').trim(),
      postalCode: String(profile.postalCode ?? '').trim(),
    },
    operatingHours: { ...operatingHours },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  const nextSettings = await persistSettingsToDb(draft);

  syncPrimaryOutletFromSettings({
    code: cleanCode,
    name: cleanName,
    shortName: cleanShortName,
    address: nextSettings.profile.address,
    status: nextSettings.profile.operationalStatus === 'temp_closed' ? 'inactive' : 'active',
  });

  const auditLogs = await appendSettingsAudit({
    section: 'profile',
    actor,
    summaryId: `Profil & jam operasional "${cleanName}" (${cleanCode}) diperbarui.`,
    summaryEn: `Profile & schedule for "${cleanName}" (${cleanCode}) updated.`,
  });

  dispatchSettingsUpdated(nextSettings);
  return {
    settings: nextSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.UPDATE_PROFILE,
  };
}

export async function savePosAndReceiptSettings(
  { pos, receipt },
  actorName,
  lang = 'ID',
) {
  const check = validatePosAndReceipt(pos, receipt, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan kasir atau struk belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();
  const cleanDrawers = Array.from(
    new Set(
      (pos.drawers || [])
        .map((d) => String(d ?? '').trim())
        .filter(Boolean),
    ),
  );
  const cleanOpeningCash = Math.max(0, Math.round(Number(pos.defaultOpeningCash) || 0));

  const draft = {
    ...current,
    pos: {
      ...current.pos,
      ...pos,
      drawers: cleanDrawers,
      defaultOpeningCash: cleanOpeningCash,
      opnameVarianceThreshold: Math.max(0, Math.round(Number(pos.opnameVarianceThreshold) || 0)),
      stationBadgeId: String(pos.stationBadgeId || current.pos.stationBadgeId).trim(),
      stationBadgeEn: String(pos.stationBadgeEn || current.pos.stationBadgeEn).trim(),
    },
    receipt: {
      ...current.receipt,
      ...receipt,
      invoicePrefix: String(receipt.invoicePrefix).trim().toUpperCase(),
      expensePrefix: String(receipt.expensePrefix).trim().toUpperCase(),
      headerNote: String(receipt.headerNote ?? '').trim(),
      footerNote: String(receipt.footerNote ?? '').trim(),
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  const nextSettings = await persistSettingsToDb(draft);

  syncPrimaryOutletFromSettings({ drawers: cleanDrawers });
  updateShiftDefaults({
    openingCashBalance: cleanOpeningCash,
    shiftCloseTime: nextSettings.pos.shiftCloseTime,
  });

  const auditLogs = await appendSettingsAudit({
    section: 'pos_receipt',
    actor,
    summaryId: `Aturan kasir (${cleanDrawers.length} laci) & struk ${nextSettings.receipt.paperWidth} diperbarui.`,
    summaryEn: `Cashier rules (${cleanDrawers.length} drawers) & ${nextSettings.receipt.paperWidth} receipt updated.`,
  });

  dispatchSettingsUpdated(nextSettings);
  return {
    settings: nextSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.UPDATE_POS,
  };
}

export async function saveTaxAndBookkeepingSettings(
  { taxConfig, taxExtras, bookkeeping },
  actorName,
  lang = 'ID',
) {
  const check = validateTaxAndBookkeeping(taxConfig, taxExtras, bookkeeping, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan pajak atau pembukuan belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();

  const schemeOpt =
    TAX_SCHEME_OPTIONS.find((opt) => opt.id === taxConfig?.schemeId) ||
    TAX_SCHEME_OPTIONS[0];
  const resolvedTaxScheme = schemeOpt?.dbScheme || 'PBJT';
  const resolvedTaxLabel =
    String(taxConfig?.shortCode || schemeOpt?.shortCode || 'PB1')
      .trim()
      .toUpperCase();
  const resolvedRate = Math.max(0, Number(taxConfig?.ratePct ?? 0) || 0);
  const resolvedTaxEnabled =
    taxConfig?.schemeId !== 'non_taxable' &&
    resolvedTaxScheme !== 'NON_PAJAK' &&
    resolvedRate >= 0;
  const resolvedDueDay = Math.max(
    1,
    Math.min(28, Number.parseInt(taxConfig?.dueDayOfMonth, 10) || 15),
  );
  const resolvedNpwpd = String(taxConfig?.npwpd ?? '').trim();
  const resolvedTaxMode =
    taxExtras?.taxMode === 'inclusive' ? 'inclusive' : 'exclusive';
  const resolvedServiceCharge = Math.max(
    0,
    Number(taxExtras?.serviceChargePct) || 0,
  );
  const resolvedDailyTarget = Math.max(
    0,
    Math.round(Number(bookkeeping?.dailyRevenueTarget) || 0),
  );
  const resolvedMarginTarget = Math.max(
    0,
    Math.min(100, Number(bookkeeping?.netMarginTargetPct) || 0),
  );
  const resolvedLowStock = Math.max(
    1,
    Math.min(100, Math.round(Number(bookkeeping?.lowStockThresholdPct) || 10)),
  );
  const resolvedClosingDay = Math.max(
    1,
    Math.min(28, Number.parseInt(bookkeeping?.closingDayOfMonth, 10) || 28),
  );
  const resolvedShuReserve = Math.max(
    0,
    Math.min(100, Math.round(Number(bookkeeping?.shuReservePct) || 30)),
  );
  const resolvedShuDistribution = 100 - resolvedShuReserve;

  const taxResult = await updateTaxConfig(
    {
      ...taxConfig,
      shortCode: resolvedTaxLabel,
      ratePct: taxConfig?.schemeId === 'non_taxable' ? 0 : resolvedRate,
      dueDayOfMonth: resolvedDueDay,
      npwpd: resolvedNpwpd,
      taxMode: resolvedTaxMode,
      serviceChargePct: resolvedServiceCharge,
      roundingMode: taxExtras?.roundingMode || 'none',
      lang,
    },
    actor,
  );

  const draft = {
    ...current,
    taxEnabled: resolvedTaxEnabled,
    taxScheme: resolvedTaxScheme,
    taxLabel: resolvedTaxLabel,
    taxRate: taxResult.config.ratePct,
    taxDueDay: resolvedDueDay,
    npwpd: resolvedNpwpd,
    taxPriceMode: resolvedTaxMode,
    serviceChargeRate: resolvedServiceCharge,
    dailyRevenueTarget: resolvedDailyTarget,
    netMarginTarget: resolvedMarginTarget,
    bookClosingDay: resolvedClosingDay,
    lowStockThreshold: resolvedLowStock,
    shuConfig: {
      reservePct: resolvedShuReserve,
      distributionPct: resolvedShuDistribution,
    },
    taxExtras: {
      ...current.taxExtras,
      taxEnabled: resolvedTaxEnabled,
      taxScheme: resolvedTaxScheme,
      taxLabel: resolvedTaxLabel,
      taxRate: taxResult.config.ratePct,
      taxDueDay: resolvedDueDay,
      npwpd: resolvedNpwpd,
      taxMode: resolvedTaxMode,
      serviceChargePct: resolvedServiceCharge,
      roundingMode: taxExtras?.roundingMode || 'none',
    },
    bookkeeping: {
      ...current.bookkeeping,
      dailyRevenueTarget: resolvedDailyTarget,
      netMarginTargetPct: resolvedMarginTarget,
      lowStockThresholdPct: resolvedLowStock,
      closingDayOfMonth: resolvedClosingDay,
      shuReservePct: resolvedShuReserve,
      shuDistributionPct: resolvedShuDistribution,
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  const nextSettings = await persistSettingsToDb(draft);

  const summaryId = `Pajak ${taxResult.config.shortCode} (${taxResult.config.ratePct}%, ${resolvedTaxMode}) • Target Rp ${resolvedDailyTarget.toLocaleString('id-ID')}/hr & Margin ${resolvedMarginTarget}% disimpan.`;
  const summaryEn = `Tax ${taxResult.config.shortCode} (${taxResult.config.ratePct}%, ${resolvedTaxMode}) • Daily target & ${resolvedMarginTarget}% margin saved.`;

  const auditLogs = await appendSettingsAudit({
    section: 'tax_finance',
    actor,
    summaryId,
    summaryEn,
  });

  await recordAccessAuditLog({
    actorName: actor,
    targetUserId: dbState.activeUserId || null,
    targetLabel: current?.profile?.name || dbState.activeOutletId || 'OUTLET-001',
    entityId: dbState.activeOutletId || 'OUTLET-001',
    category: 'settings',
    action: 'tax_targets_updated',
    summaryId,
    summaryEn,
  }).catch(() => {});

  dispatchSettingsUpdated(nextSettings);
  emitDataSync('tax');
  return {
    settings: nextSettings,
    taxConfig: taxResult.config,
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
      taxReminderDaysBefore: Math.max(
        1,
        Math.min(14, Number.parseInt(notifications.taxReminderDaysBefore, 10) || 3),
      ),
      summaryTarget: String(notifications.summaryTarget ?? '').trim(),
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
      currencyWithSpace: system.currencyWithSpace !== false,
      sessionIdleTimeoutMin: Number.parseInt(system.sessionIdleTimeoutMin, 10) || 30,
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
    const outletId = nextSettings.outletId || dbState.activeOutletId || 'OUTLET-001';
    void supabase
      .from('outlet_settings')
      .update({ system_prefs: nextSettings.system })
      .eq('outlet_id', outletId);
  }
  return nextSettings;
}

export function sendTestOutletNotification(actorName, lang = 'ID') {
  const current = getOutletSettings();
  const nowIso = getCurrentIsoNowWib();
  const actor = actorName || getActiveActorName();
  const notifications = addSharedNotification({
    id: `notif-settings-test-${Date.now()}`,
    titleId: `Tes Notifikasi Gerai (${current.profile.code})`,
    titleEn: `Outlet Test Alert (${current.profile.code})`,
    descId: `Notifikasi berjalan normal untuk ${current.profile.displayName}. Dikirim oleh ${actor}.`,
    descEn: `Alerts are active for ${current.profile.displayName}. Triggered by ${actor}.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'info',
  });

  void appendSettingsAudit({
    section: 'hardware_alerts',
    actor,
    summaryId:
      lang === 'ID'
        ? 'Tes notifikasi dikirim ke lonceng Topbar.'
        : 'Test notification delivered to Topbar bell.',
    summaryEn: 'Test notification delivered to Topbar bell.',
  });

  return { notifications, auditLogs: getOutletSettingsAuditLogs() };
}

export function exportLocalBackupSnapshot(actorName) {
  const current = getOutletSettings();
  const actor = actorName || getActiveActorName();
  const entries = {
    [OUTLET_SETTINGS_STORAGE_KEY]: JSON.stringify(current),
    taxConfig: JSON.stringify(getTaxConfig()),
  };

  const exportedAt = getCurrentIsoNowWib();
  const payload = {
    app: 'pumpkinut-finance',
    schemaVersion: 2,
    exportedAt,
    exportedBy: actor,
    outletId: current.profile.id,
    outletName: current.profile.displayName,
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

  const restoredSettings = await persistSettingsToDb(mergeWithDefaults(parsedSettings));
  syncThemeStorageKey(Boolean(restoredSettings?.system?.darkMode));
  const actor = actorName || getActiveActorName();

  syncPrimaryOutletFromSettings({
    code: restoredSettings.profile.code,
    name: restoredSettings.profile.name,
    shortName: restoredSettings.profile.shortName,
    address: restoredSettings.profile.address,
    status: restoredSettings.profile.operationalStatus === 'temp_closed' ? 'inactive' : 'active',
    drawers: restoredSettings.pos.drawers,
  });

  updateShiftDefaults({
    openingCashBalance: restoredSettings.pos.defaultOpeningCash,
    shiftCloseTime: restoredSettings.pos.shiftCloseTime,
  });

  const keys = Object.keys(parsedJson.entries);
  const auditLogs = await appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: `Pemulihan cadangan ke PostgreSQL selesai (${keys.length} modul dipulihkan).`,
    summaryEn: `Backup restore to PostgreSQL completed (${keys.length} modules restored).`,
  });

  dispatchSettingsUpdated(restoredSettings);
  return {
    restoredKeyCount: keys.length,
    settings: restoredSettings,
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.BACKUP_RESTORE,
  };
}

export async function resetOutletSettingsToDefault(actorName) {
  const current = getOutletSettings();
  const actor = actorName || INITIAL_OUTLET_SETTINGS.owner.name;

  const draft = {
    ...INITIAL_OUTLET_SETTINGS,
    system: {
      ...INITIAL_OUTLET_SETTINGS.system,
      lang: current.system.lang,
      darkMode: current.system.darkMode,
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  syncThemeStorageKey(Boolean(draft.system.darkMode));
  const resetSettings = await persistSettingsToDb(draft);

  syncPrimaryOutletFromSettings({
    code: resetSettings.profile.code,
    name: resetSettings.profile.name,
    shortName: resetSettings.profile.shortName,
    address: resetSettings.profile.address,
    status: 'active',
    drawers: resetSettings.pos.drawers,
  });

  updateShiftDefaults({
    openingCashBalance: resetSettings.pos.defaultOpeningCash,
    shiftCloseTime: resetSettings.pos.shiftCloseTime,
  });

  await updateTaxConfig(
    {
      schemeId: 'pbjt_restaurant',
      taxNameId: 'Pajak Restoran Daerah (PB1)',
      taxNameEn: 'Local Restaurant Tax (PB1)',
      shortCode: 'PB1',
      ratePct: 10,
      taxBaseMode: 'gross_sales',
      authorityId: 'Bapenda Kabupaten Blora',
      authorityEn: 'Blora Regional Revenue Agency',
      dueDayOfMonth: 15,
      npwpd: 'P.2.0041928.11.04',
      taxMode: 'exclusive',
      serviceChargePct: 0,
      roundingMode: 'none',
    },
    actor,
  );

  const auditLogs = await appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: 'Pengaturan gerai dikembalikan ke standar awal Khas Cepu (transaksi & stok tetap aman).',
    summaryEn: 'Outlet settings reset to Khas Cepu baseline (transactions & inventory preserved).',
  });

  dispatchSettingsUpdated(resetSettings);
  return {
    settings: resetSettings,
    taxConfig: getTaxConfig(),
    auditLogs,
    endpoint: OUTLET_SETTINGS_API_ENDPOINTS.RESET,
  };
}
