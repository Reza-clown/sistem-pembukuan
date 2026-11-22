import { INITIAL_ATTENDANCE_LOGS } from '../constants/staffData';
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

const ATTENDANCE_STORAGE_KEY = 'pumpkinut_attendance_logs_v1';
const ATTENDANCE_AUDIT_KEY = 'pumpkinut_attendance_audit_v1';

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

export function getAttendanceLogs() {
  const stored = readJsonStorage(ATTENDANCE_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(ATTENDANCE_STORAGE_KEY, INITIAL_ATTENDANCE_LOGS);
    return INITIAL_ATTENDANCE_LOGS;
  }
  return stored;
}

export function getAttendanceAuditLogs() {
  const stored = readJsonStorage(ATTENDANCE_AUDIT_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  const seed = [
    {
      id: 'AUD-ATT-001',
      actor: 'Sistem Shift Kasir',
      staffName: 'Siti Aminah',
      noteId: 'Check-in pagi tercatat pada 07:55 WIB (Simulasi Presensi Lokal).',
      noteEn: 'Morning check-in logged at 07:55 WIB (Local Simulation).',
      at: '2026-11-19T07:55:00+07:00',
    },
  ];
  writeJsonStorage(ATTENDANCE_AUDIT_KEY, seed);
  return seed;
}

function appendAttendanceAudit({ actor, staffName, noteId, noteEn }) {
  const existing = getAttendanceAuditLogs();
  const entry = {
    id: `AUD-ATT-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    actor: actor || 'Arif Yuridul Firdaus',
    staffName,
    noteId,
    noteEn,
    at: getCurrentIsoNowWib(),
  };
  const next = [entry, ...existing].slice(0, 80);
  writeJsonStorage(ATTENDANCE_AUDIT_KEY, next);
  return next;
}

export function getStaffTodayAttendance(staffId, logs = getAttendanceLogs(), dateKey = getTodayWibKey()) {
  return (
    logs.find((log) => log.staffId === staffId && log.workDate === dateKey) || null
  );
}

export async function recordCheckIn({
  staffMember,
  shiftStartTime = '08:00',
  notes = '',
  actorName = 'Arif Yuridul Firdaus',
}) {
  await new Promise((resolve) => setTimeout(resolve, 160));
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

  const record = {
    id: `ATT-${todayKey.replace(/-/g, '')}-${staffMember.id}-${Date.now().toString().slice(-3)}`,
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
    source: 'Simulasi Presensi Lokal (Data Demo)',
  };

  const filtered = logs.filter(
    (log) => !(log.staffId === staffMember.id && log.workDate === todayKey),
  );
  const next = [record, ...filtered];
  writeJsonStorage(ATTENDANCE_STORAGE_KEY, next);

  appendAttendanceAudit({
    actor: actorName,
    staffName: staffMember.name,
    noteId: `Check-in ${staffMember.name} pada ${formatWibTime(nowIso)}${lateMinutes > 10 ? ` (Terlambat ${lateMinutes} mnt)` : ''}.`,
    noteEn: `Check-in for ${staffMember.name} at ${formatWibTime(nowIso)}${lateMinutes > 10 ? ` (${lateMinutes}m late)` : ''}.`,
  });

  return {
    record,
    logs: next,
    endpoint: ATTENDANCE_API_ENDPOINTS.CHECK_IN,
  };
}

export async function recordBreakAction({
  staffMember,
  action = 'start', // 'start' | 'end'
  actorName = 'Arif Yuridul Firdaus',
}) {
  await new Promise((resolve) => setTimeout(resolve, 140));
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
    const updated = { ...existing, breakStartAt: nowIso, breakEndAt: null };
    const next = logs.map((l) => (l.id === existing.id ? updated : l));
    writeJsonStorage(ATTENDANCE_STORAGE_KEY, next);
    appendAttendanceAudit({
      actor: actorName,
      staffName: staffMember.name,
      noteId: `Mulai istirahat pukul ${formatWibTime(nowIso)}.`,
      noteEn: `Break started at ${formatWibTime(nowIso)}.`,
    });
    return { record: updated, logs: next };
  }

  if (!existing.breakStartAt || existing.breakEndAt) {
    throw new Error('Belum ada sesi istirahat aktif untuk diakhiri.');
  }
  const updated = { ...existing, breakEndAt: nowIso };
  const next = logs.map((l) => (l.id === existing.id ? updated : l));
  writeJsonStorage(ATTENDANCE_STORAGE_KEY, next);
  appendAttendanceAudit({
    actor: actorName,
    staffName: staffMember.name,
    noteId: `Selesai istirahat pukul ${formatWibTime(nowIso)}.`,
    noteEn: `Break ended at ${formatWibTime(nowIso)}.`,
  });
  return { record: updated, logs: next };
}

export async function recordCheckOut({
  staffMember,
  notes = '',
  actorName = 'Arif Yuridul Firdaus',
}) {
  await new Promise((resolve) => setTimeout(resolve, 160));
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
  const updated = {
    ...existing,
    breakEndAt:
      existing.breakStartAt && !existing.breakEndAt ? nowIso : existing.breakEndAt,
    checkOutAt: nowIso,
    notes: String(notes ?? '').trim() || existing.notes,
  };
  const next = logs.map((l) => (l.id === existing.id ? updated : l));
  writeJsonStorage(ATTENDANCE_STORAGE_KEY, next);

  appendAttendanceAudit({
    actor: actorName,
    staffName: staffMember.name,
    noteId: `Check-out ${staffMember.name} tercatat pada ${formatWibTime(nowIso)}.`,
    noteEn: `Check-out for ${staffMember.name} logged at ${formatWibTime(nowIso)}.`,
  });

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
  actorName = 'Arif Yuridul Firdaus',
}) {
  await new Promise((resolve) => setTimeout(resolve, 160));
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

  const updated = existing
    ? {
        ...existing,
        status: nextStatus,
        notes: cleanNote,
        updatedAt: nowIso,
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

  const next = existing
    ? logs.map((l) => (l.id === existing.id ? updated : l))
    : [updated, ...logs];
  writeJsonStorage(ATTENDANCE_STORAGE_KEY, next);

  appendAttendanceAudit({
    actor: actorName,
    staffName: staffMember.name,
    noteId: `Status presensi (${workDate}) diubah ke "${nextStatus}". Alasan: ${cleanNote}`,
    noteEn: `Attendance status (${workDate}) updated to "${nextStatus}". Note: ${cleanNote}`,
  });

  return { record: updated, logs: next };
}
