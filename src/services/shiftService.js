import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapShiftAssignmentFromDb,
  mapShiftAssignmentToDb,
  mapShiftTemplateFromDb,
  mapShiftTemplateToDb,
} from '../lib/supabaseMappers';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import {
  getCashRegisterSummary,
  getLatestOpnameRecord,
  getShiftConfig,
  submitCashOpname,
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

export function getShiftTemplates() {
  return Array.isArray(dbState.shiftTemplates) ? dbState.shiftTemplates : [];
}

export function getShiftAssignments() {
  return Array.isArray(dbState.shiftAssignments) ? dbState.shiftAssignments : [];
}

export function getShiftAuditLogs() {
  return getAuditLogsByModule('shift', 80).map((entry) => ({
    id: entry.id,
    actor: entry.actor,
    action: entry.action || 'updated',
    noteId: entry.summaryId,
    noteEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));
}

export async function fetchShiftData() {
  const client = requireSupabaseClient();
  const [tplRes, assignRes] = await Promise.all([
    client.from('shift_templates').select('*').order('start_time', { ascending: true }),
    client.from('shift_assignments').select('*').order('work_date', { ascending: false }).limit(300),
  ]);

  const err = tplRes.error || assignRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat data shift & penjadwalan dari database.',
        'Failed to load shifts and schedules from database.',
      ),
    );
  }

  dbState.shiftTemplates = (tplRes.data || []).map(mapShiftTemplateFromDb);
  dbState.shiftAssignments = (assignRes.data || []).map(mapShiftAssignmentFromDb);
  emitDataSync('shifts');
  return { templates: getShiftTemplates(), assignments: getShiftAssignments() };
}

export async function saveShiftTemplate(
  payload,
  editingId = null,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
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
  const existing = editingId ? current.find((s) => s.id === editingId) : null;
  if (editingId && !existing) {
    throw new Error('Template shift tidak ditemukan.');
  }

  const draft = existing
    ? {
        ...existing,
        outletId: payload.outletId || existing.outletId,
        nameId: cleanName,
        nameEn: String(payload.nameEn || cleanName).trim(),
        shiftType: payload.shiftType || existing.shiftType,
        startTime: payload.startTime,
        endTime: payload.endTime,
        breakMinutes,
        requiredRoles:
          Array.isArray(payload.requiredRoles) && payload.requiredRoles.length > 0
            ? payload.requiredRoles
            : existing.requiredRoles,
        minStaff,
        status: payload.status || existing.status,
      }
    : {
        id: `SHIFT-${Date.now().toString().slice(-5)}`,
        outletId: payload.outletId || dbState.activeOutletId || 'OUTLET-001',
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

  const { data, error } = await client
    .from('shift_templates')
    .upsert(mapShiftTemplateToDb(draft), { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan template shift ke database.',
        'Failed to save shift template to database.',
      ),
    );
  }

  const saved = mapShiftTemplateFromDb(data);
  const next = existing
    ? current.map((item) => (item.id === editingId ? saved : item))
    : [...current, saved];
  dbState.shiftTemplates = next;
  emitDataSync('shifts');

  await appendAuditLog({
    module: 'shift',
    entityId: saved.id,
    action: existing ? 'updated_template' : 'created_template',
    actor: actorName,
    target: saved.nameId,
    summaryId: existing
      ? `Shift "${saved.nameId}" (${saved.startTime}-${saved.endTime}) diperbarui.`
      : `Shift baru "${saved.nameId}" (${saved.startTime}-${saved.endTime}) ditambahkan.`,
    summaryEn: existing
      ? `Shift "${saved.nameEn}" (${saved.startTime}-${saved.endTime}) updated.`
      : `New shift "${saved.nameEn}" (${saved.startTime}-${saved.endTime}) created.`,
  }).catch(() => {});

  return {
    template: saved,
    templates: next,
    endpoint: editingId ? SHIFT_API_ENDPOINTS.UPDATE : SHIFT_API_ENDPOINTS.CREATE,
  };
}

export async function deleteUnusedShiftTemplate(
  templateId,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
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

  const { error } = await client
    .from('shift_templates')
    .delete()
    .eq('id', templateId);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menghapus template shift dari database.',
        'Failed to delete shift template from database.',
      ),
    );
  }

  const next = current.filter((t) => t.id !== templateId);
  dbState.shiftTemplates = next;
  emitDataSync('shifts');

  await appendAuditLog({
    module: 'shift',
    entityId: templateId,
    action: 'deleted_template',
    actor: actorName,
    target: target.nameId,
    summaryId: `Template shift belum terpakai "${target.nameId}" dihapus.`,
    summaryEn: `Unused shift template "${target.nameEn}" deleted.`,
  }).catch(() => {});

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
    outletId = dbState.activeOutletId || 'OUTLET-001',
    templateId,
    workDate,
    status = 'scheduled',
    customStartTime = null,
    customEndTime = null,
  },
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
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

  const draft = {
    id: assignmentId || `SHF-${workDate.replace(/-/g, '')}-${Date.now().toString().slice(-4)}`,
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

  const { data, error } = await client
    .from('shift_assignments')
    .upsert(mapShiftAssignmentToDb(draft), { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan penugasan shift ke database.',
        'Failed to save shift assignment to database.',
      ),
    );
  }

  const saved = mapShiftAssignmentFromDb(data);
  const nextAssignments = assignmentId
    ? assignments.map((item) => (item.id === assignmentId ? saved : item))
    : [saved, ...assignments];
  dbState.shiftAssignments = nextAssignments;
  emitDataSync('shifts');

  await appendAuditLog({
    module: 'shift',
    entityId: saved.id,
    action: assignmentId ? 'moved_shift' : 'assigned_shift',
    actor: actorName,
    target: staffName || staffId,
    summaryId: assignmentId
      ? `Jadwal ${staffName || staffId} tanggal ${workDate} diubah ke ${shiftNameId}.`
      : `${staffName || staffId} ditugaskan ke ${shiftNameId} pada ${workDate}.`,
    summaryEn: assignmentId
      ? `Schedule for ${staffName || staffId} on ${workDate} moved to ${shiftNameEn}.`
      : `${staffName || staffId} assigned to ${shiftNameEn} on ${workDate}.`,
  }).catch(() => {});

  return {
    assignment: saved,
    assignments: nextAssignments,
    endpoint: SHIFT_API_ENDPOINTS.ASSIGN,
  };
}

export async function duplicateDaySchedule(
  sourceDateKey,
  targetDateKey = addDaysToDateKey(sourceDateKey, 1),
  outletId = dbState.activeOutletId || 'OUTLET-001',
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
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

  let skippedConflicts = 0;
  const toInsert = [];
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
    const dup = {
      ...src,
      id: `SHF-${targetDateKey.replace(/-/g, '')}-${src.staffId}-${Date.now().toString().slice(-3)}`,
      workDate: targetDateKey,
      status: src.status === 'off' ? 'off' : 'scheduled',
    };
    working.push(dup);
    toInsert.push(dup);
  }

  if (toInsert.length > 0) {
    const { data, error } = await client
      .from('shift_assignments')
      .insert(toInsert.map(mapShiftAssignmentToDb))
      .select('*');

    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menyalin jadwal shift ke database.',
          'Failed to duplicate shift schedule to database.',
        ),
      );
    }

    const inserted = (data || []).map(mapShiftAssignmentFromDb);
    dbState.shiftAssignments = [...inserted, ...assignments];
    emitDataSync('shifts');
  }

  await appendAuditLog({
    module: 'shift',
    action: 'duplicated_schedule',
    actor: actorName,
    target: targetDateKey,
    summaryId: `${toInsert.length} jadwal shift disalin dari ${sourceDateKey} ke ${targetDateKey} (${skippedConflicts} dilewati karena bentrok).`,
    summaryEn: `Copied ${toInsert.length} shifts from ${sourceDateKey} to ${targetDateKey} (${skippedConflicts} skipped due to overlap).`,
  }).catch(() => {});

  return {
    copiedCount: toInsert.length,
    skippedConflicts,
    assignments: getShiftAssignments(),
  };
}

export function getActiveCashierShiftState(transactions = getRecentTransactions()) {
  const shiftConfig = getShiftConfig();
  const latestOpname = getLatestOpnameRecord();
  const summary = getCashRegisterSummary(transactions, shiftConfig, latestOpname);

  const primaryOutlet = (dbState.outlets || [])[0];
  const outletId = shiftConfig.outletId || dbState.activeOutletId || 'OUTLET-001';
  const outletName = primaryOutlet?.name || 'Gerai Produksi Khas Cepu';

  return {
    ...summary,
    outletId,
    outletName,
    cashierId: summary.isShiftOpened ? shiftConfig.cashierId || 'STF-014' : null,
    cashierName: summary.isShiftOpened ? shiftConfig.cashierName || 'Siti Aminah' : null,
    drawerCode: shiftConfig.drawerCode || 'Laci #01',
    shiftScheduleLabel: shiftConfig.shiftScheduleLabel || 'Pagi (08:00 - 16:00)',
    openedAt: shiftConfig.openedAt || '2026-11-19T08:00:00+07:00',
    openingNote: shiftConfig.openingNote || '',
    history: Array.isArray(shiftConfig.history) ? shiftConfig.history : [],
  };
}

export async function openCashierShiftSession(
  {
    cashierId,
    cashierName,
    outletId = dbState.activeOutletId || 'OUTLET-001',
    outletName = 'Gerai Produksi Khas Cepu',
    drawerCode = 'Laci #01',
    openingCashBalance = 500000,
    shiftScheduleLabel = 'Pagi (08:00 - 16:00)',
    openingNote = '',
  },
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  if (!cashierId || !cashierName) {
    throw new Error('Pilih kasir yang bertugas untuk membuka shift.');
  }
  const cleanBalance = Math.max(0, Math.round(Number(openingCashBalance) || 0));
  const nowIso = getCurrentIsoNowWib();
  const currentShift = getShiftConfig();

  const { data, error } = await client
    .from('cash_register_shifts')
    .upsert(
      {
        outlet_id: outletId,
        shift_id: currentShift.shiftId || `SHIFT-${Date.now().toString().slice(-5)}`,
        opening_cash_balance: cleanBalance,
        include_prior_baseline: currentShift.includePriorBaseline !== false,
        shift_close_time: currentShift.shiftCloseTime || '21:00',
        cashier_id: cashierId,
        cashier_name: cashierName,
        drawer_code: drawerCode,
        shift_schedule_label: shiftScheduleLabel,
        opened_at: nowIso,
        opening_note: String(openingNote ?? '').trim() || null,
        history: Array.isArray(currentShift.history) ? currentShift.history : [],
      },
      { onConflict: 'outlet_id' },
    )
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal membuka sesi shift kasir di database.',
        'Failed to open cashier shift session in database.',
      ),
    );
  }

  dbState.cashRegisterShift = {
    outletId: data.outlet_id,
    shiftId: data.shift_id,
    openingCashBalance: data.opening_cash_balance != null ? Number(data.opening_cash_balance) : cleanBalance,
    includePriorBaseline: data.include_prior_baseline !== false,
    shiftCloseTime: data.shift_close_time || '21:00',
    cashierId: data.cashier_id,
    cashierName: data.cashier_name,
    drawerCode: data.drawer_code,
    shiftScheduleLabel: data.shift_schedule_label,
    openedAt: data.opened_at,
    openingNote: data.opening_note || '',
    history: Array.isArray(data.history) ? data.history : [],
    updatedAt: data.updated_at,
  };
  emitDataSync('shifts');

  await appendAuditLog({
    outletId,
    module: 'shift',
    action: 'cashier_shift_opened',
    actor: actorName,
    target: `${cashierName} (${drawerCode})`,
    summaryId: `Shift kasir dibuka untuk ${cashierName} di ${drawerCode} (Saldo awal ${formatRupiah(cleanBalance, true)}).`,
    summaryEn: `Cashier shift opened for ${cashierName} at ${drawerCode} (Opening ${formatRupiah(cleanBalance, true)}).`,
  }).catch(() => {});

  addSharedNotification({
    id: `notif-shift-open-${Date.now()}`,
    titleId: `Shift Kasir Dibuka: ${drawerCode}`,
    titleEn: `Cashier Shift Opened: ${drawerCode}`,
    descId: `${cashierName} memulai shift di ${outletName} dengan saldo awal ${formatRupiah(cleanBalance, true)}.`,
    descEn: `${cashierName} started shift at ${outletName} with opening cash ${formatRupiah(cleanBalance, true)}.`,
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
    mode = 'close',
    countedAmount,
    systemBalance,
    notes = '',
    nextCashierId = null,
    nextCashierName = null,
    nextOpeningBalance = null,
    nextShiftLabel = 'Sore (15:30 - 22:00)',
  },
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const opnameRes = await submitCashOpname({
    countedAmount,
    systemBalance,
    notes,
  });

  const currentShift = getShiftConfig();
  const outletId = currentShift.outletId || dbState.activeOutletId || 'OUTLET-001';
  const nowIso = getCurrentIsoNowWib();
  const prevHistory = Array.isArray(currentShift.history) ? currentShift.history : [];
  let nextHistory = prevHistory;

  if (mode === 'close' || mode === 'handover') {
    const closingLog = {
      id: `CSH-CLS-${Date.now()}`,
      outletId,
      drawerCode: currentShift.drawerCode || 'Laci #01',
      cashierName: currentShift.cashierName || 'Siti Aminah',
      systemBalance: opnameRes.opname.systemBalance,
      countedAmount: opnameRes.opname.countedAmount,
      difference: opnameRes.opname.difference,
      status: opnameRes.opname.status,
      notes: opnameRes.opname.notes,
      closedAt: nowIso,
      closedBy: actorName,
      handoverTo: mode === 'handover' ? nextCashierName : null,
    };
    nextHistory = [closingLog, ...prevHistory].slice(0, 30);
  }

  let shiftUpdate = { history: nextHistory };
  if (mode === 'close') {
    shiftUpdate = { ...shiftUpdate, opening_cash_balance: null };
  } else if (mode === 'handover' && nextCashierId && nextCashierName) {
    const handoverOpening =
      nextOpeningBalance !== null && nextOpeningBalance !== undefined
        ? Math.max(0, Math.round(Number(nextOpeningBalance) || 0))
        : opnameRes.opname.countedAmount;
    shiftUpdate = {
      ...shiftUpdate,
      opening_cash_balance: handoverOpening,
      cashier_id: nextCashierId,
      cashier_name: nextCashierName,
      shift_schedule_label: nextShiftLabel,
      opened_at: nowIso,
      opening_note: `Serah terima dari ${currentShift.cashierName || 'Kasir Sebelumnya'}. ${notes}`.trim(),
    };
  }

  const { data, error } = await client
    .from('cash_register_shifts')
    .upsert(
      {
        outlet_id: outletId,
        shift_id: currentShift.shiftId || 'SHIFT-20261119-01',
        include_prior_baseline: currentShift.includePriorBaseline !== false,
        shift_close_time: currentShift.shiftCloseTime || '21:00',
        cashier_id: currentShift.cashierId || null,
        cashier_name: currentShift.cashierName || null,
        drawer_code: currentShift.drawerCode || 'Laci #01',
        shift_schedule_label: currentShift.shiftScheduleLabel || null,
        opened_at: currentShift.openedAt || null,
        opening_note: currentShift.openingNote || null,
        opening_cash_balance: currentShift.openingCashBalance,
        ...shiftUpdate,
      },
      { onConflict: 'outlet_id' },
    )
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui status shift kasir di database.',
        'Failed to update cashier shift status in database.',
      ),
    );
  }

  dbState.cashRegisterShift = {
    outletId: data.outlet_id,
    shiftId: data.shift_id,
    openingCashBalance: data.opening_cash_balance != null ? Number(data.opening_cash_balance) : null,
    includePriorBaseline: data.include_prior_baseline !== false,
    shiftCloseTime: data.shift_close_time || '21:00',
    cashierId: data.cashier_id,
    cashierName: data.cashier_name,
    drawerCode: data.drawer_code || 'Laci #01',
    shiftScheduleLabel: data.shift_schedule_label,
    openedAt: data.opened_at,
    openingNote: data.opening_note || '',
    history: Array.isArray(data.history) ? data.history : [],
    updatedAt: data.updated_at,
  };
  emitDataSync('shifts');

  if (mode === 'close') {
    await appendAuditLog({
      outletId,
      module: 'shift',
      action: 'cashier_shift_closed',
      actor: actorName,
      target: currentShift.drawerCode || 'Laci #01',
      summaryId: `Shift kasir ${currentShift.drawerCode || 'Laci #01'} ditutup oleh ${actorName}. Selisih rekonsiliasi: ${formatRupiah(opnameRes.opname.difference, true)}.`,
      summaryEn: `Cashier shift ${currentShift.drawerCode || 'Laci #01'} closed by ${actorName}. Variance: ${formatRupiah(opnameRes.opname.difference, true)}.`,
    }).catch(() => {});
  } else if (mode === 'handover' && nextCashierId && nextCashierName) {
    await appendAuditLog({
      outletId,
      module: 'shift',
      action: 'cashier_shift_handover',
      actor: actorName,
      target: nextCashierName,
      summaryId: `Oper shift ${currentShift.drawerCode || 'Laci #01'} ke ${nextCashierName} (Saldo awal ${formatRupiah(shiftUpdate.opening_cash_balance, true)}).`,
      summaryEn: `Handed over ${currentShift.drawerCode || 'Laci #01'} to ${nextCashierName} (Opening ${formatRupiah(shiftUpdate.opening_cash_balance, true)}).`,
    }).catch(() => {});
  } else {
    await appendAuditLog({
      outletId,
      module: 'shift',
      action: 'cashier_shift_reconciled',
      actor: actorName,
      target: currentShift.drawerCode || 'Laci #01',
      summaryId: `Rekonsiliasi kas fisik disimpan (${opnameRes.opname.status}). Saldo sistem tetap dipertahankan.`,
      summaryEn: `Physical cash reconciliation saved (${opnameRes.opname.status}). System balance preserved.`,
    }).catch(() => {});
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
  outletId = dbState.activeOutletId || 'OUTLET-001',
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
