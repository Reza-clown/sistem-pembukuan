import {
  INITIAL_ROLE_PERMISSIONS,
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
  STAFF_ROLES,
} from '../constants/staffData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';

export const PERMISSION_API_ENDPOINTS = {
  GET_PERMISSIONS: '/api/v1/permissions',
  GET_ROLES: '/api/v1/roles',
  UPDATE_STAFF_PERMISSIONS: '/api/v1/staff/:id/permissions',
  VERIFY_PIN: '/api/v1/staff/:id/verify-pin',
};

const ROLE_MATRIX_STORAGE_KEY = 'pumpkinut_role_permissions_v1';
const STAFF_OVERRIDES_STORAGE_KEY = 'pumpkinut_staff_permission_overrides_v1';
const PIN_METADATA_STORAGE_KEY = 'pumpkinut_staff_pin_metadata_v1';
const PERMISSION_AUDIT_STORAGE_KEY = 'pumpkinut_permission_audit_v1';

// In-memory only digest map for session PIN verification demo; secrets are never persisted to localStorage.
const sessionPinDigestStore = new Map();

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

async function computeOneWayDigest(pinString, salt) {
  const material = `${salt}:${String(pinString)}`;
  if (window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(material);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic one-way FNV-1a mix for restricted contexts without crypto.subtle.
  let h1 = 0x811c9dc5;
  for (let i = 0; i < material.length; i += 1) {
    h1 ^= material.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fnv_${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getRolePermissionsMatrix() {
  const stored = readJsonStorage(ROLE_MATRIX_STORAGE_KEY, null);
  if (!stored || typeof stored !== 'object') {
    writeJsonStorage(ROLE_MATRIX_STORAGE_KEY, INITIAL_ROLE_PERMISSIONS);
    return INITIAL_ROLE_PERMISSIONS;
  }
  return { ...INITIAL_ROLE_PERMISSIONS, ...stored };
}

export function getStaffPermissionOverrides() {
  const stored = readJsonStorage(STAFF_OVERRIDES_STORAGE_KEY, {});
  return stored && typeof stored === 'object' ? stored : {};
}

export function resolvePermissionRoleForStaff(staffMember) {
  if (!staffMember) return 'cashier';
  if (staffMember.permissionRole) return staffMember.permissionRole;
  const roleMeta = STAFF_ROLES.find((r) => r.id === staffMember.role);
  return roleMeta ? roleMeta.permissionRole : 'cashier';
}

export function getStaffEffectivePermissions(staffMember) {
  if (!staffMember) {
    return { ...INITIAL_ROLE_PERMISSIONS.cashier };
  }
  const matrix = getRolePermissionsMatrix();
  const overrides = getStaffPermissionOverrides();
  const permRole = resolvePermissionRoleForStaff(staffMember);
  const roleBase = matrix[permRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const staffOverride = overrides[staffMember.id]?.capabilities || {};
  return { ...roleBase, ...staffOverride };
}

export function getStaffAuthorizedOutlets(staffMember) {
  if (!staffMember) return ['OUTLET-001'];
  const overrides = getStaffPermissionOverrides();
  if (Array.isArray(overrides[staffMember.id]?.authorizedOutlets)) {
    return overrides[staffMember.id].authorizedOutlets;
  }
  if (Array.isArray(staffMember.assignedOutletIds) && staffMember.assignedOutletIds.length > 0) {
    return staffMember.assignedOutletIds;
  }
  return [staffMember.outletId || 'OUTLET-001'];
}

export function hasStaffCapability(staffMember, capability, outletId = null) {
  const perms = getStaffEffectivePermissions(staffMember);
  if (!perms[capability]) return false;
  if (outletId && outletId !== 'all') {
    const allowedOutlets = getStaffAuthorizedOutlets(staffMember);
    return allowedOutlets.includes(outletId);
  }
  return true;
}

export function assertPermission(actorStaff, capability, outletId = null) {
  if (!hasStaffCapability(actorStaff, capability, outletId)) {
    throw new Error(
      `Akses ditolak: peran Anda tidak memiliki izin "${capability}" untuk gerai ini.`,
    );
  }
}

export function getPermissionAuditLogs() {
  const list = readJsonStorage(PERMISSION_AUDIT_STORAGE_KEY, null);
  if (Array.isArray(list) && list.length > 0) return list;
  const seed = [
    {
      id: 'AUD-PERM-001',
      actor: 'Arif Yuridul Firdaus',
      target: 'Owner & Cashier Policy',
      summaryId: 'Matriks izin PIN Kasir & serah terima laci aktif (v2.4 SOP).',
      summaryEn: 'Cashier PIN & drawer handover permission policy active (v2.4 SOP).',
      at: '2026-11-19T05:30:00+07:00',
    },
  ];
  writeJsonStorage(PERMISSION_AUDIT_STORAGE_KEY, seed);
  return seed;
}

function appendPermissionAudit({ actor, target, summaryId, summaryEn }) {
  const existing = getPermissionAuditLogs();
  const entry = {
    id: `AUD-PERM-${Date.now()}`,
    actor: actor || 'Arif Yuridul Firdaus',
    target,
    summaryId,
    summaryEn,
    at: getCurrentIsoNowWib(),
  };
  const next = [entry, ...existing].slice(0, 40);
  writeJsonStorage(PERMISSION_AUDIT_STORAGE_KEY, next);
  return next;
}

export async function updateRolePermissionMatrix(roleId, capabilitiesPatch, actorName) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const current = getRolePermissionsMatrix();
  const existingRole = current[roleId];
  if (!existingRole) {
    throw new Error('Role akses tidak ditemukan.');
  }
  const updated = {
    ...current,
    [roleId]: { ...existingRole, ...capabilitiesPatch },
  };
  writeJsonStorage(ROLE_MATRIX_STORAGE_KEY, updated);

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === roleId);
  appendPermissionAudit({
    actor: actorName,
    target: roleInfo?.labelId || roleId,
    summaryId: `Izin default role "${roleInfo?.labelId || roleId}" diperbarui.`,
    summaryEn: `Default permissions updated for role "${roleInfo?.labelEn || roleId}".`,
  });

  return {
    matrix: updated,
    endpoint: PERMISSION_API_ENDPOINTS.GET_ROLES,
  };
}

export async function updateStaffPermissions({
  staffId,
  staffName,
  permissionRole,
  capabilities,
  authorizedOutlets,
  actorName,
}) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const overrides = getStaffPermissionOverrides();
  const nextOverrides = {
    ...overrides,
    [staffId]: {
      permissionRole,
      capabilities: { ...(capabilities || {}) },
      authorizedOutlets: Array.isArray(authorizedOutlets)
        ? authorizedOutlets
        : ['OUTLET-001'],
      updatedAt: getCurrentIsoNowWib(),
    },
  };
  writeJsonStorage(STAFF_OVERRIDES_STORAGE_KEY, nextOverrides);

  appendPermissionAudit({
    actor: actorName,
    target: `${staffName} (${staffId})`,
    summaryId: `Hak akses & batas gerai untuk ${staffName} diperbarui (Role: ${permissionRole}).`,
    summaryEn: `Access permissions and outlet scope updated for ${staffName} (Role: ${permissionRole}).`,
  });

  return {
    overrides: nextOverrides,
    endpoint: PERMISSION_API_ENDPOINTS.UPDATE_STAFF_PERMISSIONS,
  };
}

export function getPinMetadataMap() {
  const stored = readJsonStorage(PIN_METADATA_STORAGE_KEY, {});
  return stored && typeof stored === 'object' ? stored : {};
}

export function getStaffPinPolicyState(staffMember) {
  const metaMap = getPinMetadataMap();
  const entry = metaMap[staffMember?.id];
  const now = Date.now();
  const lockedUntilMs = entry?.lockedUntil ? new Date(entry.lockedUntil).getTime() : 0;
  const isLocked = lockedUntilMs > now;

  return {
    pinConfigured: Boolean(entry?.pinConfigured ?? staffMember?.pinConfigured),
    updatedAt: entry?.updatedAt || null,
    failedAttempts: Number(entry?.failedAttempts || 0),
    isLocked,
    lockedUntil: isLocked ? entry.lockedUntil : null,
  };
}

export async function setStaffPinHash(staffId, staffName, rawPin, actorName) {
  const cleanPin = String(rawPin ?? '').trim();
  if (!/^\d{4,6}$/.test(cleanPin)) {
    throw new Error('PIN kasir harus berupa 4 hingga 6 digit angka.');
  }

  const salt = `${staffId}-${Date.now()}`;
  const digest = await computeOneWayDigest(cleanPin, salt);
  // Store digest only in volatile memory for demo session verification; never write PIN to localStorage.
  sessionPinDigestStore.set(staffId, { salt, digest });

  const metaMap = getPinMetadataMap();
  const nextMeta = {
    ...metaMap,
    [staffId]: {
      pinConfigured: true,
      updatedAt: getCurrentIsoNowWib(),
      failedAttempts: 0,
      lockedUntil: null,
    },
  };
  writeJsonStorage(PIN_METADATA_STORAGE_KEY, nextMeta);

  appendPermissionAudit({
    actor: actorName,
    target: `${staffName} (${staffId})`,
    summaryId: `PIN kasir untuk ${staffName} diperbarui (disimpan sebagai hash satu arah).`,
    summaryEn: `Cashier PIN rotated for ${staffName} (stored as one-way hash).`,
  });

  return { pinConfigured: true, updatedAt: nextMeta[staffId].updatedAt };
}

export async function verifyCashierPin(staffId, staffName, rawPinAttempt) {
  const cleanAttempt = String(rawPinAttempt ?? '').trim();
  if (!/^\d{4,6}$/.test(cleanAttempt)) {
    throw new Error('Masukkan 4 hingga 6 digit PIN angka.');
  }

  const metaMap = getPinMetadataMap();
  const currentMeta = metaMap[staffId] || {
    pinConfigured: false,
    failedAttempts: 0,
    lockedUntil: null,
  };

  if (currentMeta.lockedUntil) {
    const lockTime = new Date(currentMeta.lockedUntil).getTime();
    if (lockTime > Date.now()) {
      throw new Error(
        'Percobaan PIN dikunci sementara (3x gagal). Tunggu 15 menit atau hubungi Owner.',
      );
    }
  }

  const sessionDigest = sessionPinDigestStore.get(staffId);
  if (!sessionDigest) {
    throw new Error(
      'Verifikasi PIN membutuhkan hash backend aktif atau rotasi PIN baru pada sesi ini.',
    );
  }

  const attemptDigest = await computeOneWayDigest(cleanAttempt, sessionDigest.salt);
  if (attemptDigest !== sessionDigest.digest) {
    const nextFailed = Number(currentMeta.failedAttempts || 0) + 1;
    const isLocked = nextFailed >= 3;
    const lockedUntil = isLocked
      ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
      : null;

    const updatedMeta = {
      ...metaMap,
      [staffId]: {
        ...currentMeta,
        failedAttempts: nextFailed,
        lockedUntil,
      },
    };
    writeJsonStorage(PIN_METADATA_STORAGE_KEY, updatedMeta);

    if (isLocked) {
      appendPermissionAudit({
        actor: 'Sistem Keamanan PIN',
        target: `${staffName} (${staffId})`,
        summaryId: `Akses PIN ${staffName} dikunci 15 menit setelah 3 kali percobaan gagal.`,
        summaryEn: `PIN locked for 15 minutes for ${staffName} after 3 failed attempts.`,
      });
    }

    throw new Error(
      isLocked
        ? 'PIN salah 3 kali. Verifikasi PIN dikunci sementara selama 15 menit.'
        : `PIN tidak sesuai. Sisa percobaan: ${3 - nextFailed}.`,
    );
  }

  const resetMeta = {
    ...metaMap,
    [staffId]: {
      ...currentMeta,
      pinConfigured: true,
      failedAttempts: 0,
      lockedUntil: null,
    },
  };
  writeJsonStorage(PIN_METADATA_STORAGE_KEY, resetMeta);
  return { verified: true, endpoint: PERMISSION_API_ENDPOINTS.VERIFY_PIN };
}

export async function fetchPermissionCatalog() {
  await new Promise((resolve) => setTimeout(resolve, 120));
  return {
    roles: PERMISSION_ROLES,
    capabilities: PERMISSION_CAPABILITIES,
    matrix: getRolePermissionsMatrix(),
    overrides: getStaffPermissionOverrides(),
    auditLogs: getPermissionAuditLogs(),
    endpoint: PERMISSION_API_ENDPOINTS.GET_PERMISSIONS,
  };
}
