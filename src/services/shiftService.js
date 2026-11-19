import {
  INITIAL_SHIFT_ASSIGNMENTS,
  SHIFT_TEMPLATES,
} from '../constants/staffData';
import {
  getCashRegisterSummary,
  getLatestOpnameRecord,
  getShiftConfig,
  submitCashOpname,
  updateOpeningCashBalance,
} from './cashRegisterService';
import { addSharedNotification, getRecentTransactions } from './transactionService';
import { formatRupiah } from '../utils/currency';
import {
  addDaysToDateKey,
  formatWibTime,
  getCurrentIsoNowWib,
  getTodayWibKey,
  isTimeRangeOverlapping,
  parseTimeToMinutes,
} from '../utils/dateFormatter';

export const SHIFT_API_ENDPOINTS = {
  LIST: '/api/v1/shifts',
  CREATE: '/api/v1/shifts',
  UPDATE: '/api/v1/shifts/:id',
  ASSIGN: '/api/v1/shifts/assign',
  ACTIVE: '/api/v1/shifts/active',
  CASHIER_OPEN: '/api/v1/cashier-shifts/open',
  CASHIER_ACTIVE: '/api/v1/cashier-shifts/active',
  CASHIER_SUMMARY: '/api/v1/cashier-shifts/:id/summary',
  CASHIER_RECONCILE: '/api/v1/cashier-shifts/:id/reconcile',
  CASHIER_CLOSE: '/api/v1/cashier-shifts/:id/close',
};

const SHIFT_TEMPLATES_STORAGE_KEY = 'pumpkinut_shift_templates_v1';
const SHIFT_ASSIGNMENTS_STORAGE_KEY = 'pumpkinut_shift_assignments_v1';
const SHIFT_AUDIT_STORAGE_KEY = 'pumpkinut_shift_audit_v1';
const CASHIER_SHIFT_META_KEY = 'pumpkinut_cashier_shift_meta_v1';
const CASHIER_SHIFT_HISTORY_KEY = 'pumpkinut_cashier_shift_history_v1';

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
    // Ignore storage quota errors.
  }
}

export function getShiftTemplates() {
  const stored = readJsonStorage(SHIFT_TEMPLATES_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(SHIFT_TEMPLATES_STORAGE_KEY, SHIFT_TEMPLATES);
    return SHIFT_TEMPLATES;
  }
  return stored;
}

export function getShiftAssignments() {
  const stored = readJsonStorage(SHIFT_ASSIGNMENTS_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(SHIFT_ASSIGNMENTS_STORAGE_KEY, INITIAL_SHIFT_ASSIGNMENTS);
    return INITIAL_SHIFT_ASSIGNMENTS;
  }
  return stored;
}

export function getShiftAuditLogs() {
  const stored = readJsonStorage(SHIFT_AUDIT_STORAGE_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  const seed = [
    {
      id: 'AUD-SHF-001',
      actor: 'Arif Yuridul Firdaus',
      action: 'published',
      noteId: 'Jadwal shift harian gerai Khas Cepu (19 Nov 2026) dipublikasikan.',
      noteEn: 'Daily Khas Cepu outlet shift schedule (19 Nov 2026) published.',
      at: '2026-11-19T06:30:00+07:00',
    },
  ];
  writeJsonStorage(SHIFT_AUDIT_STORAGE_KEY, seed);
  return seed;
}

function appendShiftAudit({ actor, action, noteId, noteEn }) {
  const existing = getShiftAuditLogs();
  const entry = {
    id: `AUD-SHF-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    actor: actor || 'Arif Yuridul Firdaus',
    action,
    noteId,
    noteEn,
    at: getCurrentIsoNowWib(),
  };
  const next = [entry, ...existing].slice(0, 80);
  writeJsonStorage(SHIFT_AUDIT_STORAGE_KEY, next);
  return next;
}

export async function saveShiftTemplate(payload, editingId = null, actorName = 'Arif Yuridul Firdaus') {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const cleanName = String(payload.nameId ?? '').trim();
  if (!cleanName || cleanName.length < 3) {
    throw new Error('Nama shift wajib diisi minimal 3 karakter.');
  }
  const startMin = parseTimeToMinutes(payload.startTime);
  const endMin = parseTimeToMinutes(payload.endTime);
  if (startMin === null || endMin === null || startMin === endMin) {
    throw new Error('Jam mulai dan jam selesai shift harus valid dan berbeda.');
  }
  const minStaff = Math.max(1, Number.parseInt(payload.minStaff, 10) || 1);
  const breakMinutes = Math.max(0, Math.min(180, Number.parseInt(payload.breakMinutes, 10) || 0));

  const current = getShiftTemplates();
  let next;
  let saved;

  if (editingId) {
    const target = current.find((s) => s.id === editingId);
    if (!target) throw new Error('Template shift tidak ditemukan.');
    saved = {
      ...target,
      outletId: payload.outletId || target.outletId,
      nameId: cleanName,
      nameEn: String(payload.nameEn || cleanName).trim(),
      shiftType: payload.shiftType || target.shiftType,
      startTime: payload.startTime,
      endTime: payload.endTime,
      breakMinutes,
      requiredRoles: Array.isArray(payload.requiredRoles) && payload.requiredRoles.length > 0
        ? payload.requiredRoles
        : target.requiredRoles,
      minStaff,
      status: payload.status || target.status,
    };
    next = current.map((item) => (item.id === editingId ? saved : item));
    appendShiftAudit({
      actor: actorName,
      action: 'updated_template',
      noteId: `Shift "${saved.nameId}" (${saved.startTime}-${saved.endTime}) diperbarui.`,
      noteEn: `Shift "${saved.nameEn}" (${saved.startTime}-${saved.endTime}) updated.`,
    });
  } else {
    saved = {
      id: `SHIFT-${Date.now().toString().slice(-5)}`,
      outletId: payload.outletId || 'OUTLET-001',
      nameId: cleanName,
      nameEn: String(payload.nameEn || cleanName).trim(),
      shiftType: payload.shiftType || 'day',
      startTime: payload.startTime,
      endTime: payload.endTime,
      breakMinutes,
      requiredRoles:
        Array.isArray(payload.requiredRoles) && payload.requiredRoles.length > 0
          ? payload.requiredRoles
          : ['cashier'],
      minStaff,
      status: payload.status || 'active',
      hasHistory: false,
    };
    next = [...current, saved];
    appendShiftAudit({
      actor: actorName,
      action: 'created_template',
      noteId: `Shift baru "${saved.nameId}" (${saved.startTime}-${saved.endTime}) ditambahkan.`,
      noteEn: `New shift "${saved.nameEn}" (${saved.startTime}-${saved.endTime}) created.`,
    });
  }

  writeJsonStorage(SHIFT_TEMPLATES_STORAGE_KEY, next);
  return {
    template: saved,
    templates: next,
    endpoint: editingId ? SHIFT_API_ENDPOINTS.UPDATE : SHIFT_API_ENDPOINTS.CREATE,
  };
}

export async function deleteUnusedShiftTemplate(templateId, actorName = 'Arif Yuridul Firdaus') {
  await new Promise((resolve) => setTimeout(resolve, 140));
  const current = getShiftTemplates();
  const target = current.find((t) => t.id === templateId);
  if (!target) throw new Error('Shift tidak ditemukan.');

  const assignments = getShiftAssignments();
  const hasAssignments = assignments.some((a) => a.templateId === templateId);
  if (target.hasHistory || hasAssignments) {
    throw new Error(
      'Shift yang sudah memiliki histori atau penugasan aktif tidak boleh dihapus permanen. Nonaktifkan statusnya sebagai gantinya.',
    );
  }

  const next = current.filter((t) => t.id !== templateId);
  writeJsonStorage(SHIFT_TEMPLATES_STORAGE_KEY, next);
  appendShiftAudit({
    actor: actorName,
    action: 'deleted_template',
    noteId: `Template shift belum terpakai "${target.nameId}" dihapus.`,
    noteEn: `Unused shift template "${target.nameEn}" deleted.`,
  });
  return { templates: next };
}

export function detectShiftOverlap({
  assignments,
  staffId,
  workDate,
  startTime,
  endTime,
  ignoreAssignmentId = null,
}) {
  return assignments.find((item) => {
    if (item.id === ignoreAssignmentId) return false;
    if (item.staffId !== staffId || item.workDate !== workDate) return false;
    if (item.status === 'off' || item.status === 'cancelled') return false;
    return isTimeRangeOverlapping(startTime, endTime, item.startTime, item.endTime);
  });
}

export async function assignOrMoveStaffShift(
  {
    assignmentId = null,
    staffId,
    staffName,
    outletId = 'OUTLET-001',
    templateId,
    workDate,
    status = 'scheduled',
    customStartTime = null,
    customEndTime = null,
  },
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  if (!staffId) throw new Error('Pilih anggota staf terlebih dahulu.');
  if (!workDate) throw new Error('Tanggal kerja shift wajib ditentukan.');

  const templates = getShiftTemplates();
  const template = templates.find((t) => t.id === templateId);
  const startTime =
    status === 'off' ? '00:00' : customStartTime || template?.startTime || '08:00';
  const endTime =
    status === 'off' ? '00:00' : customEndTime || template?.endTime || '16:00';

  if (status !== 'off') {
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (startMin === null || endMin === null || startMin === endMin) {
      throw new Error('Jam mulai dan selesai shift tidak valid.');
    }
  }

  const assignments = getShiftAssignments();
  if (status !== 'off') {
    const conflict = detectShiftOverlap({
      assignments,
      staffId,
      workDate,
      startTime,
      endTime,
      ignoreAssignmentId: assignmentId,
    });
    if (conflict) {
      throw new Error(
        `Bentrok jadwal: ${staffName || staffId} sudah terjadwal pada ${conflict.shiftNameId} (${conflict.startTime}-${conflict.endTime}) di tanggal ${workDate}.`,
      );
    }
  }

  const shiftNameId =
    status === 'off'
      ? 'Libur / Off'
      : template?.nameId || `Shift (${startTime}-${endTime})`;
  const shiftNameEn =
    status === 'off'
      ? 'Off Duty'
      : template?.nameEn || `Shift (${startTime}-${endTime})`;

  let nextAssignments;
  let saved;

  if (assignmentId) {
    saved = {
      id: assignmentId,
      outletId,
      staffId,
      templateId: status === 'off' ? 'OFF' : templateId,
      shiftType: status === 'off' ? 'off' : template?.shiftType || 'day',
      shiftNameId,
      shiftNameEn,
      startTime,
      endTime,
      breakMinutes: status === 'off' ? 0 : template?.breakMinutes || 45,
      workDate,
      status,
    };
    nextAssignments = assignments.map((item) =>
      item.id === assignmentId ? saved : item,
    );
    appendShiftAudit({
      actor: actorName,
      action: 'moved_shift',
      noteId: `Jadwal ${staffName || staffId} tanggal ${workDate} diubah ke ${shiftNameId}.`,
      noteEn: `Schedule for ${staffName || staffId} on ${workDate} moved to ${shiftNameEn}.`,
    });
  } else {
    saved = {
      id: `SHF-${workDate.replace(/-/g, '')}-${Date.now().toString().slice(-4)}`,
      outletId,
      staffId,
      templateId: status === 'off' ? 'OFF' : templateId,
      shiftType: status === 'off' ? 'off' : template?.shiftType || 'day',
      shiftNameId,
      shiftNameEn,
      startTime,
      endTime,
      breakMinutes: status === 'off' ? 0 : template?.breakMinutes || 45,
      workDate,
      status,
    };
    nextAssignments = [saved, ...assignments];
    appendShiftAudit({
      actor: actorName,
      action: 'assigned_shift',
      noteId: `${staffName || staffId} ditugaskan ke ${shiftNameId} pada ${workDate}.`,
      noteEn: `${staffName || staffId} assigned to ${shiftNameEn} on ${workDate}.`,
    });
  }

  writeJsonStorage(SHIFT_ASSIGNMENTS_STORAGE_KEY, nextAssignments);
  return {
    assignment: saved,
    assignments: nextAssignments,
    endpoint: SHIFT_API_ENDPOINTS.ASSIGN,
  };
}

export async function duplicateDaySchedule(
  sourceDateKey,
  targetDateKey = addDaysToDateKey(sourceDateKey, 1),
  outletId = 'OUTLET-001',
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  if (!sourceDateKey || !targetDateKey || sourceDateKey === targetDateKey) {
    throw new Error('Pilih tanggal tujuan yang berbeda untuk duplikasi jadwal.');
  }

  const assignments = getShiftAssignments();
  const sourceItems = assignments.filter(
    (item) =>
      item.workDate === sourceDateKey &&
      item.status !== 'cancelled' &&
      (outletId === 'all' || item.outletId === outletId),
  );
  if (sourceItems.length === 0) {
    throw new Error(`Belum ada jadwal shift pada tanggal ${sourceDateKey} untuk diduplikasi.`);
  }

  let copiedCount = 0;
  let skippedConflicts = 0;
  const working = [...assignments];

  for (const src of sourceItems) {
    const conflict = detectShiftOverlap({
      assignments: working,
      staffId: src.staffId,
      workDate: targetDateKey,
      startTime: src.startTime,
      endTime: src.endTime,
    });
    if (conflict) {
      skippedConflicts += 1;
      continue;
    }
    working.push({
      ...src,
      id: `SHF-${targetDateKey.replace(/-/g, '')}-${src.staffId}-${Date.now().toString().slice(-3)}`,
      workDate: targetDateKey,
      status: src.status === 'off' ? 'off' : 'scheduled',
    });
    copiedCount += 1;
  }

  writeJsonStorage(SHIFT_ASSIGNMENTS_STORAGE_KEY, working);
  appendShiftAudit({
    actor: actorName,
    action: 'duplicated_schedule',
    noteId: `${copiedCount} jadwal shift disalin dari ${sourceDateKey} ke ${targetDateKey} (${skippedConflicts} dilewati karena bentrok).`,
    noteEn: `Copied ${copiedCount} shifts from ${sourceDateKey} to ${targetDateKey} (${skippedConflicts} skipped due to overlap).`,
  });

  return {
    copiedCount,
    skippedConflicts,
    assignments: working,
  };
}

export function getActiveCashierShiftState(transactions = getRecentTransactions()) {
  const shiftConfig = getShiftConfig();
  const latestOpname = getLatestOpnameRecord();
  const summary = getCashRegisterSummary(transactions, shiftConfig, latestOpname);

  const storedMeta = readJsonStorage(CASHIER_SHIFT_META_KEY, null);
  const meta =
    storedMeta && typeof storedMeta === 'object'
      ? {
          ...storedMeta,
          outletId: 'OUTLET-001',
          outletName: 'Gerai Produksi Khas Cepu',
        }
      : {
          outletId: 'OUTLET-001',
          outletName: 'Gerai Produksi Khas Cepu',
          cashierId: 'STF-014',
          cashierName: 'Siti Aminah',
          drawerCode: 'Laci #01',
          shiftScheduleLabel: 'Pagi (08:00 - 16:00)',
          openedAt: '2026-11-19T08:00:00+07:00',
          openingNote: 'Serah terima saldo awal laci kasir pagi.',
        };

  return {
    ...summary,
    ...meta,
    cashierId: summary.isShiftOpened ? meta.cashierId : null,
    cashierName: summary.isShiftOpened ? meta.cashierName : null,
    history: readJsonStorage(CASHIER_SHIFT_HISTORY_KEY, []),
  };
}

export async function openCashierShiftSession(
  {
    cashierId,
    cashierName,
    outletId = 'OUTLET-001',
    outletName = 'Gerai Produksi Khas Cepu',
    drawerCode = 'Laci #01',
    openingCashBalance = 500000,
    shiftScheduleLabel = 'Pagi (08:00 - 16:00)',
    openingNote = '',
  },
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 220));
  if (!cashierId || !cashierName) {
    throw new Error('Pilih kasir yang bertugas untuk membuka shift.');
  }
  const cleanBalance = Math.max(0, Math.round(Number(openingCashBalance) || 0));
  const nowIso = getCurrentIsoNowWib();

  updateOpeningCashBalance(cleanBalance);
  const nextMeta = {
    outletId,
    outletName,
    cashierId,
    cashierName,
    drawerCode,
    shiftScheduleLabel,
    openedAt: nowIso,
    openingNote: String(openingNote ?? '').trim(),
  };
  writeJsonStorage(CASHIER_SHIFT_META_KEY, nextMeta);

  appendShiftAudit({
    actor: actorName,
    action: 'cashier_shift_opened',
    noteId: `Shift kasir dibuka untuk ${cashierName} di ${drawerCode} (Saldo awal ${formatRupiah(cleanBalance, true)}).`,
    noteEn: `Cashier shift opened for ${cashierName} at ${drawerCode} (Opening ${formatRupiah(cleanBalance, true)}).`,
  });

  addSharedNotification({
    id: `notif-shift-open-${Date.now()}`,
    titleId: `Shift Kasir Dibuka: ${drawerCode}`,
    titleEn: `Cashier Shift Opened: ${drawerCode}`,
    descId: `${cashierName} memulai shift dengan saldo awal ${formatRupiah(cleanBalance, true)}.`,
    descEn: `${cashierName} started shift with opening cash ${formatRupiah(cleanBalance, true)}.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    shift: getActiveCashierShiftState(),
    endpoint: SHIFT_API_ENDPOINTS.CASHIER_OPEN,
  };
}

export async function reconcileAndCloseCashierShift(
  {
    mode = 'close', // 'reconcile' | 'handover' | 'close'
    countedAmount,
    systemBalance,
    notes = '',
    nextCashierId = null,
    nextCashierName = null,
    nextOpeningBalance = null,
    nextShiftLabel = 'Sore (15:30 - 22:00)',
  },
  actorName = 'Arif Yuridul Firdaus',
) {
  const opnameRes = await submitCashOpname({
    countedAmount,
    systemBalance,
    notes,
  });

  const currentMeta = readJsonStorage(CASHIER_SHIFT_META_KEY, {});
  const nowIso = getCurrentIsoNowWib();
  const history = readJsonStorage(CASHIER_SHIFT_HISTORY_KEY, []);

  if (mode === 'close' || mode === 'handover') {
    const closingLog = {
      id: `CSH-CLS-${Date.now()}`,
      outletId: currentMeta.outletId || 'OUTLET-001',
      drawerCode: currentMeta.drawerCode || 'Laci #01',
      cashierName: currentMeta.cashierName || 'Siti Aminah',
      systemBalance: opnameRes.opname.systemBalance,
      countedAmount: opnameRes.opname.countedAmount,
      difference: opnameRes.opname.difference,
      status: opnameRes.opname.status,
      notes: opnameRes.opname.notes,
      closedAt: nowIso,
      closedBy: actorName,
      handoverTo: mode === 'handover' ? nextCashierName : null,
    };
    writeJsonStorage(CASHIER_SHIFT_HISTORY_KEY, [closingLog, ...history].slice(0, 30));
  }

  if (mode === 'close') {
    updateOpeningCashBalance(null);
    appendShiftAudit({
      actor: actorName,
      action: 'cashier_shift_closed',
      noteId: `Shift kasir ${currentMeta.drawerCode || 'Laci #01'} ditutup oleh ${actorName}. Selisih rekonsiliasi: ${formatRupiah(opnameRes.opname.difference, true)}.`,
      noteEn: `Cashier shift ${currentMeta.drawerCode || 'Laci #01'} closed by ${actorName}. Variance: ${formatRupiah(opnameRes.opname.difference, true)}.`,
    });
  } else if (mode === 'handover' && nextCashierId && nextCashierName) {
    const handoverOpening =
      nextOpeningBalance !== null && nextOpeningBalance !== undefined
        ? Math.max(0, Math.round(Number(nextOpeningBalance) || 0))
        : opnameRes.opname.countedAmount;
    updateOpeningCashBalance(handoverOpening);
    writeJsonStorage(CASHIER_SHIFT_META_KEY, {
      ...currentMeta,
      cashierId: nextCashierId,
      cashierName: nextCashierName,
      shiftScheduleLabel: nextShiftLabel,
      openedAt: nowIso,
      openingNote: `Serah terima dari ${currentMeta.cashierName || 'Kasir Sebelumnya'}. ${notes}`.trim(),
    });
    appendShiftAudit({
      actor: actorName,
      action: 'cashier_shift_handover',
      noteId: `Oper shift ${currentMeta.drawerCode || 'Laci #01'} ke ${nextCashierName} (Saldo awal ${formatRupiah(handoverOpening, true)}).`,
      noteEn: `Handed over ${currentMeta.drawerCode || 'Laci #01'} to ${nextCashierName} (Opening ${formatRupiah(handoverOpening, true)}).`,
    });
  } else {
    appendShiftAudit({
      actor: actorName,
      action: 'cashier_shift_reconciled',
      noteId: `Rekonsiliasi kas fisik disimpan (${opnameRes.opname.status}). Saldo sistem tetap dipertahankan.`,
      noteEn: `Physical cash reconciliation saved (${opnameRes.opname.status}). System balance preserved.`,
    });
  }

  return {
    opname: opnameRes.opname,
    shift: getActiveCashierShiftState(),
    endpoint:
      mode === 'close'
        ? SHIFT_API_ENDPOINTS.CASHIER_CLOSE
        : SHIFT_API_ENDPOINTS.CASHIER_RECONCILE,
  };
}

export function getTodayShiftCoverageWarnings(
  templates = getShiftTemplates(),
  assignments = getShiftAssignments(),
  dateKey = getTodayWibKey(),
  outletId = 'OUTLET-001',
) {
  const warnings = [];
  for (const tpl of templates) {
    if (tpl.status !== 'active') continue;
    if (outletId !== 'all' && tpl.outletId !== outletId) continue;
    const assignedCount = assignments.filter(
      (a) =>
        a.workDate === dateKey &&
        a.templateId === tpl.id &&
        a.status !== 'off' &&
        a.status !== 'cancelled',
    ).length;
    if (assignedCount < tpl.minStaff) {
      warnings.push({
        templateId: tpl.id,
        nameId: tpl.nameId,
        nameEn: tpl.nameEn,
        assignedCount,
        minStaff: tpl.minStaff,
      });
    }
  }
  return warnings;
}
