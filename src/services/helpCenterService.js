import { HELP_CENTER_API_ENDPOINTS } from '../constants/helpCenterData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import {
  mapSupportTicketFromDb,
  mapSupportTicketToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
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
import { getReviewIntegrations } from './reviewIntegrationService';
import { getStaffMembers } from './staffService';
import { getTaxConfig } from './taxService';
import { addSharedNotification, getRecentTransactions } from './transactionService';

export const HELP_TICKETS_STORAGE_KEY = 'pumpkinut_help_tickets_v2';
export const HELP_PREFS_STORAGE_KEY = 'pumpkinut_help_prefs_v1';
export const HELP_CHECKLIST_STORAGE_KEY = 'pumpkinut_help_shift_checklist_v1';

function sortTicketsByUpdated(tickets) {
  return [...tickets].sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt || 0).getTime() -
      new Date(a.updatedAt || a.createdAt || 0).getTime(),
  );
}

export function getHelpPreferences() {
  const prefs = dbState.helpPreferences || {};
  return {
    bookmarkedGuideIds: Array.isArray(prefs.bookmarkedIds)
      ? prefs.bookmarkedIds
      : Array.isArray(prefs.bookmarkedGuideIds)
        ? prefs.bookmarkedGuideIds
        : [],
    feedbackVotes:
      prefs.feedbackVotes && typeof prefs.feedbackVotes === 'object'
        ? prefs.feedbackVotes
        : {},
  };
}

function persistHelpPreferences(updated) {
  dbState.helpPreferences = {
    bookmarkedIds: updated.bookmarkedGuideIds,
    feedbackVotes: updated.feedbackVotes,
  };
  emitDataSync('helpCenter');

  if (supabase && dbState.activeUserId) {
    void supabase.from('help_preferences').upsert(
      {
        user_id: dbState.activeUserId,
        bookmarked_guide_ids: updated.bookmarkedGuideIds,
        feedback_votes: updated.feedbackVotes,
      },
      { onConflict: 'user_id' },
    );
  }
}

export function toggleGuideBookmark(guideId) {
  const current = getHelpPreferences();
  const exists = current.bookmarkedGuideIds.includes(guideId);
  const nextIds = exists
    ? current.bookmarkedGuideIds.filter((id) => id !== guideId)
    : [...current.bookmarkedGuideIds, guideId];

  const updated = { ...current, bookmarkedGuideIds: nextIds };
  persistHelpPreferences(updated);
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
  persistHelpPreferences(updated);
  return updated;
}

export function getDailyChecklistState(dateKey = getTodayWibKey()) {
  const stored = dbState.dailyChecklist;
  if (!stored || stored.date !== dateKey) {
    return {
      dateKey,
      completedIds: [],
      updatedAt: null,
    };
  }
  return {
    dateKey,
    completedIds: Array.isArray(stored.completedIds) ? stored.completedIds : [],
    updatedAt: stored.updatedAt || null,
  };
}

function persistDailyChecklist(updated) {
  dbState.dailyChecklist = {
    date: updated.dateKey,
    completedIds: updated.completedIds,
    updatedAt: updated.updatedAt,
  };
  emitDataSync('helpCenter');

  if (supabase && dbState.activeUserId) {
    const outletId = dbState.activeOutletId || 'OUTLET-001';
    void supabase.from('daily_checklists').upsert(
      {
        id: `${outletId}_${updated.dateKey}`,
        outlet_id: outletId,
        work_date: updated.dateKey,
        completed_ids: updated.completedIds,
      },
      { onConflict: 'id' },
    );
  }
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
  persistDailyChecklist(updated);
  return updated;
}

export function resetDailyChecklist(dateKey = getTodayWibKey()) {
  const reset = {
    dateKey,
    completedIds: [],
    updatedAt: getCurrentIsoNowWib(),
  };
  persistDailyChecklist(reset);
  return reset;
}

export function getSupportTickets() {
  const list = Array.isArray(dbState.supportTickets) ? dbState.supportTickets : [];
  return sortTicketsByUpdated(list);
}

export async function fetchSupportTickets() {
  const client = requireSupabaseClient();
  const outletId = dbState.activeOutletId || 'OUTLET-001';
  const todayKey = getTodayWibKey();

  const [ticketsRes, prefsRes, checklistRes] = await Promise.all([
    client.from('support_tickets').select('*').order('updated_at', { ascending: false }).limit(200),
    dbState.activeUserId
      ? client.from('help_preferences').select('*').eq('user_id', dbState.activeUserId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    client
      .from('daily_checklists')
      .select('*')
      .eq('outlet_id', outletId)
      .eq('work_date', todayKey)
      .maybeSingle(),
  ]);

  const err = ticketsRes.error || prefsRes.error || checklistRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat tiket dukungan & pusat bantuan dari database.',
        'Failed to load support tickets and help center data from database.',
      ),
    );
  }

  dbState.supportTickets = (ticketsRes.data || []).map(mapSupportTicketFromDb);
  if (prefsRes.data) {
    dbState.helpPreferences = {
      bookmarkedIds: Array.isArray(prefsRes.data.bookmarked_guide_ids)
        ? prefsRes.data.bookmarked_guide_ids
        : [],
      feedbackVotes: prefsRes.data.feedback_votes || {},
    };
  }
  if (checklistRes.data) {
    dbState.dailyChecklist = {
      date: checklistRes.data.work_date,
      completedIds: Array.isArray(checklistRes.data.completed_ids)
        ? checklistRes.data.completed_ids
        : [],
    };
  }

  emitDataSync('helpCenter');
  return getSupportTickets();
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
  const randomTail = Math.floor(10 + Math.random() * 89);
  const nextSeq = String(Math.max(maxSeq + 1, existingTickets.length + 1)).padStart(3, '0');
  return existingTickets.length === 0
    ? `TKT-${compactDate}-${nextSeq}${randomTail}`
    : `TKT-${compactDate}-${nextSeq}`;
}

export async function createSupportTicket(payload = {}, actorName, lang = 'ID') {
  const client = requireSupabaseClient(lang);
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

  const draft = {
    id: ticketId,
    outletId: settings.profile.id || dbState.activeOutletId || 'OUTLET-001',
    outletName: settings.profile.displayName || 'Gerai Produksi Khas Cepu',
    userId: dbState.activeUserId || null,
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

  // For unauthenticated anon users submitting Contact Admin, avoid .select() because anon only has INSERT RLS.
  const isAnonContact = !dbState.activeUserId && draft.source === 'contact_admin';
  let created = { ...draft, createdAt: nowIso, updatedAt: nowIso };

  if (isAnonContact) {
    const { error } = await client
      .from('support_tickets')
      .insert(mapSupportTicketToDb(draft));
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal mengirim pesan ke Admin via Supabase.',
          'Failed to send message to Admin via Supabase.',
          lang,
        ),
      );
    }
  } else {
    const { data, error } = await client
      .from('support_tickets')
      .insert(mapSupportTicketToDb(draft))
      .select('*')
      .single();

    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal membuat tiket bantuan di database.',
          'Failed to create support ticket in database.',
          lang,
        ),
      );
    }
    created = mapSupportTicketFromDb(data);
  }

  const nextTickets = sortTicketsByUpdated([created, ...currentTickets]);
  dbState.supportTickets = nextTickets;
  emitDataSync('helpCenter');

  if (!isAnonContact) {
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
  }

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
  const client = requireSupabaseClient(lang);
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
  const nextMessages = [...(target.messages || []), replyEntry];

  const { data, error } = await client
    .from('support_tickets')
    .update({ status: nextStatus, messages: nextMessages })
    .eq('id', ticketId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengirim balasan tiket ke database.',
        'Failed to save ticket reply to database.',
        lang,
      ),
    );
  }

  const updatedTicket = mapSupportTicketFromDb(data);
  const nextTickets = sortTicketsByUpdated(
    currentTickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
  );
  dbState.supportTickets = nextTickets;
  emitDataSync('helpCenter');

  return {
    ticket: updatedTicket,
    tickets: nextTickets,
    endpoint: HELP_CENTER_API_ENDPOINTS.TICKET_REPLIES,
  };
}

export async function updateTicketStatus(ticketId, nextStatus, actorName, lang = 'ID') {
  const client = requireSupabaseClient(lang);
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

  const nextMessages = [
    ...(target.messages || []),
    {
      id: `MSG-SYS-${Date.now()}`,
      senderRole: 'system',
      senderName: 'Sistem Bantuan',
      text: statusNote,
      at: nowIso,
    },
  ];

  const { data, error } = await client
    .from('support_tickets')
    .update({ status: nextStatus, messages: nextMessages })
    .eq('id', ticketId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui status tiket bantuan di database.',
        'Failed to update support ticket status in database.',
        lang,
      ),
    );
  }

  const updatedTicket = mapSupportTicketFromDb(data);
  const nextTickets = sortTicketsByUpdated(
    currentTickets.map((t) => (t.id === ticketId ? updatedTicket : t)),
  );
  dbState.supportTickets = nextTickets;
  emitDataSync('helpCenter');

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

  options.push(
    {
      value: 'Transfer Bank BCA Bisnis',
      label: `${isId ? 'Kanal Pembayaran' : 'Payment Channel'}: Transfer Bank BCA Bisnis`,
    },
    {
      value: 'Transfer Bank Mandiri Bisnis',
      label: `${isId ? 'Kanal Pembayaran' : 'Payment Channel'}: Transfer Bank Mandiri Bisnis`,
    },
  );

  return options;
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
  const taxConfig = getTaxConfig();
  const staff = getStaffMembers();
  const inventoryItems = getInventoryItems();
  const reviewIntegrations = getReviewIntegrations();

  const hasCompleteIdentity =
    String(settings.profile.name || '').trim().length >= 3 &&
    String(settings.profile.phone || '').trim().length >= 9 &&
    String(settings.profile.address || '').trim().length >= 10;
  const outletStatus =
    !hasCompleteIdentity || settings.profile.operationalStatus === 'temp_closed'
      ? 'warn'
      : 'ok';

  const drawers = Array.isArray(settings.pos.drawers) ? settings.pos.drawers : [];
  const pendingTrxCount = transactions.filter((t) => t.status === 'pending').length;
  const openingCash = Number(
    shiftConfig?.openingCashBalance ?? settings.pos.defaultOpeningCash ?? 0,
  );
  const posStatus =
    drawers.length === 0 ? 'error' : pendingTrxCount > 0 ? 'warn' : 'ok';

  const shuSum =
    Math.round(Number(settings.bookkeeping.shuReservePct || 0)) +
    Math.round(Number(settings.bookkeeping.shuDistributionPct || 0));
  const hasNpwpd = String(taxConfig?.npwpd || '').trim().length > 0;
  const taxStatus = shuSum !== 100 ? 'error' : !hasNpwpd ? 'warn' : 'ok';

  const activeStaff = staff.filter((m) => m.status === 'active');
  const emailConfiguredCount = activeStaff.filter(
    (m) => String(m.email || '').trim().length > 0,
  ).length;
  const missingEmailCount = activeStaff.length - emailConfiguredCount;
  const staffStatus =
    activeStaff.length === 0 || missingEmailCount > 0 ? 'warn' : 'ok';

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
      detail: `${settings.profile.displayName} (${settings.profile.code}): ${schedule.statusBadge} (${schedule.detailText}).`,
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
        ? 'Stok Gudang, Webhook & Database Supabase'
        : 'Inventory Stock, Webhooks & Supabase DB',
      detail: isId
        ? `${inventoryItems.length} bahan terpantau (${emptyStockCount} habis, ${lowStockCount} menipis), ${webhookErrorCount} webhook error, status sinkronisasi ${dbState.hydrated ? 'Terhubung' : 'Siaga'}.`
        : `${inventoryItems.length} materials tracked (${emptyStockCount} empty, ${lowStockCount} low), ${webhookErrorCount} webhook errors, DB sync ${dbState.hydrated ? 'Connected' : 'Standby'}.`,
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
    environment: {
      outletCode: settings.profile.code || 'CPU-01',
      outletName: settings.profile.displayName || 'Gerai Produksi Khas Cepu',
      lang: settings.system.lang || lang,
      darkMode: Boolean(settings.system.darkMode),
      moduleCount: 36,
      storageKb: 0,
      storageMode: isId ? 'PostgreSQL via Supabase' : 'PostgreSQL via Supabase',
    },
  };
}
