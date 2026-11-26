import {
  INITIAL_OUTLET_SETTINGS,
  OUTLET_SETTINGS_API_ENDPOINTS,
} from '../constants/outletSettingsData';
import { getTodayWibKey, getCurrentIsoNowWib, formatWibTime } from '../utils/dateFormatter';
import {
  validateBackupPayload,
  validateHardwareAndAlerts,
  validateOwnerAndSystem,
  validatePosAndReceipt,
  validateProfileAndHours,
  validateTaxAndBookkeeping,
} from '../utils/outletSettingsValidation';
import { getShiftConfig, updateShiftDefaults } from './cashRegisterService';
import { getOutlets, syncPrimaryOutletFromSettings } from './staffService';
import { getTaxConfig, updateTaxConfig } from './taxService';
import { addSharedNotification } from './transactionService';

export const OUTLET_SETTINGS_STORAGE_KEY = 'pumpkinut_outlet_settings_v1';
export const OUTLET_SETTINGS_AUDIT_KEY = 'pumpkinut_outlet_settings_audit_v1';
export const OUTLET_SETTINGS_UPDATED_EVENT = 'pumpkinut:outlet-settings-updated';

const THEME_PREF_KEY = 'pumpkinut_theme_v1';
const jsonReadCache = new Map();

function syncThemeStorageKey(isDark) {
  try {
    window.localStorage.setItem(THEME_PREF_KEY, isDark ? 'dark' : 'light');
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      jsonReadCache.delete(key);
      return fallback;
    }
    const cached = jsonReadCache.get(key);
    if (cached && cached.raw === raw) {
      return cached.parsed ?? fallback;
    }
    const parsed = JSON.parse(raw);
    jsonReadCache.set(key, { raw, parsed });
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    const raw = JSON.stringify(value);
    window.localStorage.setItem(key, raw);
    jsonReadCache.set(key, { raw, parsed: value });
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

function mergeWithDefaults(stored) {
  const base = INITIAL_OUTLET_SETTINGS;
  const src = stored && typeof stored === 'object' ? stored : {};
  const mergedProfile = { ...base.profile, ...(src.profile || {}) };
  if (typeof mergedProfile.displayName === 'string' && /pumpkinitufood/i.test(mergedProfile.displayName)) {
    mergedProfile.displayName = mergedProfile.displayName.replace(/pumpkinitufood/gi, 'PumpkinutFood');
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
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AY';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function dispatchSettingsUpdated(settings) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OUTLET_SETTINGS_UPDATED_EVENT, { detail: settings }),
  );
}

export function getOutletSettings() {
  const stored = readJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, null);
  const merged = mergeWithDefaults(stored);

  if (!stored || typeof stored !== 'object') {
    try {
      const explicitTheme = window.localStorage.getItem(THEME_PREF_KEY);
      if (explicitTheme === 'dark' || explicitTheme === 'light') {
        merged.system.darkMode = explicitTheme === 'dark';
      }
    } catch {
      // Ignore storage access errors.
    }
    writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, merged);
  }

  // Hydrate coupled operational defaults from active shift and outlet records.
  try {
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
    if (Array.isArray(outlets) && outlets[0]?.drawers?.length > 0 && !stored?.pos?.drawers) {
      merged.pos.drawers = outlets[0].drawers;
    }
  } catch {
    // Keep stored defaults if coupled readers fail.
  }

  return merged;
}

export function getOutletSettingsAuditLogs() {
  const stored = readJsonStorage(OUTLET_SETTINGS_AUDIT_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;

  const seed = [
    {
      id: 'AUD-SET-001',
      section: 'profile',
      actor: 'Arif Yuridul Firdaus',
      summaryId: 'Konfigurasi awal Gerai Produksi Khas Cepu (CPU-01) aktif.',
      summaryEn: 'Baseline configuration for Khas Cepu Production Outlet (CPU-01) active.',
      at: '2026-11-19T08:00:00+07:00',
    },
  ];
  writeJsonStorage(OUTLET_SETTINGS_AUDIT_KEY, seed);
  return seed;
}

function appendSettingsAudit({ section, actor, summaryId, summaryEn }) {
  const existing = getOutletSettingsAuditLogs();
  const entry = {
    id: `AUD-SET-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    section,
    actor: actor || 'Arif Yuridul Firdaus',
    summaryId,
    summaryEn,
    at: getCurrentIsoNowWib(),
  };
  const next = [entry, ...existing].slice(0, 60);
  writeJsonStorage(OUTLET_SETTINGS_AUDIT_KEY, next);
  return next;
}

export async function saveOutletProfileAndHours(
  { profile, operatingHours },
  actorName,
  lang = 'ID',
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const check = validateProfileAndHours(profile, operatingHours, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Data profil atau jam operasional belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || current.owner.name || 'Arif Yuridul Firdaus';
  const cleanCode = String(profile.code).trim().toUpperCase();
  const cleanName = String(profile.name).trim();
  const cleanDisplayName = String(profile.displayName).trim();
  const cleanShortName =
    String(profile.shortName ?? '').trim() ||
    cleanName.replace(/^Gerai\s+Produksi\s+/i, '').trim() ||
    cleanName;

  const nextSettings = {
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

  writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, nextSettings);

  syncPrimaryOutletFromSettings({
    code: cleanCode,
    name: cleanName,
    shortName: cleanShortName,
    address: nextSettings.profile.address,
    status: nextSettings.profile.operationalStatus === 'temp_closed' ? 'inactive' : 'active',
  });

  const auditLogs = appendSettingsAudit({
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
  await new Promise((resolve) => setTimeout(resolve, 180));
  const check = validatePosAndReceipt(pos, receipt, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan kasir atau struk belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || current.owner.name || 'Arif Yuridul Firdaus';
  const cleanDrawers = Array.from(
    new Set(
      (pos.drawers || [])
        .map((d) => String(d ?? '').trim())
        .filter(Boolean),
    ),
  );
  const cleanOpeningCash = Math.max(0, Math.round(Number(pos.defaultOpeningCash) || 0));

  const nextSettings = {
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

  writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, nextSettings);

  syncPrimaryOutletFromSettings({ drawers: cleanDrawers });
  updateShiftDefaults({
    openingCashBalance: cleanOpeningCash,
    shiftCloseTime: nextSettings.pos.shiftCloseTime,
  });

  const auditLogs = appendSettingsAudit({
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
  await new Promise((resolve) => setTimeout(resolve, 180));
  const check = validateTaxAndBookkeeping(taxConfig, taxExtras, bookkeeping, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan pajak atau pembukuan belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || current.owner.name || 'Arif Yuridul Firdaus';

  const taxResult = await updateTaxConfig(
    {
      ...taxConfig,
      taxMode: taxExtras.taxMode,
      serviceChargePct: Number(taxExtras.serviceChargePct) || 0,
      roundingMode: taxExtras.roundingMode,
      lang,
    },
    actor,
  );

  const nextSettings = {
    ...current,
    taxExtras: {
      ...current.taxExtras,
      taxMode: taxExtras.taxMode || 'exclusive',
      serviceChargePct: Math.max(0, Number(taxExtras.serviceChargePct) || 0),
      roundingMode: taxExtras.roundingMode || 'none',
    },
    bookkeeping: {
      ...current.bookkeeping,
      dailyRevenueTarget: Math.max(0, Math.round(Number(bookkeeping.dailyRevenueTarget) || 0)),
      netMarginTargetPct: Math.max(0, Math.min(100, Number(bookkeeping.netMarginTargetPct) || 0)),
      lowStockThresholdPct: Math.max(5, Math.min(80, Number(bookkeeping.lowStockThresholdPct) || 20)),
      closingDayOfMonth: Number.parseInt(bookkeeping.closingDayOfMonth, 10) || 28,
      shuReservePct: Math.round(Number(bookkeeping.shuReservePct) || 30),
      shuDistributionPct: Math.round(Number(bookkeeping.shuDistributionPct) || 70),
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, nextSettings);

  const auditLogs = appendSettingsAudit({
    section: 'tax_finance',
    actor,
    summaryId: `Pajak ${taxResult.config.shortCode} (${taxResult.config.ratePct}%) & rasio SHU ${nextSettings.bookkeeping.shuReservePct}/${nextSettings.bookkeeping.shuDistributionPct} disimpan.`,
    summaryEn: `Tax ${taxResult.config.shortCode} (${taxResult.config.ratePct}%) & SHU ${nextSettings.bookkeeping.shuReservePct}/${nextSettings.bookkeeping.shuDistributionPct} split saved.`,
  });

  dispatchSettingsUpdated(nextSettings);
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
  await new Promise((resolve) => setTimeout(resolve, 160));
  const check = validateHardwareAndAlerts(hardware, notifications, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Pengaturan perangkat atau notifikasi belum valid.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const current = getOutletSettings();
  const actor = actorName || current.owner.name || 'Arif Yuridul Firdaus';

  const nextSettings = {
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

  writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, nextSettings);

  const auditLogs = appendSettingsAudit({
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
  await new Promise((resolve) => setTimeout(resolve, 160));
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

  const nextSettings = {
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

  syncThemeStorageKey(nextSettings.system.darkMode);
  writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, nextSettings);

  const auditLogs = appendSettingsAudit({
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
    try {
      window.localStorage.setItem(
        'pumpkinut_theme_v1',
        patch.darkMode ? 'dark' : 'light',
      );
    } catch {
      // Ignore storage quota errors in restricted browser contexts.
    }
  }
  writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, nextSettings);
  dispatchSettingsUpdated(nextSettings);
  return nextSettings;
}

export function sendTestOutletNotification(actorName, lang = 'ID') {
  const current = getOutletSettings();
  const nowIso = getCurrentIsoNowWib();
  const actor = actorName || current.owner.name || 'Arif Yuridul Firdaus';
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

  const auditLogs = appendSettingsAudit({
    section: 'hardware_alerts',
    actor,
    summaryId:
      lang === 'ID'
        ? 'Tes notifikasi dikirim ke lonceng Topbar.'
        : 'Test notification delivered to Topbar bell.',
    summaryEn: 'Test notification delivered to Topbar bell.',
  });

  return { notifications, auditLogs };
}

export function exportLocalBackupSnapshot(actorName) {
  const current = getOutletSettings();
  const actor = actorName || current.owner.name || 'Arif Yuridul Firdaus';
  const entries = {};

  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('pumpkinut_')) continue;
      entries[key] = window.localStorage.getItem(key);
    }
  } catch {
    // Fallback to settings snapshot if storage iteration is blocked.
    entries[OUTLET_SETTINGS_STORAGE_KEY] = JSON.stringify(current);
  }

  const exportedAt = getCurrentIsoNowWib();
  const payload = {
    app: 'pumpkinut-finance',
    schemaVersion: 1,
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
  const auditLogs = appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: `Cadangan lokal JSON diekspor (${keyCount} modul data, ${filename}).`,
    summaryEn: `Local JSON backup exported (${keyCount} data modules, ${filename}).`,
  });

  return { filename, keyCount, exportedAt, auditLogs };
}

export async function restoreLocalBackupSnapshot(parsedJson, actorName, lang = 'ID') {
  await new Promise((resolve) => setTimeout(resolve, 220));
  const check = validateBackupPayload(parsedJson, lang);
  if (!check.isValid) {
    throw new Error(check.error);
  }

  const keys = Object.keys(parsedJson.entries);
  for (const key of keys) {
    const val = parsedJson.entries[key];
    if (typeof val === 'string') {
      window.localStorage.setItem(key, val);
    } else if (val !== undefined && val !== null) {
      window.localStorage.setItem(key, JSON.stringify(val));
    }
  }

  jsonReadCache.clear();
  const restoredSettings = getOutletSettings();
  syncThemeStorageKey(Boolean(restoredSettings?.system?.darkMode));
  const actor = actorName || restoredSettings.owner.name || 'Arif Yuridul Firdaus';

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

  const auditLogs = appendSettingsAudit({
    section: 'system_backup',
    actor,
    summaryId: `Pemulihan cadangan selesai (${keys.length} modul dipulihkan).`,
    summaryEn: `Backup restore completed (${keys.length} modules restored).`,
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
  await new Promise((resolve) => setTimeout(resolve, 220));
  const current = getOutletSettings();
  const actor = actorName || INITIAL_OUTLET_SETTINGS.owner.name;

  // Preserve current language and theme choice so UI does not flash unexpectedly on reset.
  const resetSettings = {
    ...INITIAL_OUTLET_SETTINGS,
    system: {
      ...INITIAL_OUTLET_SETTINGS.system,
      lang: current.system.lang,
      darkMode: current.system.darkMode,
    },
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actor,
  };

  syncThemeStorageKey(Boolean(resetSettings.system.darkMode));
  writeJsonStorage(OUTLET_SETTINGS_STORAGE_KEY, resetSettings);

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

  const auditLogs = appendSettingsAudit({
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
