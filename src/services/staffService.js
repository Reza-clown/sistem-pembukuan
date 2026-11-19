import {
  INITIAL_OUTLETS,
  INITIAL_STAFF_LIST,
  SHIFT_TEMPLATES,
  STAFF_ROLES,
} from '../constants/staffData';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import {
  formatWibDate,
  formatWibTime,
  getCurrentIsoNowWib,
  getTodayWibKey,
  parseTimeToMinutes,
} from '../utils/dateFormatter';
import { calculateStaffPerformance } from '../utils/performanceCalculator';
import { setStaffPinHash } from './permissionService';

export const STAFF_API_ENDPOINTS = {
  LIST: '/api/v1/staff',
  CREATE: '/api/v1/staff',
  DETAIL: '/api/v1/staff/:id',
  UPDATE: '/api/v1/staff/:id',
  UPDATE_STATUS: '/api/v1/staff/:id/status',
  PERFORMANCE: '/api/v1/staff/:id/performance',
};

const STAFF_STORAGE_KEY = 'pumpkinut_staff_members_v1';
const STAFF_SEED_VERSION_KEY = 'pumpkinut_staff_seed_v1';
const OUTLETS_STORAGE_KEY = 'pumpkinut_outlets_v1';
const STAFF_AUDIT_STORAGE_KEY = 'pumpkinut_staff_audit_v1';

const AVATAR_TONES = ['amber', 'emerald', 'sky', 'rose', 'indigo', 'slate'];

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

function deriveInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function getOutlets() {
  const stored = readJsonStorage(OUTLETS_STORAGE_KEY, null);
  const expectedPrimary = INITIAL_OUTLETS[0];
  // Migrate legacy multi-outlet or Sleman seed data, while keeping user-edited OUTLET-001 settings intact.
  const hasValidPrimaryOutlet =
    Array.isArray(stored) &&
    stored.length === 1 &&
    stored[0]?.id === expectedPrimary.id &&
    !String(stored[0]?.address || '').includes('Sleman');

  if (!hasValidPrimaryOutlet) {
    writeJsonStorage(OUTLETS_STORAGE_KEY, INITIAL_OUTLETS);
    return INITIAL_OUTLETS;
  }
  return stored;
}

export function syncPrimaryOutletFromSettings(patch = {}) {
  const outlets = getOutlets();
  const current = outlets[0] || INITIAL_OUTLETS[0];
  const nextDrawers =
    Array.isArray(patch.drawers) && patch.drawers.length > 0
      ? patch.drawers
      : current.drawers;

  const updated = [
    {
      ...current,
      code: patch.code !== undefined ? String(patch.code).trim().toUpperCase() : current.code,
      name: patch.name !== undefined ? String(patch.name).trim() : current.name,
      shortName: patch.shortName !== undefined ? String(patch.shortName).trim() : current.shortName,
      address: patch.address !== undefined ? String(patch.address).trim() : current.address,
      status: patch.status !== undefined ? patch.status : current.status,
      drawers: nextDrawers,
    },
  ];
  writeJsonStorage(OUTLETS_STORAGE_KEY, updated);
  return updated;
}

export function getStaffMembers() {
  const stored = readJsonStorage(STAFF_STORAGE_KEY, null);
  let seedVer = null;
  try {
    seedVer = window.localStorage.getItem(STAFF_SEED_VERSION_KEY);
  } catch {
    seedVer = null;
  }

  if (!Array.isArray(stored) || stored.length === 0 || seedVer !== 'v1') {
    writeJsonStorage(STAFF_STORAGE_KEY, INITIAL_STAFF_LIST);
    try {
      window.localStorage.setItem(STAFF_SEED_VERSION_KEY, 'v1');
    } catch {
      // Ignore storage error.
    }
    return INITIAL_STAFF_LIST;
  }

  let changed = false;
  const normalized = stored.map((member) => {
    const hasDeprecatedOutlet =
      member.outletId !== 'OUTLET-001' ||
      (Array.isArray(member.assignedOutletIds) &&
        (member.assignedOutletIds.length !== 1 || member.assignedOutletIds[0] !== 'OUTLET-001'));
    if (!hasDeprecatedOutlet) return member;
    changed = true;
    return {
      ...member,
      outletId: 'OUTLET-001',
      assignedOutletIds: ['OUTLET-001'],
    };
  });
  if (changed) {
    writeJsonStorage(STAFF_STORAGE_KEY, normalized);
  }
  return normalized;
}

export function getStaffAuditLogs(staffId = null) {
  const all = readJsonStorage(STAFF_AUDIT_STORAGE_KEY, null);
  const logs = Array.isArray(all) && all.length > 0 ? all : [];
  if (!staffId) return logs;
  return logs.filter((entry) => entry.staffId === staffId);
}

function appendStaffAudit({ staffId, actor, action, noteId, noteEn }) {
  const existing = getStaffAuditLogs();
  const entry = {
    id: `AUD-STF-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    staffId,
    actor: actor || 'Arif Yuridul Firdaus',
    action,
    noteId,
    noteEn,
    at: getCurrentIsoNowWib(),
  };
  const next = [entry, ...existing].slice(0, 120);
  writeJsonStorage(STAFF_AUDIT_STORAGE_KEY, next);
  return next;
}

export function generateNextStaffId(existingList = getStaffMembers()) {
  let maxNum = 52;
  for (const member of existingList) {
    const match = /^STF-(\d+)$/i.exec(String(member.id || ''));
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `STF-${String(maxNum + 1).padStart(3, '0')}`;
}

export function validateStaffPayload(
  payload,
  existingList = [],
  editingId = null,
  lang = 'ID',
) {
  const errors = {};
  const isId = lang === 'ID';
  const cleanName = String(payload.name ?? '').trim();
  const cleanId = String(payload.id ?? '').trim().toUpperCase();
  const cleanPhone = String(payload.phone ?? '').trim();
  const cleanEmail = String(payload.email ?? '').trim().toLowerCase();

  if (!cleanName || cleanName.length < 2) {
    errors.name = isId
      ? 'Nama lengkap staf wajib diisi minimal 2 karakter.'
      : 'Staff full name must be at least 2 characters.';
  }

  if (!cleanId || !/^STF-\d{3,5}$/i.test(cleanId)) {
    errors.id = isId
      ? 'ID staf wajib berformat STF-XXX (contoh: STF-055).'
      : 'Staff ID must follow STF-XXX format (e.g. STF-055).';
  } else {
    const dupId = existingList.some(
      (item) => item.id.toUpperCase() === cleanId && item.id !== editingId,
    );
    if (dupId) {
      errors.id = isId
        ? `ID staf ${cleanId} sudah terdaftar.`
        : `Staff ID ${cleanId} is already registered.`;
    }
  }

  if (!payload.outletId) {
    errors.outletId = isId
      ? 'Pilih gerai penempatan utama staf.'
      : 'Please select primary outlet assignment.';
  }

  if (!payload.role) {
    errors.role = isId ? 'Pilih peran operasional staf.' : 'Please select staff role.';
  }

  if (!String(payload.position ?? '').trim()) {
    errors.position = isId
      ? 'Jabatan atau posisi tugas wajib diisi.'
      : 'Job position title is required.';
  }

  if (cleanPhone) {
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 9 || digitsOnly.length > 15) {
      errors.phone = isId
        ? 'Nomor kontak harus berisi 9 hingga 15 digit angka.'
        : 'Contact phone must contain 9 to 15 digits.';
    } else {
      const dupPhone = existingList.some(
        (item) =>
          item.id !== editingId &&
          String(item.phone || '').replace(/\D/g, '') === digitsOnly,
      );
      if (dupPhone) {
        errors.phone = isId
          ? 'Nomor kontak sudah digunakan anggota staf lain.'
          : 'Contact phone is already assigned to another staff member.';
      }
    }
  }

  if (cleanEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = isId
        ? 'Format email login tidak valid.'
        : 'Invalid login email format.';
    } else {
      const dupEmail = existingList.some(
        (item) =>
          item.id !== editingId &&
          String(item.email || '').trim().toLowerCase() === cleanEmail,
      );
      if (dupEmail) {
        errors.email = isId
          ? 'Email login tersebut sudah digunakan akun lain.'
          : 'This login email is already assigned to another account.';
      }
    }
  }

  const startMin = parseTimeToMinutes(payload.shiftStartTime);
  const endMin = parseTimeToMinutes(payload.shiftEndTime);
  if (startMin === null || endMin === null || startMin === endMin) {
    errors.shiftTime = isId
      ? 'Jam mulai dan jam selesai shift harus valid dan tidak sama.'
      : 'Shift start and end times must be valid and distinct.';
  }

  if (!Array.isArray(payload.workDays) || payload.workDays.length === 0) {
    errors.workDays = isId
      ? 'Pilih minimal satu hari kerja.'
      : 'Select at least one working day.';
  }

  if (payload.cashierPin && !/^\d{4,6}$/.test(String(payload.cashierPin).trim())) {
    errors.cashierPin = isId
      ? 'PIN kasir harus berupa 4 hingga 6 digit angka.'
      : 'Cashier PIN must be 4 to 6 digits.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export async function fetchStaffDirectory(filters = {}) {
  await new Promise((resolve) => setTimeout(resolve, 140));
  const members = getStaffMembers();
  return {
    sourceMode: 'demo',
    endpoint: STAFF_API_ENDPOINTS.LIST,
    filters,
    staff: members,
    outlets: getOutlets(),
    lastSyncedAt: getCurrentIsoNowWib(),
  };
}

function buildRoleMetadata(roleId, departmentOverride = null) {
  const roleObj = STAFF_ROLES.find((r) => r.id === roleId) || STAFF_ROLES[3];
  return {
    role: roleObj.id,
    roleId: roleObj.labelId,
    roleEn: roleObj.labelEn,
    department: departmentOverride || roleObj.department,
    permissionRole: roleObj.permissionRole,
  };
}

function buildDefaultMetricsForDepartment(department) {
  if (department === 'kitchen') {
    return {
      batchesCompleted: 0,
      unitsProduced: 0,
      batchTargetPct: 100,
      wasteRatePct: 0,
      qualityScore: 98,
      attendanceRate: 100,
    };
  }
  if (department === 'logistics') {
    return {
      deliveriesCompleted: 0,
      deliveriesTarget: 10,
      onTimeRatePct: 100,
      serviceRating: 5.0,
      attendanceRate: 100,
    };
  }
  return {
    transactionsCount: 0,
    transactionsTarget: 40,
    revenueHandled: 0,
    cashAccuracyPct: 100,
    serviceTimeMin: 1.8,
    attendanceRate: 100,
  };
}

export async function createStaffMember(
  payload,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 260));
  const currentList = getStaffMembers();
  const validation = validateStaffPayload(payload, currentList, null, 'ID');
  if (!validation.isValid) {
    const firstErr = Object.values(validation.errors)[0];
    throw new Error(firstErr || 'Data anggota staf belum lengkap.');
  }

  const roleMeta = buildRoleMetadata(payload.role, payload.department);
  const cleanId = String(payload.id).trim().toUpperCase();
  const templateObj = SHIFT_TEMPLATES.find((t) => t.id === payload.defaultShiftId);
  const shiftRangeText = `${payload.shiftStartTime} - ${payload.shiftEndTime}`;
  const shiftLabelId = payload.isFlexibleShift
    ? 'Shift Fleksibel'
    : templateObj
      ? `${templateObj.nameId.split(' ')[0]} (${shiftRangeText})`
      : `Shift (${shiftRangeText})`;
  const shiftLabelEn = payload.isFlexibleShift
    ? 'Flexible Shift'
    : templateObj
      ? `${templateObj.nameEn.split(' ')[0]} (${shiftRangeText})`
      : `Shift (${shiftRangeText})`;

  const assignedOutlets = Array.from(
    new Set([payload.outletId, ...(payload.assignedOutletIds || [])].filter(Boolean)),
  );

  const opStatus = payload.operationalStatus || 'on_duty';
  const statusBadgeId =
    opStatus === 'active_pos'
      ? 'Aktif POS'
      : opStatus === 'off'
        ? 'Libur / Off'
        : roleMeta.department === 'kitchen'
          ? 'Dapur Siaga'
          : roleMeta.department === 'logistics'
            ? 'Logistik'
            : 'Bertugas';
  const statusBadgeEn =
    opStatus === 'active_pos'
      ? 'Active POS'
      : opStatus === 'off'
        ? 'Off Duty'
        : roleMeta.department === 'kitchen'
          ? 'Kitchen Ready'
          : roleMeta.department === 'logistics'
            ? 'Logistics'
            : 'On Duty';

  const nowIso = getCurrentIsoNowWib();
  const tone = AVATAR_TONES[currentList.length % AVATAR_TONES.length];

  // Never store plaintext PIN or password inside the staff record.
  const created = {
    id: cleanId,
    userId: `USER-${cleanId.replace(/\D/g, '') || Date.now()}`,
    outletId: payload.outletId,
    assignedOutletIds: assignedOutlets,
    name: String(payload.name).trim(),
    initials: deriveInitials(payload.name),
    avatarTone: tone,
    phone: String(payload.phone ?? '').trim(),
    email: String(payload.email ?? '').trim().toLowerCase(),
    role: roleMeta.role,
    roleId: roleMeta.roleId,
    roleEn: roleMeta.roleEn,
    permissionRole: payload.permissionRole || roleMeta.permissionRole,
    position: String(payload.position).trim(),
    responsibilityId:
      String(payload.responsibility ?? '').trim() ||
      (roleMeta.department === 'kitchen'
        ? 'Produksi & Kualitas Dapur'
        : roleMeta.department === 'logistics'
          ? 'Pengiriman & Inventaris'
          : 'Operasional Kasir Gerai'),
    responsibilityEn:
      String(payload.responsibility ?? '').trim() || 'Outlet Operations',
    department: roleMeta.department,
    status: payload.status === 'inactive' ? 'inactive' : 'active',
    operationalStatus: opStatus,
    statusBadgeId,
    statusBadgeEn,
    joinedAt: payload.joinedAt || getTodayWibKey(),
    defaultShiftId: payload.defaultShiftId || 'SHIFT-MORNING',
    shiftLabelId,
    shiftLabelEn,
    workDays: payload.workDays,
    shiftStartTime: payload.shiftStartTime,
    shiftEndTime: payload.shiftEndTime,
    isFlexibleShift: Boolean(payload.isFlexibleShift),
    drawerCode: payload.drawerCode || (roleMeta.department === 'cashier' ? 'Laci #01' : '-'),
    pinConfigured: Boolean(payload.cashierPin),
    hasHistory: false,
    lastLoginAt: null,
    metrics: buildDefaultMetricsForDepartment(roleMeta.department),
    createdAt: nowIso,
  };

  if (payload.cashierPin) {
    await setStaffPinHash(created.id, created.name, payload.cashierPin, actorName);
  }

  const nextList = [created, ...currentList];
  writeJsonStorage(STAFF_STORAGE_KEY, nextList);

  appendStaffAudit({
    staffId: created.id,
    actor: actorName,
    action: 'created',
    noteId: `Anggota tim baru ${created.name} (${created.id}) ditambahkan sebagai ${created.position}.`,
    noteEn: `New staff member ${created.name} (${created.id}) added as ${created.position}.`,
  });

  addSharedNotification({
    id: `notif-staff-${created.id}-${Date.now()}`,
    titleId: `Staf Baru Ditambahkan: ${created.name}`,
    titleEn: `New Staff Added: ${created.name}`,
    descId: `${created.position} (${created.id}) bergabung di jadwal ${created.shiftLabelId}.`,
    descEn: `${created.position} (${created.id}) joined schedule ${created.shiftLabelEn}.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    staff: created,
    staffList: nextList,
    endpoint: STAFF_API_ENDPOINTS.CREATE,
  };
}

export async function updateStaffMember(
  staffId,
  payload,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 220));
  const currentList = getStaffMembers();
  const target = currentList.find((m) => m.id === staffId);
  if (!target) {
    throw new Error('Data anggota staf tidak ditemukan.');
  }

  const validation = validateStaffPayload(
    { ...target, ...payload, id: target.id },
    currentList,
    staffId,
    'ID',
  );
  if (!validation.isValid) {
    const firstErr = Object.values(validation.errors)[0];
    throw new Error(firstErr || 'Perubahan data staf tidak valid.');
  }

  const roleMeta = buildRoleMetadata(
    payload.role || target.role,
    payload.department || target.department,
  );
  const start = payload.shiftStartTime || target.shiftStartTime;
  const end = payload.shiftEndTime || target.shiftEndTime;
  const isFlexible =
    payload.isFlexibleShift !== undefined
      ? Boolean(payload.isFlexibleShift)
      : target.isFlexibleShift;
  const templateObj = SHIFT_TEMPLATES.find(
    (t) => t.id === (payload.defaultShiftId || target.defaultShiftId),
  );
  const shiftRangeText = `${start} - ${end}`;
  const shiftLabelId = isFlexible
    ? 'Shift Fleksibel'
    : templateObj
      ? `${templateObj.nameId.split(' ')[0]} (${shiftRangeText})`
      : `Shift (${shiftRangeText})`;
  const shiftLabelEn = isFlexible
    ? 'Flexible Shift'
    : templateObj
      ? `${templateObj.nameEn.split(' ')[0]} (${shiftRangeText})`
      : `Shift (${shiftRangeText})`;

  const assignedOutlets = Array.from(
    new Set(
      [
        payload.outletId || target.outletId,
        ...(payload.assignedOutletIds || target.assignedOutletIds || []),
      ].filter(Boolean),
    ),
  );

  const opStatus = payload.operationalStatus || target.operationalStatus;
  const statusBadgeId =
    opStatus === 'active_pos'
      ? 'Aktif POS'
      : opStatus === 'off'
        ? 'Libur / Off'
        : opStatus === 'excused'
          ? 'Izin'
          : opStatus === 'leave'
            ? 'Cuti'
            : roleMeta.department === 'kitchen'
              ? 'Dapur Siaga'
              : roleMeta.department === 'logistics'
                ? 'Logistik'
                : 'Bertugas';
  const statusBadgeEn =
    opStatus === 'active_pos'
      ? 'Active POS'
      : opStatus === 'off'
        ? 'Off Duty'
        : opStatus === 'excused'
          ? 'Excused'
          : opStatus === 'leave'
            ? 'On Leave'
            : roleMeta.department === 'kitchen'
              ? 'Kitchen Ready'
              : roleMeta.department === 'logistics'
                ? 'Logistics'
                : 'On Duty';

  const updated = {
    ...target,
    outletId: payload.outletId || target.outletId,
    assignedOutletIds: assignedOutlets,
    name: String(payload.name ?? target.name).trim(),
    initials: deriveInitials(payload.name ?? target.name),
    phone:
      payload.phone !== undefined ? String(payload.phone).trim() : target.phone,
    email:
      payload.email !== undefined
        ? String(payload.email).trim().toLowerCase()
        : target.email,
    role: roleMeta.role,
    roleId: roleMeta.roleId,
    roleEn: roleMeta.roleEn,
    permissionRole: payload.permissionRole || roleMeta.permissionRole,
    position: String(payload.position ?? target.position).trim(),
    responsibilityId:
      payload.responsibility !== undefined
        ? String(payload.responsibility).trim() || target.responsibilityId
        : target.responsibilityId,
    department: roleMeta.department,
    status: payload.status || target.status,
    operationalStatus: opStatus,
    statusBadgeId,
    statusBadgeEn,
    joinedAt: payload.joinedAt || target.joinedAt,
    defaultShiftId: payload.defaultShiftId || target.defaultShiftId,
    shiftLabelId,
    shiftLabelEn,
    workDays: payload.workDays || target.workDays,
    shiftStartTime: start,
    shiftEndTime: end,
    isFlexibleShift: isFlexible,
    drawerCode: payload.drawerCode ?? target.drawerCode,
    pinConfigured: payload.cashierPin ? true : target.pinConfigured,
    updatedAt: getCurrentIsoNowWib(),
  };

  if (payload.cashierPin) {
    await setStaffPinHash(updated.id, updated.name, payload.cashierPin, actorName);
  }

  const nextList = currentList.map((m) => (m.id === staffId ? updated : m));
  writeJsonStorage(STAFF_STORAGE_KEY, nextList);

  appendStaffAudit({
    staffId,
    actor: actorName,
    action: 'updated',
    noteId: `Profil & jadwal ${updated.name} (${staffId}) diperbarui.`,
    noteEn: `Profile & schedule updated for ${updated.name} (${staffId}).`,
  });

  return {
    staff: updated,
    staffList: nextList,
    endpoint: STAFF_API_ENDPOINTS.UPDATE,
  };
}

export async function toggleStaffMemberStatus(
  staffId,
  nextStatus,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const currentList = getStaffMembers();
  const target = currentList.find((m) => m.id === staffId);
  if (!target) {
    throw new Error('Anggota staf tidak ditemukan.');
  }

  if (nextStatus === 'inactive' && target.role === 'owner') {
    throw new Error(
      'Akun Owner utama tidak dapat dinonaktifkan untuk menjaga otorisasi gerai.',
    );
  }

  const updated = {
    ...target,
    status: nextStatus === 'inactive' ? 'inactive' : 'active',
    operationalStatus: nextStatus === 'inactive' ? 'inactive' : 'on_duty',
    statusBadgeId: nextStatus === 'inactive' ? 'Nonaktif' : 'Aktif',
    statusBadgeEn: nextStatus === 'inactive' ? 'Inactive' : 'Active',
    updatedAt: getCurrentIsoNowWib(),
  };

  const nextList = currentList.map((m) => (m.id === staffId ? updated : m));
  writeJsonStorage(STAFF_STORAGE_KEY, nextList);

  appendStaffAudit({
    staffId,
    actor: actorName,
    action: nextStatus === 'inactive' ? 'deactivated' : 'reactivated',
    noteId:
      nextStatus === 'inactive'
        ? `Akun ${target.name} (${staffId}) dinonaktifkan; seluruh histori transaksi & shift tetap dipertahankan.`
        : `Akun ${target.name} (${staffId}) diaktifkan kembali.`,
    noteEn:
      nextStatus === 'inactive'
        ? `Account ${target.name} (${staffId}) deactivated; transaction & shift history preserved.`
        : `Account ${target.name} (${staffId}) reactivated.`,
  });

  return {
    staff: updated,
    staffList: nextList,
    endpoint: STAFF_API_ENDPOINTS.UPDATE_STATUS,
  };
}

export async function getStaffDetailPerformance(staffId, attendanceLogs = []) {
  await new Promise((resolve) => setTimeout(resolve, 90));
  const staff = getStaffMembers().find((m) => m.id === staffId);
  if (!staff) throw new Error('Staf tidak ditemukan.');
  return {
    performance: calculateStaffPerformance(staff, attendanceLogs),
    endpoint: STAFF_API_ENDPOINTS.PERFORMANCE,
  };
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportStaffRecapCsv({
  rows = [],
  outletsMap = {},
  attendanceByStaffId = {},
  incentivesByStaffId = {},
  hasContactPermission = true,
  lang = 'ID',
}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(
      lang === 'ID'
        ? 'Tidak ada data anggota tim yang sesuai filter untuk diekspor.'
        : 'No filtered team members to export.',
    );
  }

  const isId = lang === 'ID';
  const headers = isId
    ? [
        'ID Staf',
        'Nama Staf',
        'Role',
        'Jabatan',
        'Outlet',
        'Nomor Kontak',
        'Status Keanggotaan',
        'Status Presensi',
        'Jadwal Shift',
        'Hari Kerja',
        'Total Aktivitas',
        'Performa (%)',
        'Total Insentif Disetujui',
      ]
    : [
        'Staff ID',
        'Staff Name',
        'Role',
        'Position',
        'Outlet',
        'Contact Number',
        'Membership Status',
        'Attendance Status',
        'Shift Schedule',
        'Work Days',
        'Total Activity',
        'Performance (%)',
        'Approved Incentives',
      ];

  const csvRows = [headers];

  for (const row of rows) {
    const outletName =
      outletsMap[row.outletId]?.shortName || row.outletId || 'Khas Cepu';
    const contactVal = hasContactPermission
      ? row.phone || '-'
      : isId
        ? 'Terbatas (Butuh Izin)'
        : 'Restricted';
    const membershipStatus =
      row.status === 'inactive'
        ? isId
          ? 'Nonaktif'
          : 'Inactive'
        : isId
          ? 'Aktif'
          : 'Active';
    const attLog = attendanceByStaffId[row.id];
    const attStatus = attLog
      ? attLog.status === 'present'
        ? isId
          ? 'Hadir'
          : 'Present'
        : attLog.status === 'late'
          ? isId
            ? 'Terlambat'
            : 'Late'
          : attLog.status
      : isId
        ? row.statusBadgeId
        : row.statusBadgeEn;

    let activityText = '-';
    if (row.department === 'kitchen') {
      activityText = `${row.metrics?.batchesCompleted || 0} Batch (Target ${row.metrics?.batchTargetPct || 100}%)`;
    } else if (row.department === 'logistics') {
      activityText = `${row.metrics?.deliveriesCompleted || 0} Antaran (Rating ${row.metrics?.serviceRating || 4.8}/5)`;
    } else {
      activityText = `${row.metrics?.transactionsCount || 0} Transaksi (${formatRupiah(row.metrics?.revenueHandled || 0, true)})`;
    }

    const totalIncentive = incentivesByStaffId[row.id] || 0;

    csvRows.push([
      `#${row.id}`,
      row.name,
      isId ? row.roleId : row.roleEn,
      row.position,
      outletName,
      contactVal,
      membershipStatus,
      attStatus,
      isId ? row.shiftLabelId : row.shiftLabelEn,
      Array.isArray(row.workDays) ? row.workDays.join(' ') : '-',
      activityText,
      `${row.computedPerformance?.score ?? 98}%`,
      formatRupiah(totalIncentive, true),
    ]);
  }

  const csvContent = csvRows
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayWib = getTodayWibKey();
  const filename = `PumpkinItuFood_Rekap_Tim_Shift_${todayWib}.csv`;

  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    filename,
    exportedCount: rows.length,
    exportedAt: formatWibDate(getCurrentIsoNowWib(), lang),
  };
}
