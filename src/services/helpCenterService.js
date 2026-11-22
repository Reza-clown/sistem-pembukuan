import {
  HELP_CENTER_API_ENDPOINTS,
  INITIAL_SUPPORT_TICKETS,
} from '../constants/helpCenterData';
import { formatRupiah } from '../utils/currency';
import {
  formatWibTime,
  getCurrentIsoNowWib,
  getTodayWibKey,
} from '../utils/dateFormatter';
import {
  formatDiagnosticPlainText,
  validateSupportTicketForm,
  validateTicketReply,
} from '../utils/helpCenterValidation';
import { resolveStockStatus } from '../utils/inventoryCalculations';
import { computeTodayScheduleSummary } from '../utils/outletSettingsValidation';
import { getShiftConfig } from './cashRegisterService';
import { getInventoryItems } from './inventoryService';
import { getOutletSettings } from './outletSettingsService';
import { getPaymentAccounts } from './paymentService';
import { getReviewIntegrations } from './reviewIntegrationService';
import { getSoundboxDevice } from './soundboxService';
import { getStaffMembers } from './staffService';
import { getTaxConfig } from './taxService';
import { addSharedNotification, getRecentTransactions } from './transactionService';

export const HELP_TICKETS_STORAGE_KEY = 'pumpkinut_help_tickets_v1';
export const HELP_PREFS_STORAGE_KEY = 'pumpkinut_help_prefs_v1';
export const HELP_CHECKLIST_STORAGE_KEY = 'pumpkinut_help_shift_checklist_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

function sortTicketsByUpdated(tickets) {
  return [...tickets].sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt || 0).getTime() -
      new Date(a.updatedAt || a.createdAt || 0).getTime(),
  );
}

export function getHelpPreferences() {
  const stored = readJsonStorage(HELP_PREFS_STORAGE_KEY, null);
  const prefs = stored && typeof stored === 'object' ? stored : {};
  return {
    bookmarkedGuideIds: Array.isArray(prefs.bookmarkedGuideIds)
      ? prefs.bookmarkedGuideIds
      : [],
    feedbackVotes:
      prefs.feedbackVotes && typeof prefs.feedbackVotes === 'object'
        ? prefs.feedbackVotes
        : {},
  };
}

export function toggleGuideBookmark(guideId) {
  const current = getHelpPreferences();
  const exists = current.bookmarkedGuideIds.includes(guideId);
  const nextIds = exists
    ? current.bookmarkedGuideIds.filter((id) => id !== guideId)
    : [...current.bookmarkedGuideIds, guideId];

  const updated = { ...current, bookmarkedGuideIds: nextIds };
  writeJsonStorage(HELP_PREFS_STORAGE_KEY, updated);
  return updated;
}

export function recordHelpFeedback(itemType, itemId, vote) {
  const current = getHelpPreferences();
  const key = `${itemType}:${itemId}`;
  const updated = {
    ...current,
    feedbackVotes: {
      ...current.feedbackVotes,
      [key]: { vote, at: getCurrentIsoNowWib() },
    },
  };
  writeJsonStorage(HELP_PREFS_STORAGE_KEY, updated);
  return updated;
}

export function getDailyChecklistState(dateKey = getTodayWibKey()) {
  const stored = readJsonStorage(HELP_CHECKLIST_STORAGE_KEY, null);
  if (!stored || typeof stored !== 'object' || stored.dateKey !== dateKey) {
    const fresh = {
      dateKey,
      completedIds: [],
      updatedAt: null,
    };
    writeJsonStorage(HELP_CHECKLIST_STORAGE_KEY, fresh);
    return fresh;
  }
  return {
    dateKey,
    completedIds: Array.isArray(stored.completedIds) ? stored.completedIds : [],
    updatedAt: stored.updatedAt || null,
  };
}

export function toggleDailyChecklistStep(stepId, dateKey = getTodayWibKey()) {
  const current = getDailyChecklistState(dateKey);
  const exists = current.completedIds.includes(stepId);
  const completedIds = exists
    ? current.completedIds.filter((id) => id !== stepId)
    : [...current.completedIds, stepId];

  const updated = {
    dateKey,
    completedIds,
    updatedAt: getCurrentIsoNowWib(),
  };
  writeJsonStorage(HELP_CHECKLIST_STORAGE_KEY, updated);
  return updated;
}

export function resetDailyChecklist(dateKey = getTodayWibKey()) {
  const reset = {
    dateKey,
    completedIds: [],
    updatedAt: getCurrentIsoNowWib(),
  };
  writeJsonStorage(HELP_CHECKLIST_STORAGE_KEY, reset);
  return reset;
}

export function getSupportTickets() {
  const stored = readJsonStorage(HELP_TICKETS_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(HELP_TICKETS_STORAGE_KEY, INITIAL_SUPPORT_TICKETS);
    return sortTicketsByUpdated(INITIAL_SUPPORT_TICKETS);
  }
  return sortTicketsByUpdated(stored);
}

function generateTicketId(existingTickets) {
  const compactDate = getTodayWibKey().replace(/-/g, '');
  let maxSeq = 0;
  for (const ticket of existingTickets) {
    const m = /^TKT-\d{8}-(\d+)$/i.exec(String(ticket.id || ''));
    if (m) {
      maxSeq = Math.max(maxSeq, Number.parseInt(m[1], 10));
    }
  }
  const nextSeq = String(Math.max(maxSeq + 1, existingTickets.length + 1)).padStart(3, '0');
  return `TKT-${compactDate}-${nextSeq}`;
}

export async function createSupportTicket(payload = {}, actorName, lang = 'ID') {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const check = validateSupportTicketForm(payload, lang);
  if (!check.isValid) {
    const firstMsg = Object.values(check.errors)[0];
    const err = new Error(firstMsg || 'Data tiket bantuan belum lengkap.');
    err.fieldErrors = check.errors;
    throw err;
  }

  const settings = getOutletSettings();
  const currentTickets = getSupportTickets();
  const nowIso = getCurrentIsoNowWib();
  const ticketId = generateTicketId(currentTickets);
  const reporterName = String(payload.reporterName ?? actorName ?? settings.owner.name).trim();
  const cleanSubject = String(payload.subject ?? '').trim();
  const cleanDesc = String(payload.description ?? '').trim();

  let diagnosticSummary = payload.diagnosticSummary || null;
  if (!diagnosticSummary && payload.attachDiagnostics) {
    const diag = runOutletDiagnostics(lang);
    diagnosticSummary = formatDiagnosticPlainText(diag, lang);
  }

  const created = {
    id: ticketId,
    outletId: settings.profile.id || 'OUTLET-001',
    outletName: settings.profile.displayName || 'Gerai Produksi Khas Cepu',
    category: payload.category,
    priority: payload.priority || 'normal',
    status: 'open',
    subject: cleanSubject,
    description: cleanDesc,
    referenceLabel: String(payload.referenceLabel ?? '').trim() || null,
    reporterName,
    reporterEmail: String(payload.reporterEmail ?? '').trim().toLowerCase(),
    source: payload.source || 'help_center',
    isDemoSeed: false,
    diagnosticSummary,
    createdAt: nowIso,
    updatedAt: nowIso,
    messages: [
      {
        id: `MSG-${Date.now()}`,
        senderRole: 'user',
        senderName: reporterName,
        text: cleanDesc,
        at: nowIso,
      },
    ],
  };

  const nextTickets = sortTicketsByUpdated([created, ...currentTickets]);
  writeJsonStorage(HELP_TICKETS_STORAGE_KEY, nextTickets);

  addSharedNotification({
    id: `notif-ticket-${ticketId}`,
    titleId: `Tiket Bantuan Dibuat: ${ticketId}`,
    titleEn: `Support Ticket Created: ${ticketId}`,
    descId: `${cleanSubject} (Pelapor: ${reporterName}).`,
    descEn: `${cleanSubject} (Reporter: ${reporterName}).`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: payload.priority === 'urgent' ? 'warning' : 'info',
  });

  return {
    ticket: created,
    tickets: nextTickets,
    endpoint: HELP_CENTER_API_ENDPOINTS.TICKETS_CREATE,
  };
}

export async function submitExternalContactTicket(
  { nama, email, subjek, pesan } = {},
  lang = 'ID',
) {
  return createSupportTicket(
    {
      category: 'account_access',
      priority: 'normal',
      subject: subjek,
      description: pesan,
      reporterName: nama,
      reporterEmail: email,
      source: 'contact_admin',
      attachDiagnostics: false,
    },
    nama,
    lang,
  );
}

export async function addTicketReply(ticketId, rawMessage, actorName, lang = 'ID') {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const check = validateTicketReply(rawMessage, lang);
  if (!check.isValid) {
    throw new Error(check.error);
  }

  const currentTickets = getSupportTickets();
  const target = currentTickets.find((t) => t.id === ticketId);
  if (!target) {
    throw new Error(lang === 'ID' ? 'Tiket tidak ditemukan.' : 'Support ticket not found.');
  }

  const nowIso = getCurrentIsoNowWib();
  const cleanMessage = String(rawMessage ?? '').trim();
  const settings = getOutletSettings();
  const senderName = String(actorName || settings.owner.name || 'Owner Gerai').trim();

  const replyEntry = {
    id: `MSG-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    senderRole: 'user',
    senderName,
    text: cleanMessage,
    at: nowIso,
  };

  const nextStatus = target.status === 'resolved' ? 'open' : target.status;
  const updatedTicket = {
    ...target,
    status: nextStatus,
    updatedAt: nowIso,
    messages: [...(target.messages || []), replyEntry],
  };

  const nextTickets = sortTicketsByUpdated(
    currentTickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
  );
  writeJsonStorage(HELP_TICKETS_STORAGE_KEY, nextTickets);

  return {
    ticket: updatedTicket,
    tickets: nextTickets,
    endpoint: HELP_CENTER_API_ENDPOINTS.TICKET_REPLIES,
  };
}

export async function updateTicketStatus(ticketId, nextStatus, actorName, lang = 'ID') {
  await new Promise((resolve) => setTimeout(resolve, 140));
  if (!['open', 'in_progress', 'resolved'].includes(nextStatus)) {
    throw new Error(lang === 'ID' ? 'Status tiket tidak valid.' : 'Invalid ticket status.');
  }

  const currentTickets = getSupportTickets();
  const target = currentTickets.find((t) => t.id === ticketId);
  if (!target) {
    throw new Error(lang === 'ID' ? 'Tiket tidak ditemukan.' : 'Support ticket not found.');
  }

  const nowIso = getCurrentIsoNowWib();
  const settings = getOutletSettings();
  const actor = String(actorName || settings.owner.name || 'Owner Gerai').trim();
  const statusNote =
    nextStatus === 'resolved'
      ? lang === 'ID'
        ? `Status tiket ditandai Selesai oleh ${actor}.`
        : `Ticket marked Resolved by ${actor}.`
      : lang === 'ID'
        ? `Tiket dibuka kembali oleh ${actor}.`
        : `Ticket reopened by ${actor}.`;

  const updatedTicket = {
    ...target,
    status: nextStatus,
    updatedAt: nowIso,
    messages: [
      ...(target.messages || []),
      {
        id: `MSG-SYS-${Date.now()}`,
        senderRole: 'system',
        senderName: 'Sistem Bantuan',
        text: statusNote,
        at: nowIso,
      },
    ],
  };

  const nextTickets = sortTicketsByUpdated(
    currentTickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
  );
  writeJsonStorage(HELP_TICKETS_STORAGE_KEY, nextTickets);

  if (nextStatus === 'resolved') {
    addSharedNotification({
      id: `notif-ticket-resolved-${ticketId}-${Date.now()}`,
      titleId: `Tiket Selesai: ${ticketId}`,
      titleEn: `Ticket Resolved: ${ticketId}`,
      descId: `${target.subject} telah ditandai selesai.`,
      descEn: `${target.subject} has been marked resolved.`,
      timeId: `Baru saja (${formatWibTime(nowIso)})`,
      timeEn: `Just now (${formatWibTime(nowIso)})`,
      unread: false,
      type: 'success',
    });
  }

  return {
    ticket: updatedTicket,
    tickets: nextTickets,
    endpoint: HELP_CENTER_API_ENDPOINTS.TICKET_STATUS,
  };
}

export function getTicketReferenceOptions(lang = 'ID') {
  const isId = lang === 'ID';
  const transactions = getRecentTransactions().slice(0, 5);
  const accounts = getPaymentAccounts();

  const options = [
    {
      value: '',
      label: isId ? 'Tanpa referensi khusus' : 'No specific reference',
    },
  ];

  for (const trx of transactions) {
    options.push({
      value: `${trx.id} (${trx.description})`,
      label: `${isId ? 'Transaksi' : 'Transaction'}: ${trx.id} (${trx.description})`,
    });
  }

  for (const acc of accounts) {
    options.push({
      value: `${acc.providerName} (${acc.accountName})`,
      label: `${isId ? 'Kanal Pembayaran' : 'Payment Channel'}: ${acc.providerName} (${acc.accountName})`,
    });
  }

  return options;
}

function measureLocalStorageUsage() {
  let moduleCount = 0;
  let totalChars = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('pumpkinut_')) continue;
      moduleCount += 1;
      const val = window.localStorage.getItem(key) || '';
      totalChars += key.length + val.length;
    }
  } catch {
    return { moduleCount: 0, storageKb: 0 };
  }
  const bytes = totalChars * 2;
  return {
    moduleCount,
    storageKb: Math.round((bytes / 1024) * 10) / 10,
  };
}

export function runOutletDiagnostics(lang = 'ID') {
  const isId = lang === 'ID';
  const nowIso = getCurrentIsoNowWib();

  const settings = getOutletSettings();
  const schedule = computeTodayScheduleSummary(
    settings.profile.operationalStatus,
    settings.operatingHours,
    lang,
  );
  const shiftConfig = getShiftConfig();
  const transactions = getRecentTransactions();
  const accounts = getPaymentAccounts();
  const soundbox = getSoundboxDevice();
  const taxConfig = getTaxConfig();
  const staff = getStaffMembers();
  const inventoryItems = getInventoryItems();
  const reviewIntegrations = getReviewIntegrations();
  const storageStats = measureLocalStorageUsage();

  // Check 1: Outlet identity & today schedule
  const hasCompleteIdentity =
    String(settings.profile.name || '').trim().length >= 3 &&
    String(settings.profile.phone || '').trim().length >= 9 &&
    String(settings.profile.address || '').trim().length >= 10;
  const outletStatus =
    !hasCompleteIdentity || settings.profile.operationalStatus === 'temp_closed'
      ? 'warn'
      : 'ok';

  // Check 2: POS drawers & pending transactions
  const drawers = Array.isArray(settings.pos.drawers) ? settings.pos.drawers : [];
  const pendingTrxCount = transactions.filter((t) => t.status === 'pending').length;
  const openingCash = Number(
    shiftConfig?.openingCashBalance ?? settings.pos.defaultOpeningCash ?? 0,
  );
  const posStatus =
    drawers.length === 0 ? 'error' : pendingTrxCount > 0 ? 'warn' : 'ok';

  // Check 3: QRIS, Bank & Soundbox readiness
  const disruptedCount = accounts.filter((a) => a.status === 'disrupted').length;
  const pendingVerifyCount = accounts.filter(
    (a) => a.status === 'pending_verification',
  ).length;
  const activeChannelCount = accounts.filter(
    (a) => a.status === 'active' || a.status === 'connected',
  ).length;
  const soundboxBlocked =
    soundbox.status === 'offline' || soundbox.status === 'error';
  const soundboxMuted = Boolean(soundbox.silentMode) || Number(soundbox.volumePct) === 0;
  const qrisStatus =
    disruptedCount > 0 || soundboxBlocked
      ? 'error'
      : pendingVerifyCount > 0 || soundboxMuted
        ? 'warn'
        : 'ok';
  const primaryQris =
    accounts.find((a) => a.accountType === 'qris_dynamic') || accounts[0] || null;

  // Check 4: Tax config & SHU split
  const shuSum =
    Math.round(Number(settings.bookkeeping.shuReservePct || 0)) +
    Math.round(Number(settings.bookkeeping.shuDistributionPct || 0));
  const hasNpwpd = String(taxConfig?.npwpd || '').trim().length > 0;
  const taxStatus = shuSum !== 100 ? 'error' : !hasNpwpd ? 'warn' : 'ok';

  // Check 5: Active staff & email login coverage
  const activeStaff = staff.filter((m) => m.status === 'active');
  const emailConfiguredCount = activeStaff.filter(
    (m) => String(m.email || '').trim().length > 0,
  ).length;
  const missingEmailCount = activeStaff.length - emailConfiguredCount;
  const staffStatus =
    activeStaff.length === 0 || missingEmailCount > 0 ? 'warn' : 'ok';

  // Check 6: Inventory stock alerts, review integrations & browser storage
  let lowStockCount = 0;
  let emptyStockCount = 0;
  for (const item of inventoryItems) {
    const st = resolveStockStatus(item.quantity, item.minStock);
    if (st === 'empty') emptyStockCount += 1;
    else if (st === 'low') lowStockCount += 1;
  }
  const webhookErrorCount = reviewIntegrations.filter(
    (r) => r.isActive && r.status === 'error',
  ).length;
  const storageInventoryStatus =
    emptyStockCount > 0 || lowStockCount > 0 || webhookErrorCount > 0 ? 'warn' : 'ok';

  const checks = [
    {
      id: 'outlet_identity',
      status: outletStatus,
      title: isId
        ? 'Profil Gerai & Jadwal Operasional'
        : 'Outlet Profile & Operating Schedule',
      detail: isId
        ? `${settings.profile.displayName} (${settings.profile.code}): ${schedule.statusBadge} (${schedule.detailText}).`
        : `${settings.profile.displayName} (${settings.profile.code}): ${schedule.statusBadge} (${schedule.detailText}).`,
      actionLabel: isId ? 'Buka Profil Gerai' : 'Open Outlet Profile',
      actionRoute: '/pengaturan-gerai',
      actionState: { initialTab: 'profile' },
    },
    {
      id: 'pos_shift',
      status: posStatus,
      title: isId ? 'Laci Kasir & Transaksi Pending' : 'Cash Drawers & Pending Orders',
      detail: isId
        ? `${drawers.length} laci aktif (${drawers.join(', ') || '-'}), modal awal ${formatRupiah(openingCash, true)}, ${pendingTrxCount} transaksi masih pending.`
        : `${drawers.length} active drawers (${drawers.join(', ') || '-'}), float ${formatRupiah(openingCash, true)}, ${pendingTrxCount} pending transactions.`,
      actionLabel:
        pendingTrxCount > 0
          ? isId
            ? 'Periksa Transaksi Pending'
            : 'Inspect Pending Orders'
          : isId
            ? 'Atur Laci & Shift'
            : 'Configure Drawers',
      actionRoute: pendingTrxCount > 0 ? '/riwayat-transaksi' : '/pengaturan-gerai',
      actionState: pendingTrxCount > 0 ? undefined : { initialTab: 'pos_receipt' },
    },
    {
      id: 'qris_soundbox',
      status: qrisStatus,
      title: isId
        ? 'Kanal QRIS, Bank & Soundbox 4G'
        : 'QRIS Channels, Bank & 4G Soundbox',
      detail: isId
        ? `${activeChannelCount}/${accounts.length} kanal aktif/terhubung (${disruptedCount} gangguan, ${pendingVerifyCount} tunggu verifikasi). Soundbox ${soundbox.serialNumber}: ${soundbox.status}, volume ${soundbox.volumePct}%${soundboxMuted ? ' (mode senyap/0%)' : ''}.`
        : `${activeChannelCount}/${accounts.length} channels active (${disruptedCount} disrupted, ${pendingVerifyCount} pending verification). Soundbox ${soundbox.serialNumber}: ${soundbox.status}, volume ${soundbox.volumePct}%${soundboxMuted ? ' (muted)' : ''}.`,
      actionLabel: isId ? 'Kelola QRIS & Bank' : 'Manage QRIS & Bank',
      actionRoute: '/integrasi-qris-bank',
      supportsLiveSoundboxTest: true,
      supportsLiveQrisTest: Boolean(primaryQris),
    },
    {
      id: 'tax_bookkeeping',
      status: taxStatus,
      title: isId ? 'Konfigurasi Pajak & Rasio SHU' : 'Tax Configuration & SHU Split',
      detail: isId
        ? `Skema ${taxConfig.shortCode} ${taxConfig.ratePct}% (jatuh tempo tgl ${taxConfig.dueDayOfMonth}), NPWPD ${hasNpwpd ? taxConfig.npwpd : 'belum diisi'}, rasio SHU ${settings.bookkeeping.shuReservePct}% / ${settings.bookkeeping.shuDistributionPct}% (total ${shuSum}%).`
        : `Scheme ${taxConfig.shortCode} ${taxConfig.ratePct}% (due day ${taxConfig.dueDayOfMonth}), NPWPD ${hasNpwpd ? taxConfig.npwpd : 'missing'}, SHU split ${settings.bookkeeping.shuReservePct}% / ${settings.bookkeeping.shuDistributionPct}% (total ${shuSum}%).`,
      actionLabel: isId ? 'Atur Pajak & SHU' : 'Configure Tax & SHU',
      actionRoute: '/pengaturan-gerai',
      actionState: { initialTab: 'tax_finance' },
    },
    {
      id: 'staff_access',
      status: staffStatus,
      title: isId ? 'Akun User Aktif & Login Email' : 'Active Users & Email Login',
      detail: isId
        ? `${activeStaff.length} user aktif, ${emailConfiguredCount}/${activeStaff.length} memiliki email login terdaftar (${missingEmailCount} belum diatur).`
        : `${activeStaff.length} active users, ${emailConfiguredCount}/${activeStaff.length} have login email configured (${missingEmailCount} missing).`,
      actionLabel: isId ? 'Buka Kelola Hak Akses' : 'Open Access Control',
      actionRoute: '/kelola-hak-akses',
      actionState: { activeTab: 'users' },
    },
    {
      id: 'storage_inventory',
      status: storageInventoryStatus,
      title: isId
        ? 'Stok Gudang, Webhook & Penyimpanan Lokal'
        : 'Inventory Stock, Webhooks & Local Storage',
      detail: isId
        ? `${inventoryItems.length} bahan terpantau (${emptyStockCount} habis, ${lowStockCount} menipis), ${webhookErrorCount} webhook error, ${storageStats.moduleCount} modul lokal (${storageStats.storageKb} KB).`
        : `${inventoryItems.length} materials tracked (${emptyStockCount} empty, ${lowStockCount} low), ${webhookErrorCount} webhook errors, ${storageStats.moduleCount} local modules (${storageStats.storageKb} KB).`,
      actionLabel: isId ? 'Tinjau Stok Gudang' : 'Review Warehouse Stock',
      actionRoute: '/menu-inventaris',
      supportsBackupExport: true,
    },
  ];

  const okCount = checks.filter((c) => c.status === 'ok').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const errorCount = checks.filter((c) => c.status === 'error').length;

  return {
    endpoint: HELP_CENTER_API_ENDPOINTS.DIAGNOSTICS,
    checkedAt: formatWibTime(nowIso),
    checkedAtIso: nowIso,
    summary: {
      okCount,
      warnCount,
      errorCount,
      totalCount: checks.length,
      overallStatus: errorCount > 0 ? 'error' : warnCount > 0 ? 'warn' : 'ok',
    },
    checks,
    primaryQrisAccountId: primaryQris?.id || null,
    soundboxDeviceId: soundbox.id || 'SBX-001',
    environment: {
      outletCode: settings.profile.code || 'CPU-01',
      outletName: settings.profile.displayName || 'Gerai Produksi Khas Cepu',
      lang: settings.system.lang || lang,
      darkMode: Boolean(settings.system.darkMode),
      moduleCount: storageStats.moduleCount,
      storageKb: storageStats.storageKb,
      storageMode: isId ? 'Penyimpanan Lokal Browser (Demo Siap API)' : 'Browser LocalStorage (API-Ready Demo)',
    },
  };
}
