import {
  INITIAL_ROLE_PERMISSIONS,
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
  STAFF_ROLES,
} from '../constants/staffData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validatePasswordChange } from '../utils/userAccessValidation';

export const PERMISSION_API_ENDPOINTS = {
  GET_PERMISSIONS: '/api/v1/permissions',
  GET_ROLES: '/api/v1/roles',
  UPDATE_STAFF_PERMISSIONS: '/api/v1/staff/:id/permissions',
  UPDATE_USER_PASSWORD: '/api/v1/users/:id/password',
};

const ROLE_MATRIX_STORAGE_KEY = 'pumpkinut_role_permissions_v1';
const STAFF_OVERRIDES_STORAGE_KEY = 'pumpkinut_staff_permission_overrides_v1';
const PASSWORD_METADATA_STORAGE_KEY = 'pumpkinut_user_password_metadata_v1';
const PERMISSION_AUDIT_STORAGE_KEY = 'pumpkinut_permission_audit_v1';

// Volatile memory digest store for session password checks; raw secrets never enter localStorage.
const sessionPasswordDigestStore = new Map();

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
  const overrides = getStaffPermissionOverrides();
  const overrideRole = overrides[staffMember.id]?.permissionRole;
  if (overrideRole) return overrideRole;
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

export function hasCustomPermissionOverrides(staffMember) {
  const matrix = getRolePermissionsMatrix();
  const permRole = resolvePermissionRoleForStaff(staffMember);
  const roleDefaults = matrix[permRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const effective = getStaffEffectivePermissions(staffMember);
  let addedCount = 0;
  let removedCount = 0;

  for (const cap of PERMISSION_CAPABILITIES) {
    const isEnabled = Boolean(effective[cap.id]);
    const isDefault = Boolean(roleDefaults[cap.id]);
    if (isEnabled && !isDefault) addedCount += 1;
    else if (!isEnabled && isDefault) removedCount += 1;
  }

  const diffCount = addedCount + removedCount;
  return {
    isCustom: diffCount > 0,
    addedCount,
    removedCount,
    diffCount,
    roleDefaults,
  };
}

export function getStaffAuthorizedOutlets() {
  return ['OUTLET-001'];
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
  if (Array.isArray(list) && list.length > 0) {
    return list.map((item) => ({
      category: 'permission',
      ...item,
    }));
  }
  const seed = [
    {
      id: 'AUD-PERM-001',
      category: 'role',
      actor: 'Arif Yuridul Firdaus',
      target: 'Owner & Email Auth Policy',
      summaryId: 'Kebijakan RBAC & autentikasi akun email aktif (v2.4 SOP).',
      summaryEn: 'RBAC & email account authentication policy active (v2.4 SOP).',
      at: '2026-11-19T05:30:00+07:00',
    },
  ];
  writeJsonStorage(PERMISSION_AUDIT_STORAGE_KEY, seed);
  return seed;
}

function appendPermissionAudit({
  actor,
  target,
  category = 'permission',
  summaryId,
  summaryEn,
}) {
  const existing = getPermissionAuditLogs();
  const entry = {
    id: `AUD-PERM-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    category,
    actor: actor || 'Arif Yuridul Firdaus',
    target,
    summaryId,
    summaryEn,
    at: getCurrentIsoNowWib(),
  };
  const next = [entry, ...existing].slice(0, 60);
  writeJsonStorage(PERMISSION_AUDIT_STORAGE_KEY, next);
  return next;
}

export function logUserAccessAudit({
  actor,
  target,
  category = 'user',
  summaryId,
  summaryEn,
}) {
  return appendPermissionAudit({ actor, target, category, summaryId, summaryEn });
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
    category: 'role',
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
  const matrix = getRolePermissionsMatrix();
  const roleBase = matrix[permissionRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const normalizedCaps = {};

  for (const cap of PERMISSION_CAPABILITIES) {
    normalizedCaps[cap.id] = Boolean(capabilities?.[cap.id]);
  }
  if (permissionRole === 'owner') {
    normalizedCaps.view = true;
    normalizedCaps.staff_management = true;
  }

  const matchesRoleDefault = PERMISSION_CAPABILITIES.every(
    (cap) => Boolean(normalizedCaps[cap.id]) === Boolean(roleBase[cap.id]),
  );

  const overrides = getStaffPermissionOverrides();
  const nextOverrides = {
    ...overrides,
    [staffId]: {
      permissionRole,
      capabilities: matchesRoleDefault ? {} : normalizedCaps,
      authorizedOutlets: Array.isArray(authorizedOutlets)
        ? authorizedOutlets
        : ['OUTLET-001'],
      updatedAt: getCurrentIsoNowWib(),
    },
  };
  writeJsonStorage(STAFF_OVERRIDES_STORAGE_KEY, nextOverrides);

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === permissionRole);
  appendPermissionAudit({
    actor: actorName,
    target: `${staffName} (${staffId})`,
    category: 'permission',
    summaryId: `Role (${roleInfo?.labelId || permissionRole}) & izin spesifik ${staffName} diperbarui.`,
    summaryEn: `Role (${roleInfo?.labelEn || permissionRole}) & permissions updated for ${staffName}.`,
  });

  return {
    overrides: nextOverrides,
    endpoint: PERMISSION_API_ENDPOINTS.UPDATE_STAFF_PERMISSIONS,
  };
}

export async function resetStaffPermissionsToRoleDefault(
  staffId,
  staffName,
  permissionRole,
  actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 140));
  const overrides = getStaffPermissionOverrides();
  const resolvedRole =
    permissionRole || overrides[staffId]?.permissionRole || 'cashier';

  const nextOverrides = {
    ...overrides,
    [staffId]: {
      permissionRole: resolvedRole,
      capabilities: {},
      authorizedOutlets: overrides[staffId]?.authorizedOutlets || ['OUTLET-001'],
      updatedAt: getCurrentIsoNowWib(),
    },
  };
  writeJsonStorage(STAFF_OVERRIDES_STORAGE_KEY, nextOverrides);

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === resolvedRole);
  appendPermissionAudit({
    actor: actorName,
    target: `${staffName} (${staffId})`,
    category: 'permission',
    summaryId: `Izin ${staffName} dikembalikan ke default role "${roleInfo?.labelId || resolvedRole}".`,
    summaryEn: `Permissions for ${staffName} reset to "${roleInfo?.labelEn || resolvedRole}" role defaults.`,
  });

  return {
    overrides: nextOverrides,
    permissionRole: resolvedRole,
  };
}

export function getPasswordMetadataMap() {
  const stored = readJsonStorage(PASSWORD_METADATA_STORAGE_KEY, {});
  return stored && typeof stored === 'object' ? stored : {};
}

export function getUserPasswordPolicyState(staffMember) {
  const metaMap = getPasswordMetadataMap();
  const entry = metaMap[staffMember?.id];
  return {
    passwordConfigured: Boolean(
      entry?.passwordConfigured ?? Boolean(staffMember?.email),
    ),
    hasSessionDigest: Boolean(
      staffMember?.id && sessionPasswordDigestStore.has(staffMember.id),
    ),
    updatedAt: entry?.updatedAt || null,
    mustChangeOnNextLogin: Boolean(entry?.mustChangeOnNextLogin),
    updatedBy: entry?.updatedBy || null,
    strengthLevel: entry?.strengthLevel || null,
  };
}

export async function updateUserPassword({
  staffId,
  staffName,
  email,
  newPassword,
  confirmPassword,
  mustChangeOnNextLogin = false,
  actorName,
  lang = 'ID',
}) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const validation = validatePasswordChange(
    { newPassword, confirmPassword },
    lang,
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Password baru tidak memenuhi syarat.');
  }

  const salt = `${staffId}-pwd-${Date.now()}`;
  const digest = await computeOneWayDigest(newPassword, salt);
  // Raw passwords never enter localStorage; store one-way digest only in volatile memory.
  sessionPasswordDigestStore.set(staffId, { salt, digest });

  const nowIso = getCurrentIsoNowWib();
  const actor = actorName || 'Arif Yuridul Firdaus';
  const metaMap = getPasswordMetadataMap();
  const nextMeta = {
    ...metaMap,
    [staffId]: {
      passwordConfigured: true,
      updatedAt: nowIso,
      mustChangeOnNextLogin: Boolean(mustChangeOnNextLogin),
      updatedBy: actor,
      strengthLevel: validation.strength.level,
    },
  };
  writeJsonStorage(PASSWORD_METADATA_STORAGE_KEY, nextMeta);

  appendPermissionAudit({
    actor,
    target: `${staffName} (${email || staffId})`,
    category: 'password',
    summaryId: `Password akun login ${staffName} diperbarui (hash SHA-256 sesi aktif).`,
    summaryEn: `Login password updated for ${staffName} (active session SHA-256 hash).`,
  });

  return {
    passwordConfigured: true,
    hasSessionDigest: true,
    updatedAt: nowIso,
    mustChangeOnNextLogin: Boolean(mustChangeOnNextLogin),
    strengthLevel: validation.strength.level,
    endpoint: PERMISSION_API_ENDPOINTS.UPDATE_USER_PASSWORD,
  };
}

export async function verifyUserLoginCredentials({
  email = '',
  password = '',
  staffList = [],
} = {}) {
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const rawPassword = String(password ?? '');

  if (!cleanEmail || !rawPassword.trim()) {
    return {
      ok: false,
      reason: 'empty_fields',
      messageId: 'Email dan kata sandi wajib diisi.',
      messageEn: 'Email and password are required.',
    };
  }

  const matchedUser = staffList.find(
    (item) => String(item.email || '').trim().toLowerCase() === cleanEmail,
  );

  if (!matchedUser) {
    return { ok: true, user: null };
  }

  if (matchedUser.status === 'inactive') {
    return {
      ok: false,
      user: matchedUser,
      reason: 'inactive',
      messageId:
        'Akun pengguna ini sedang dinonaktifkan. Hubungi Owner atau Admin untuk mengaktifkan kembali.',
      messageEn:
        'This user account is currently deactivated. Contact your Owner or Admin to reactivate it.',
    };
  }

  const sessionDigest = sessionPasswordDigestStore.get(matchedUser.id);
  if (sessionDigest) {
    const attemptDigest = await computeOneWayDigest(rawPassword, sessionDigest.salt);
    if (attemptDigest !== sessionDigest.digest) {
      return {
        ok: false,
        user: matchedUser,
        reason: 'invalid_password',
        messageId:
          'Kata sandi tidak sesuai dengan password terbaru akun ini.',
        messageEn:
          'Password does not match the updated credential for this account.',
      };
    }
  }

  return { ok: true, user: matchedUser };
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
