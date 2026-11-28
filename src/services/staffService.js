import { normalizeRoleKey } from '../constants/permissions';
import {
  SHIFT_TEMPLATES,
  STAFF_ROLES,
} from '../constants/staffData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import {
  mapOutletFromDb,
  mapStaffFromDb,
  mapStaffToDb,
} from '../lib/supabaseMappers';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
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
import { getActiveActorName } from '../utils/userIdentity';
import {
  validateBasicUserInfo,
  validateNewUserAccount,
} from '../utils/userAccessValidation';
import {
  getAccessControlUsers,
  recordAccessAuditLog,
  updateStaffPermissions,
} from './permissionService';

export const STAFF_API_ENDPOINTS = {
  LIST: '/api/v1/staff',
  CREATE: '/api/v1/staff',
  DETAIL: '/api/v1/staff/:id',
  UPDATE: '/api/v1/staff/:id',
  UPDATE_STATUS: '/api/v1/staff/:id/status',
  PERFORMANCE: '/api/v1/staff/:id/performance',
};

const AVATAR_TONES = ['amber', 'emerald', 'sky', 'rose', 'indigo', 'slate'];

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
  return Array.isArray(dbState.outlets) ? dbState.outlets : [];
}

export function syncPrimaryOutletFromSettings(patch = {}) {
  const outlets = getOutlets();
  const current = outlets[0] || {
    id: dbState.activeOutletId || 'OUTLET-001',
    code: 'CPU-01',
    name: 'Gerai Produksi Khas Cepu',
    shortName: 'Khas Cepu',
    address: '',
    status: 'active',
    drawers: ['Laci #01', 'Laci #02'],
  };
  const nextDrawers =
    Array.isArray(patch.drawers) && patch.drawers.length > 0
      ? patch.drawers
      : current.drawers;

  const updatedOutlet = {
    ...current,
    code: patch.code !== undefined ? String(patch.code).trim().toUpperCase() : current.code,
    name: patch.name !== undefined ? String(patch.name).trim() : current.name,
    shortName: patch.shortName !== undefined ? String(patch.shortName).trim() : current.shortName,
    address: patch.address !== undefined ? String(patch.address).trim() : current.address,
    status: patch.status !== undefined ? patch.status : current.status,
    drawers: nextDrawers,
  };
  const nextOutlets =
    outlets.length > 0
      ? [updatedOutlet, ...outlets.slice(1)]
      : [updatedOutlet];
  dbState.outlets = nextOutlets;
  emitDataSync('outlets');

  if (supabase && dbState.activeUserId && updatedOutlet.id) {
    void supabase
      .from('outlets')
      .update({
        code: updatedOutlet.code,
        name: updatedOutlet.name,
        short_name: updatedOutlet.shortName,
        address: updatedOutlet.address,
        status: updatedOutlet.status,
        drawers: updatedOutlet.drawers,
      })
      .eq('id', updatedOutlet.id);
  }
  return nextOutlets;
}

export function getStaffMembers() {
  return Array.isArray(dbState.staffMembers) ? dbState.staffMembers : [];
}

export function getStaffAuditLogs(staffId = null) {
  const logs = getAuditLogsByModule('staff', 120).map((entry) => ({
    id: entry.id,
    staffId: entry.entityId,
    actor: entry.actor,
    action: entry.action || 'updated',
    noteId: entry.summaryId,
    noteEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));
  if (!staffId) return logs;
  return logs.filter((entry) => entry.staffId === staffId);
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

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export async function fetchStaffDirectory(filters = {}) {
  const client = requireSupabaseClient();
  const [staffRes, outletsRes] = await Promise.all([
    client.from('staff_members').select('*').order('created_at', { ascending: true }),
    client.from('outlets').select('*').order('created_at', { ascending: true }),
  ]);

  const err = staffRes.error || outletsRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat data staf & gerai dari database.',
        'Failed to load staff and outlets directory from database.',
      ),
    );
  }

  dbState.staffMembers = (staffRes.data || []).map(mapStaffFromDb);
  dbState.outlets = (outletsRes.data || []).map(mapOutletFromDb);
  emitDataSync('staff');

  return {
    sourceMode: 'supabase',
    endpoint: STAFF_API_ENDPOINTS.LIST,
    filters,
    staff: getStaffMembers(),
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
  actorName = getActiveActorName(),
) {
  const client = requireSupabaseClient();
  const currentList = getStaffMembers();
  const validation = validateStaffPayload(payload, currentList, null, 'ID');
  if (!validation.isValid) {
    const firstErr = Object.values(validation.errors)[0];
    throw new Error(firstErr || 'Data anggota staf belum lengkap.');
  }

  const roleMeta = buildRoleMetadata(payload.role, payload.department);
  const cleanId = String(payload.id).trim().toUpperCase();
  const templates = Array.isArray(dbState.shiftTemplates) && dbState.shiftTemplates.length > 0
    ? dbState.shiftTemplates
    : SHIFT_TEMPLATES;
  const templateObj = templates.find((t) => t.id === payload.defaultShiftId);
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

  const draft = {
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
    hasHistory: false,
    lastLoginAt: null,
    metrics: buildDefaultMetricsForDepartment(roleMeta.department),
    passwordMeta: {},
  };

  const { data, error } = await client
    .from('staff_members')
    .insert(mapStaffToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menambahkan anggota staf ke database.',
        'Failed to create staff member in database.',
      ),
    );
  }

  const created = mapStaffFromDb(data);
  const nextList = [created, ...currentList];
  dbState.staffMembers = nextList;
  emitDataSync('staff');

  await appendAuditLog({
    outletId: created.outletId,
    module: 'staff',
    entityId: created.id,
    action: 'created',
    actor: actorName,
    target: created.name,
    summaryId: `Anggota tim baru ${created.name} (${created.id}) ditambahkan sebagai ${created.position}.`,
    summaryEn: `New staff member ${created.name} (${created.id}) added as ${created.position}.`,
  }).catch(() => {});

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
  actorName = getActiveActorName(),
) {
  const client = requireSupabaseClient();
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
  const templates = Array.isArray(dbState.shiftTemplates) && dbState.shiftTemplates.length > 0
    ? dbState.shiftTemplates
    : SHIFT_TEMPLATES;
  const templateObj = templates.find(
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

  const draft = {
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
  };

  const dbRow = mapStaffToDb(draft);
  delete dbRow.id;

  const { data, error } = await client
    .from('staff_members')
    .update(dbRow)
    .eq('id', staffId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui data anggota staf di database.',
        'Failed to update staff member in database.',
      ),
    );
  }

  const updated = mapStaffFromDb(data);
  if (updated.authUserId) {
    await client
      .from('profiles')
      .update({
        full_name: updated.name,
        outlet_id: updated.outletId,
        role_id: updated.permissionRole,
        is_active: updated.status !== 'inactive',
      })
      .eq('id', updated.authUserId);
  }

  const nextList = currentList.map((m) => (m.id === staffId ? updated : m));
  dbState.staffMembers = nextList;
  emitDataSync('staff');

  await appendAuditLog({
    outletId: updated.outletId,
    module: 'staff',
    entityId: staffId,
    action: 'updated',
    actor: actorName,
    target: updated.name,
    summaryId: `Profil & jadwal ${updated.name} (${staffId}) diperbarui.`,
    summaryEn: `Profile & schedule updated for ${updated.name} (${staffId}).`,
  }).catch(() => {});

  return {
    staff: updated,
    staffList: nextList,
    endpoint: STAFF_API_ENDPOINTS.UPDATE,
  };
}

export async function toggleStaffMemberStatus(
  staffId,
  nextStatus,
  actorName = getActiveActorName(),
) {
  const client = requireSupabaseClient();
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

  const resolvedStatus = nextStatus === 'inactive' ? 'inactive' : 'active';
  const { data, error } = await client
    .from('staff_members')
    .update({
      status: resolvedStatus,
      operational_status: resolvedStatus === 'inactive' ? 'inactive' : 'on_duty',
      status_badge_id: resolvedStatus === 'inactive' ? 'Nonaktif' : 'Aktif',
      status_badge_en: resolvedStatus === 'inactive' ? 'Inactive' : 'Active',
    })
    .eq('id', staffId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengubah status staf di database.',
        'Failed to toggle staff status in database.',
      ),
    );
  }

  const updated = mapStaffFromDb(data);
  if (updated.authUserId) {
    await client
      .from('profiles')
      .update({ is_active: resolvedStatus !== 'inactive' })
      .eq('id', updated.authUserId);
  }

  const nextList = currentList.map((m) => (m.id === staffId ? updated : m));
  dbState.staffMembers = nextList;
  emitDataSync('staff');

  await appendAuditLog({
    outletId: target.outletId,
    module: 'staff',
    entityId: staffId,
    action: resolvedStatus === 'inactive' ? 'deactivated' : 'reactivated',
    actor: actorName,
    target: target.name,
    summaryId:
      resolvedStatus === 'inactive'
        ? `Akun ${target.name} (${staffId}) dinonaktifkan; seluruh histori transaksi & shift tetap dipertahankan.`
        : `Akun ${target.name} (${staffId}) diaktifkan kembali.`,
    summaryEn:
      resolvedStatus === 'inactive'
        ? `Account ${target.name} (${staffId}) deactivated; transaction & shift history preserved.`
        : `Account ${target.name} (${staffId}) reactivated.`,
  }).catch(() => {});

  return {
    staff: updated,
    staffList: nextList,
    endpoint: STAFF_API_ENDPOINTS.UPDATE_STATUS,
  };
}

export async function getStaffDetailPerformance(staffId, attendanceLogs = []) {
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
  const filename = `PumpkinutFood_Rekap_Tim_Shift_${todayWib}.csv`;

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

const PERMISSION_ROLE_ACCOUNT_DEFAULTS = {
  owner: {
    role: 'owner',
    department: 'cashier',
    shiftId: 'SHIFT-FLEX',
    start: '08:00',
    end: '17:00',
    flex: true,
    shiftLabelId: 'Shift Fleksibel',
    shiftLabelEn: 'Flexible Shift',
    drawerCode: 'Semua Laci',
  },
  manager: {
    role: 'manager',
    department: 'cashier',
    shiftId: 'SHIFT-FLEX',
    start: '08:00',
    end: '17:00',
    flex: true,
    shiftLabelId: 'Shift Fleksibel',
    shiftLabelEn: 'Flexible Shift',
    drawerCode: 'Semua Laci',
  },
  supervisor: {
    role: 'supervisor',
    department: 'cashier',
    shiftId: 'SHIFT-FLEX',
    start: '08:00',
    end: '17:00',
    flex: true,
    shiftLabelId: 'Shift Fleksibel',
    shiftLabelEn: 'Flexible Shift',
    drawerCode: 'Laci #01',
  },
  cashier: {
    role: 'cashier',
    department: 'cashier',
    shiftId: 'SHIFT-MORNING',
    start: '08:00',
    end: '16:00',
    flex: false,
    shiftLabelId: 'Pagi (08:00 - 16:00)',
    shiftLabelEn: 'Morning (08:00 - 16:00)',
    drawerCode: 'Laci #01',
  },
  kitchen: {
    role: 'kitchen',
    department: 'kitchen',
    shiftId: 'SHIFT-MORNING-KITCHEN',
    start: '07:00',
    end: '15:00',
    flex: false,
    shiftLabelId: 'Pagi (07:00 - 15:00)',
    shiftLabelEn: 'Morning (07:00 - 15:00)',
    drawerCode: '-',
  },
  logistics: {
    role: 'logistics',
    department: 'logistics',
    shiftId: 'SHIFT-ONCALL',
    start: '09:00',
    end: '18:00',
    flex: true,
    shiftLabelId: 'On-Call / Pengiriman',
    shiftLabelEn: 'On-Call / Delivery',
    drawerCode: '-',
  },
};

export async function createSystemUserAccount(
  payload,
  actorName = getActiveActorName(),
  lang = 'ID',
) {
  const client = requireSupabaseClient();
  const currentStaffList = getStaffMembers();
  const allAccessUsers = getAccessControlUsers();
  const validation = validateNewUserAccount(payload, allAccessUsers, lang);
  if (!validation.isValid) {
    const firstErr = Object.values(validation.errors)[0];
    const err = new Error(firstErr || 'Data akun pengguna belum valid.');
    err.fieldErrors = validation.errors;
    throw err;
  }

  const permRole = normalizeRoleKey(payload.permissionRole || 'cashier');
  const preset =
    PERMISSION_ROLE_ACCOUNT_DEFAULTS[permRole] ||
    PERMISSION_ROLE_ACCOUNT_DEFAULTS.cashier;
  const roleMeta = buildRoleMetadata(preset.role, preset.department);
  const newId = generateNextStaffId(currentStaffList);
  const nowIso = getCurrentIsoNowWib();
  const cleanEmail = String(payload.email).trim().toLowerCase();
  const cleanName = String(payload.name).trim();
  const cleanPhone = String(payload.phone ?? '').trim();
  const cleanPosition = String(payload.position || roleMeta.roleId).trim();
  const status = payload.status === 'inactive' ? 'inactive' : 'active';
  const opStatus = status === 'inactive' ? 'inactive' : 'on_duty';
  const outletId = payload.outletId || dbState.activeOutletId || 'OUTLET-001';

  // Create Auth user + synced PostgreSQL profile securely via Supabase Edge Function
  const { data: fnData, error: fnError } = await client.functions.invoke(
    'admin-manage-users',
    {
      body: {
        action: 'create_user',
        email: cleanEmail,
        password: payload.newPassword,
        fullName: cleanName,
        roleId: permRole,
        outletId,
        status,
        position: cleanPosition,
        phone: cleanPhone,
        customPermissions:
          payload.capabilities && typeof payload.capabilities === 'object'
            ? payload.capabilities
            : {},
        mustChangeOnNextLogin: Boolean(payload.mustChangeOnNextLogin),
      },
    },
  );

  if (fnError || !fnData?.ok || !fnData?.user?.id) {
    const rawMsg =
      fnData?.error ||
      fnError?.message ||
      'Gagal membuat user melalui Edge Function admin-manage-users.';
    const isDeployMissing =
      /failed to send|not found|404|fetch|relay|edge function/i.test(String(rawMsg));
    const err = new Error(
      isDeployMissing
        ? lang === 'EN'
          ? 'Edge Function "admin-manage-users" is not deployed yet. Deploy the function to add confirmed users directly, or ask the user to register via /register.'
          : 'Edge Function "admin-manage-users" belum di-deploy ke Supabase. Deploy Edge Function terlebih dahulu untuk membuat akun langsung oleh Owner/Admin, atau arahkan staf mendaftar via halaman /register.'
        : rawMsg,
    );
    err.isEdgeFunctionMissing = isDeployMissing;
    throw err;
  }

  const authUid = fnData.user.id;
  if (fnData.profile) {
    dbState.profiles = [
      fnData.profile,
      ...(Array.isArray(dbState.profiles) ? dbState.profiles : []).filter(
        (p) => p.id !== authUid,
      ),
    ];
  }

  const statusBadgeId =
    status === 'inactive'
      ? 'Nonaktif'
      : preset.department === 'kitchen'
        ? 'Dapur Siaga'
        : preset.department === 'logistics'
          ? 'Logistik'
          : 'Bertugas';
  const statusBadgeEn =
    status === 'inactive'
      ? 'Inactive'
      : preset.department === 'kitchen'
        ? 'Kitchen Ready'
        : preset.department === 'logistics'
          ? 'Logistics'
          : 'On Duty';

  const draft = {
    id: newId,
    userId: `USER-${newId.replace(/\D/g, '') || Date.now()}`,
    authUserId: authUid,
    outletId,
    assignedOutletIds: [outletId],
    name: cleanName,
    initials: deriveInitials(cleanName),
    avatarTone: AVATAR_TONES[currentStaffList.length % AVATAR_TONES.length],
    phone: cleanPhone,
    email: cleanEmail,
    role: roleMeta.role,
    roleId: roleMeta.roleId,
    roleEn: roleMeta.roleEn,
    permissionRole: permRole,
    position: cleanPosition,
    responsibilityId:
      preset.department === 'kitchen'
        ? 'Produksi & Kualitas Dapur'
        : preset.department === 'logistics'
          ? 'Pengiriman & Inventaris'
          : 'Akses Sistem & Kasir Gerai',
    responsibilityEn: 'System & Outlet Operations',
    department: preset.department,
    status,
    operationalStatus: opStatus,
    statusBadgeId,
    statusBadgeEn,
    joinedAt: getTodayWibKey(),
    defaultShiftId: preset.shiftId,
    shiftLabelId: preset.shiftLabelId,
    shiftLabelEn: preset.shiftLabelEn,
    workDays: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
    shiftStartTime: preset.start,
    shiftEndTime: preset.end,
    isFlexibleShift: preset.flex,
    drawerCode: preset.drawerCode,
    hasHistory: false,
    lastLoginAt: null,
    metrics: buildDefaultMetricsForDepartment(preset.department),
    passwordMeta: {
      passwordConfigured: true,
      passwordSet: true,
      updatedAt: nowIso,
      mustChangeOnNextLogin: Boolean(payload.mustChangeOnNextLogin),
      requireReset: Boolean(payload.mustChangeOnNextLogin),
      updatedBy: actorName,
    },
  };

  let createdStaff = null;
  const { data: staffData, error: staffErr } = await client
    .from('staff_members')
    .insert({ ...mapStaffToDb(draft), auth_user_id: authUid })
    .select('*')
    .single();

  if (!staffErr && staffData) {
    createdStaff = mapStaffFromDb(staffData);
    dbState.staffMembers = [createdStaff, ...currentStaffList];
    await client
      .from('profiles')
      .update({ staff_id: createdStaff.id })
      .eq('id', authUid);

    if (payload.capabilities && typeof payload.capabilities === 'object') {
      await updateStaffPermissions({
        staffId: createdStaff.id,
        profileId: authUid,
        authUserId: authUid,
        staffName: cleanName,
        permissionRole: permRole,
        capabilities: payload.capabilities,
        authorizedOutlets: [outletId],
        actorName,
      }).catch(() => {});
    }
  }

  emitDataSync('staff');
  emitDataSync('permissions');

  await appendAuditLog({
    outletId,
    module: 'staff',
    entityId: createdStaff?.id || authUid,
    action: 'created',
    actor: actorName,
    target: cleanEmail,
    summaryId: `Akun pengguna ${cleanName} (${cleanEmail}) dibuat dengan role ${permRole}.`,
    summaryEn: `User account ${cleanName} (${cleanEmail}) created with role ${permRole}.`,
  }).catch(() => {});

  addSharedNotification({
    id: `notif-user-${authUid.slice(0, 8)}-${Date.now()}`,
    titleId: `Akun Pengguna Baru: ${cleanName}`,
    titleEn: `New User Account: ${cleanName}`,
    descId: `Akun email ${cleanEmail} aktif untuk login dan tercatat di database.`,
    descEn: `Account ${cleanEmail} is active for login in database.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    staff: createdStaff || { id: authUid, profileId: authUid, authUserId: authUid, name: cleanName, email: cleanEmail, permissionRole: permRole, outletId, status },
    staffList: getStaffMembers(),
    endpoint: STAFF_API_ENDPOINTS.CREATE,
  };
}

export async function updateUserBasicInfo(
  staffId,
  payload,
  actorName = getActiveActorName(),
  lang = 'ID',
) {
  const client = requireSupabaseClient();
  const currentStaffList = getStaffMembers();
  const allAccessUsers = getAccessControlUsers();
  const target = allAccessUsers.find(
    (u) => u.id === staffId || u.profileId === staffId || u.staffId === staffId,
  );
  if (!target) {
    throw new Error('Akun pengguna tidak ditemukan.');
  }

  const validation = validateBasicUserInfo(payload, allAccessUsers, target.id, lang);
  if (!validation.isValid) {
    const firstErr = Object.values(validation.errors)[0];
    const err = new Error(firstErr || 'Informasi dasar pengguna tidak valid.');
    err.fieldErrors = validation.errors;
    throw err;
  }

  const nextStatus = payload.status === 'inactive' ? 'inactive' : 'active';
  if (
    nextStatus === 'inactive' &&
    (target.permissionRole === 'owner' || target.role === 'owner')
  ) {
    throw new Error(
      'Akun Owner utama tidak dapat dinonaktifkan untuk menjaga otorisasi sistem.',
    );
  }

  const statusChanged = nextStatus !== target.status;
  const cleanName = String(payload.name).trim();
  const cleanEmail = String(payload.email).trim().toLowerCase();
  const cleanPhone = String(payload.phone ?? '').trim();
  const cleanPosition = String(payload.position || target.position || '').trim();
  const nextOutletId = payload.outletId || target.outletId || dbState.activeOutletId || 'OUTLET-001';

  const realProfileId = target.profileId || target.authUserId || null;
  const realStaffId = target.staffId || null;

  if (realProfileId) {
    const { data: profData, error: profErr } = await client
      .from('profiles')
      .update({
        full_name: cleanName,
        email: cleanEmail,
        outlet_id: nextOutletId,
        status: nextStatus,
        is_active: nextStatus !== 'inactive',
      })
      .eq('id', realProfileId)
      .select('*')
      .single();

    if (profErr) {
      throw new Error(
        formatSupabaseError(
          profErr,
          'Gagal memperbarui informasi profil pengguna di database.',
          'Failed to update user profile info in database.',
        ),
      );
    }

    if (profData) {
      dbState.profiles = (dbState.profiles || []).map((p) =>
        p.id === realProfileId ? profData : p,
      );
      if (dbState.activeUserId && realProfileId === dbState.activeUserId) {
        dbState.profile = profData;
      }
    }
  }

  let updatedStaff = null;
  if (realStaffId) {
    const staffMemberRow = currentStaffList.find((m) => m.id === realStaffId);
    let nextOpStatus = staffMemberRow?.operationalStatus || 'on_duty';
    let nextBadgeId = staffMemberRow?.statusBadgeId || 'Bertugas';
    let nextBadgeEn = staffMemberRow?.statusBadgeEn || 'On Duty';

    if (nextStatus === 'inactive') {
      nextOpStatus = 'inactive';
      nextBadgeId = 'Nonaktif';
      nextBadgeEn = 'Inactive';
    } else if (staffMemberRow?.status === 'inactive') {
      nextOpStatus = 'on_duty';
      nextBadgeId = 'Bertugas';
      nextBadgeEn = 'On Duty';
    }

    const { data, error } = await client
      .from('staff_members')
      .update({
        name: cleanName,
        initials: deriveInitials(cleanName),
        email: cleanEmail,
        phone: cleanPhone || null,
        position: cleanPosition,
        outlet_id: nextOutletId,
        status: nextStatus,
        operational_status: nextOpStatus,
        status_badge_id: nextBadgeId,
        status_badge_en: nextBadgeEn,
      })
      .eq('id', realStaffId)
      .select('*')
      .single();

    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal memperbarui informasi pengguna staf di database.',
          'Failed to update user basic info in database.',
        ),
      );
    }

    updatedStaff = mapStaffFromDb(data);
    dbState.staffMembers = currentStaffList.map((m) =>
      m.id === realStaffId ? updatedStaff : m,
    );
  }

  emitDataSync('staff');
  emitDataSync('permissions');

  await appendAuditLog({
    outletId: nextOutletId,
    module: 'staff',
    entityId: realStaffId || realProfileId,
    action: statusChanged
      ? nextStatus === 'inactive'
        ? 'deactivated'
        : 'reactivated'
      : 'updated',
    actor: actorName,
    target: cleanEmail,
    summaryId: `Informasi dasar akun ${cleanName} (${cleanEmail}) diperbarui.`,
    summaryEn: `Basic account info updated for ${cleanName} (${cleanEmail}).`,
  }).catch(() => {});

  await recordAccessAuditLog({
    actorName,
    targetUserId: realProfileId,
    entityId: realStaffId || realProfileId,
    targetLabel: `${cleanName} (${cleanEmail})`,
    category: statusChanged ? 'status' : 'user',
    action: statusChanged ? (nextStatus === 'inactive' ? 'deactivated' : 'reactivated') : 'user_updated',
    summaryId: statusChanged
      ? nextStatus === 'inactive'
        ? `Akun ${cleanName} (${cleanEmail}) dinonaktifkan.`
        : `Akun ${cleanName} (${cleanEmail}) diaktifkan kembali.`
      : `Informasi dasar akun ${cleanName} (${cleanEmail}) diperbarui.`,
    summaryEn: statusChanged
      ? nextStatus === 'inactive'
        ? `Account ${cleanName} (${cleanEmail}) deactivated.`
        : `Account ${cleanName} (${cleanEmail}) reactivated.`
      : `Basic account info updated for ${cleanName} (${cleanEmail}).`,
  }).catch(() => {});

  return {
    staff: updatedStaff || { ...target, name: cleanName, email: cleanEmail, status: nextStatus, outletId: nextOutletId },
    staffList: getStaffMembers(),
    endpoint: STAFF_API_ENDPOINTS.UPDATE,
  };
}

export function syncStaffPermissionRole(staffId, permissionRole) {
  const currentList = getStaffMembers();
  let changed = false;
  const nextList = currentList.map((member) => {
    if (member.id !== staffId) return member;
    if (member.permissionRole === permissionRole) return member;
    changed = true;
    return {
      ...member,
      permissionRole,
      updatedAt: getCurrentIsoNowWib(),
    };
  });
  if (changed) {
    dbState.staffMembers = nextList;
    emitDataSync('staff');
    if (supabase && dbState.activeUserId) {
      void supabase
        .from('staff_members')
        .update({ permission_role: permissionRole })
        .eq('id', staffId);
    }
  }
  return nextList;
}

export function recordStaffLastLogin(staffId) {
  if (!staffId) return null;
  const currentList = getStaffMembers();
  const nowIso = getCurrentIsoNowWib();
  let updatedMember = null;
  const nextList = currentList.map((member) => {
    if (member.id !== staffId) return member;
    updatedMember = { ...member, lastLoginAt: nowIso };
    return updatedMember;
  });
  if (updatedMember) {
    dbState.staffMembers = nextList;
    emitDataSync('staff');
    if (supabase && dbState.activeUserId) {
      void supabase
        .from('staff_members')
        .update({ last_login_at: nowIso })
        .eq('id', staffId);
    }
  }
  return updatedMember;
}
