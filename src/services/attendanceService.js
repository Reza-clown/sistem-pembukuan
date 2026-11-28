import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapAttendanceLogFromDb,
  mapAttendanceLogToDb,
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
  parseTimeToMinutes,
} from '../utils/dateFormatter';
import { assertPermission } from './permissionService';

export const ATTENDANCE_API_ENDPOINTS = {
  CHECK_IN: '/api/v1/attendance/check-in',
  CHECK_OUT: '/api/v1/attendance/check-out',
  LIST: '/api/v1/attendance',
  BY_STAFF: '/api/v1/attendance/staff/:id',
};

export function getAttendanceLogs() {
  return Array.isArray(dbState.attendanceLogs) ? dbState.attendanceLogs : [];
}

export function getAttendanceAuditLogs() {
  return getAuditLogsByModule('attendance', 80).map((entry) => ({
    id: entry.id,
    actor: entry.actor,
    staffName: entry.target || 'Staf',
    noteId: entry.summaryId,
    noteEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));
}

export async function fetchAttendanceData() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('attendance_logs')
    .select('*')
    .order('work_date', { ascending: false })
    .limit(300);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat data presensi staf dari database.',
        'Failed to load staff attendance logs from database.',
      ),
    );
  }

  dbState.attendanceLogs = (data || []).map(mapAttendanceLogFromDb);
  emitDataSync('attendance');
  return getAttendanceLogs();
}

export function getStaffTodayAttendance(
  staffId,
  logs = getAttendanceLogs(),
  dateKey = getTodayWibKey(),
) {
  return (
    logs.find((log) => log.staffId === staffId && log.workDate === dateKey) || null
  );
}

export async function recordCheckIn({
  staffMember,
  shiftStartTime = '08:00',
  notes = '',
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
}) {
  const client = requireSupabaseClient();
  if (!staffMember) throw new Error('Anggota staf tidak ditemukan.');

  const logs = getAttendanceLogs();
  const todayKey = getTodayWibKey();
  const existing = getStaffTodayAttendance(staffMember.id, logs, todayKey);
  if (existing && existing.checkInAt) {
    throw new Error(
      `${staffMember.name} sudah melakukan check-in untuk sesi kerja hari ini (${formatWibTime(existing.checkInAt)}).`,
    );
  }

  const nowIso = getCurrentIsoNowWib();
  const nowClock = nowIso.slice(11, 16);
  const nowMin = parseTimeToMinutes(nowClock) ?? 0;
  const shiftMin = parseTimeToMinutes(shiftStartTime) ?? 480;
  const lateMinutes = staffMember.isFlexibleShift ? 0 : Math.max(0, nowMin - shiftMin);
  const status = lateMinutes > 10 ? 'late' : 'present';

  const draft = {
    id: existing?.id || `ATT-${todayKey.replace(/-/g, '')}-${staffMember.id}-${Date.now().toString().slice(-3)}`,
    staffId: staffMember.id,
    outletId: staffMember.outletId,
    shiftId: staffMember.defaultShiftId,
    workDate: todayKey,
    checkInAt: nowIso,
    breakStartAt: null,
    breakEndAt: null,
    checkOutAt: null,
    lateMinutes,
    status,
    notes: String(notes ?? '').trim() || (lateMinutes > 10 ? `Terlambat ${lateMinutes} menit.` : 'Check-in sesi kerja.'),
    source: 'Presensi Gerai (Supabase)',
  };

  const { data, error } = await client
    .from('attendance_logs')
    .upsert(mapAttendanceLogToDb(draft), { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mencatat check-in presensi ke database.',
        'Failed to save check-in attendance to database.',
      ),
    );
  }

  const record = mapAttendanceLogFromDb(data);
  const filtered = logs.filter(
    (log) => !(log.staffId === staffMember.id && log.workDate === todayKey),
  );
  const next = [record, ...filtered];
  dbState.attendanceLogs = next;
  emitDataSync('attendance');

  await appendAuditLog({
    outletId: staffMember.outletId,
    module: 'attendance',
    entityId: record.id,
    action: 'check_in',
    actor: actorName,
    target: staffMember.name,
    summaryId: `Check-in ${staffMember.name} pada ${formatWibTime(nowIso)}${lateMinutes > 10 ? ` (Terlambat ${lateMinutes} mnt)` : ''}.`,
    summaryEn: `Check-in for ${staffMember.name} at ${formatWibTime(nowIso)}${lateMinutes > 10 ? ` (${lateMinutes}m late)` : ''}.`,
  }).catch(() => {});

  return {
    record,
    logs: next,
    endpoint: ATTENDANCE_API_ENDPOINTS.CHECK_IN,
  };
}

export async function recordBreakAction({
  staffMember,
  action = 'start',
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
}) {
  const client = requireSupabaseClient();
  const logs = getAttendanceLogs();
  const todayKey = getTodayWibKey();
  const existing = getStaffTodayAttendance(staffMember.id, logs, todayKey);
  if (!existing || !existing.checkInAt) {
    throw new Error('Check-in sesi kerja diperlukan sebelum mencatat waktu istirahat.');
  }
  if (existing.checkOutAt) {
    throw new Error('Sesi kerja hari ini sudah ditutup (check-out selesai).');
  }

  const nowIso = getCurrentIsoNowWib();
  if (action === 'start') {
    if (existing.breakStartAt && !existing.breakEndAt) {
      throw new Error('Staf sedang dalam waktu istirahat.');
    }
    const { data, error } = await client
      .from('attendance_logs')
      .update({ break_start_at: nowIso, break_end_at: null })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal mencatat mulai istirahat ke database.',
          'Failed to record break start in database.',
        ),
      );
    }

    const updated = mapAttendanceLogFromDb(data);
    const next = logs.map((l) => (l.id === existing.id ? updated : l));
    dbState.attendanceLogs = next;
    emitDataSync('attendance');

    await appendAuditLog({
      outletId: staffMember.outletId,
      module: 'attendance',
      entityId: updated.id,
      action: 'break_start',
      actor: actorName,
      target: staffMember.name,
      summaryId: `Mulai istirahat pukul ${formatWibTime(nowIso)}.`,
      summaryEn: `Break started at ${formatWibTime(nowIso)}.`,
    }).catch(() => {});

    return { record: updated, logs: next };
  }

  if (!existing.breakStartAt || existing.breakEndAt) {
    throw new Error('Belum ada sesi istirahat aktif untuk diakhiri.');
  }
  const { data, error } = await client
    .from('attendance_logs')
    .update({ break_end_at: nowIso })
    .eq('id', existing.id)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mencatat selesai istirahat ke database.',
        'Failed to record break end in database.',
      ),
    );
  }

  const updated = mapAttendanceLogFromDb(data);
  const next = logs.map((l) => (l.id === existing.id ? updated : l));
  dbState.attendanceLogs = next;
  emitDataSync('attendance');

  await appendAuditLog({
    outletId: staffMember.outletId,
    module: 'attendance',
    entityId: updated.id,
    action: 'break_end',
    actor: actorName,
    target: staffMember.name,
    summaryId: `Selesai istirahat pukul ${formatWibTime(nowIso)}.`,
    summaryEn: `Break ended at ${formatWibTime(nowIso)}.`,
  }).catch(() => {});

  return { record: updated, logs: next };
}

export async function recordCheckOut({
  staffMember,
  notes = '',
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
}) {
  const client = requireSupabaseClient();
  const logs = getAttendanceLogs();
  const todayKey = getTodayWibKey();
  const existing = getStaffTodayAttendance(staffMember.id, logs, todayKey);
  if (!existing || !existing.checkInAt) {
    throw new Error(`${staffMember.name} belum memiliki sesi check-in aktif hari ini.`);
  }
  if (existing.checkOutAt) {
    throw new Error(`${staffMember.name} sudah melakukan check-out hari ini.`);
  }

  const nowIso = getCurrentIsoNowWib();
  const nextBreakEnd =
    existing.breakStartAt && !existing.breakEndAt ? nowIso : existing.breakEndAt;
  const nextNotes = String(notes ?? '').trim() || existing.notes;

  const { data, error } = await client
    .from('attendance_logs')
    .update({
      break_end_at: nextBreakEnd,
      check_out_at: nowIso,
      notes: nextNotes || null,
    })
    .eq('id', existing.id)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mencatat check-out presensi ke database.',
        'Failed to record check-out in database.',
      ),
    );
  }

  const updated = mapAttendanceLogFromDb(data);
  const next = logs.map((l) => (l.id === existing.id ? updated : l));
  dbState.attendanceLogs = next;
  emitDataSync('attendance');

  await appendAuditLog({
    outletId: staffMember.outletId,
    module: 'attendance',
    entityId: updated.id,
    action: 'check_out',
    actor: actorName,
    target: staffMember.name,
    summaryId: `Check-out ${staffMember.name} tercatat pada ${formatWibTime(nowIso)}.`,
    summaryEn: `Check-out for ${staffMember.name} logged at ${formatWibTime(nowIso)}.`,
  }).catch(() => {});

  return {
    record: updated,
    logs: next,
    endpoint: ATTENDANCE_API_ENDPOINTS.CHECK_OUT,
  };
}

export async function updateAttendanceStatusManual({
  staffMember,
  workDate = getTodayWibKey(),
  nextStatus,
  notes = '',
  actorStaff,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
}) {
  const client = requireSupabaseClient();
  if (actorStaff) {
    assertPermission(actorStaff, 'shift_management', staffMember.outletId);
  }
  const cleanNote = String(notes ?? '').trim();
  if (!cleanNote) {
    throw new Error('Catatan alasan wajib diisi saat mengubah status kehadiran secara manual.');
  }

  const logs = getAttendanceLogs();
  const existing = getStaffTodayAttendance(staffMember.id, logs, workDate);
  const nowIso = getCurrentIsoNowWib();

  const draft = existing
    ? {
        ...existing,
        status: nextStatus,
        notes: cleanNote,
      }
    : {
        id: `ATT-${workDate.replace(/-/g, '')}-${staffMember.id}-${Date.now().toString().slice(-3)}`,
        staffId: staffMember.id,
        outletId: staffMember.outletId,
        shiftId: staffMember.defaultShiftId,
        workDate,
        checkInAt: nextStatus === 'present' || nextStatus === 'late' ? nowIso : null,
        breakStartAt: null,
        breakEndAt: null,
        checkOutAt: null,
        lateMinutes: nextStatus === 'late' ? 15 : 0,
        status: nextStatus,
        notes: cleanNote,
        source: 'Koreksi Manual Admin',
      };

  const { data, error } = await client
    .from('attendance_logs')
    .upsert(mapAttendanceLogToDb(draft), { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan koreksi status presensi ke database.',
        'Failed to save manual attendance adjustment to database.',
      ),
    );
  }

  const updated = mapAttendanceLogFromDb(data);
  const next = existing
    ? logs.map((l) => (l.id === existing.id ? updated : l))
    : [updated, ...logs];
  dbState.attendanceLogs = next;
  emitDataSync('attendance');

  await appendAuditLog({
    outletId: staffMember.outletId,
    module: 'attendance',
    entityId: updated.id,
    action: 'manual_status',
    actor: actorName,
    target: staffMember.name,
    summaryId: `Status presensi (${workDate}) diubah ke "${nextStatus}". Alasan: ${cleanNote}`,
    summaryEn: `Attendance status (${workDate}) updated to "${nextStatus}". Note: ${cleanNote}`,
  }).catch(() => {});

  return { record: updated, logs: next };
}
