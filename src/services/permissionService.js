import {
  INITIAL_ROLE_PERMISSIONS,
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
  STAFF_ROLES,
} from '../constants/staffData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import { mapRoleFromDb } from '../lib/supabaseMappers';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validatePasswordChange } from '../utils/userAccessValidation';

export const PERMISSION_API_ENDPOINTS = {
  GET_PERMISSIONS: '/api/v1/permissions',
  GET_ROLES: '/api/v1/roles',
  UPDATE_STAFF_PERMISSIONS: '/api/v1/staff/:id/permissions',
  UPDATE_USER_PASSWORD: '/api/v1/users/:id/password',
};

const sessionPasswordDigestStore = new Map();

export function getRolePermissionsMatrix() {
  const matrix =
    dbState.rolePermissionsMatrix && typeof dbState.rolePermissionsMatrix === 'object'
      ? dbState.rolePermissionsMatrix
      : {};
  return { ...INITIAL_ROLE_PERMISSIONS, ...matrix };
}

export function getStaffPermissionOverrides() {
  return dbState.staffPermissionsMap && typeof dbState.staffPermissionsMap === 'object'
    ? dbState.staffPermissionsMap
    : {};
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

export function getStaffAuthorizedOutlets(staffMember = null) {
  const overrides = getStaffPermissionOverrides();
  const fromOverride = staffMember?.id ? overrides[staffMember.id]?.authorizedOutlets : null;
  if (Array.isArray(fromOverride) && fromOverride.length > 0) {
    return fromOverride;
  }
  if (Array.isArray(staffMember?.assignedOutletIds) && staffMember.assignedOutletIds.length > 0) {
    return staffMember.assignedOutletIds;
  }
  return [dbState.activeOutletId || 'OUTLET-001'];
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
  return getAuditLogsByModule('permission', 80).map((entry) => ({
    id: entry.id,
    category: entry.category || 'permission',
    actor: entry.actor,
    target: entry.target,
    summaryId: entry.summaryId,
    summaryEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));
}

export function logUserAccessAudit({
  actor,
  target,
  category = 'user',
  summaryId,
  summaryEn,
}) {
  void appendAuditLog({
    module: 'permission',
    category,
    action: category,
    actor: actor || dbState.profile?.full_name || 'Arif Yuridul Firdaus',
    target,
    summaryId,
    summaryEn,
  }).catch(() => {});
  return getPermissionAuditLogs();
}

export async function updateRolePermissionMatrix(roleId, capabilitiesPatch, actorName) {
  const client = requireSupabaseClient();
  const current = getRolePermissionsMatrix();
  const existingRole = current[roleId];
  if (!existingRole) {
    throw new Error('Role akses tidak ditemukan.');
  }

  const nextCapabilities = { ...existingRole, ...capabilitiesPatch };
  const { error } = await client
    .from('roles')
    .update({ capabilities: nextCapabilities })
    .eq('id', roleId);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui matriks izin role di database.',
        'Failed to update role permission matrix in database.',
      ),
    );
  }

  const updated = {
    ...current,
    [roleId]: nextCapabilities,
  };
  dbState.rolePermissionsMatrix = updated;
  emitDataSync('permissions');

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === roleId);
  await appendAuditLog({
    module: 'permission',
    entityId: roleId,
    category: 'role',
    action: 'role_updated',
    actor: actorName || dbState.profile?.full_name || 'Arif Yuridul Firdaus',
    target: roleInfo?.labelId || roleId,
    summaryId: `Izin default role "${roleInfo?.labelId || roleId}" diperbarui.`,
    summaryEn: `Default permissions updated for role "${roleInfo?.labelEn || roleId}".`,
  }).catch(() => {});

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
  const client = requireSupabaseClient();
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

  const outletList = Array.isArray(authorizedOutlets) && authorizedOutlets.length > 0
    ? authorizedOutlets
    : [dbState.activeOutletId || 'OUTLET-001'];
  const effectiveCapabilities = matchesRoleDefault ? {} : normalizedCaps;

  const { data, error } = await client
    .from('staff_permissions')
    .upsert(
      {
        staff_id: staffId,
        outlet_id: outletList[0] || 'OUTLET-001',
        permission_role: permissionRole,
        capabilities: effectiveCapabilities,
        authorized_outlets: outletList,
      },
      { onConflict: 'staff_id' },
    )
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan hak akses staf ke database.',
        'Failed to save staff permissions to database.',
      ),
    );
  }

  // Keep staff_members.permission_role and linked profiles.role_id synchronized
  const staffTarget = (dbState.staffMembers || []).find((m) => m.id === staffId);
  await client
    .from('staff_members')
    .update({ permission_role: permissionRole })
    .eq('id', staffId);

  if (staffTarget?.authUserId) {
    await client
      .from('profiles')
      .update({
        role_id: permissionRole,
        custom_permissions: effectiveCapabilities,
      })
      .eq('id', staffTarget.authUserId);
  }

  const nextOverrides = {
    ...getStaffPermissionOverrides(),
    [staffId]: {
      permissionRole: data.permission_role,
      capabilities: data.capabilities || {},
      authorizedOutlets: Array.isArray(data.authorized_outlets)
        ? data.authorized_outlets
        : outletList,
      updatedAt: data.updated_at || getCurrentIsoNowWib(),
    },
  };
  dbState.staffPermissionsMap = nextOverrides;
  dbState.staffMembers = (dbState.staffMembers || []).map((m) =>
    m.id === staffId ? { ...m, permissionRole } : m,
  );
  emitDataSync('permissions');

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === permissionRole);
  await appendAuditLog({
    module: 'permission',
    entityId: staffId,
    category: 'permission',
    action: 'staff_permission_updated',
    actor: actorName || dbState.profile?.full_name || 'Arif Yuridul Firdaus',
    target: `${staffName} (${staffId})`,
    summaryId: `Role (${roleInfo?.labelId || permissionRole}) & izin spesifik ${staffName} diperbarui.`,
    summaryEn: `Role (${roleInfo?.labelEn || permissionRole}) & permissions updated for ${staffName}.`,
  }).catch(() => {});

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
  const client = requireSupabaseClient();
  const overrides = getStaffPermissionOverrides();
  const resolvedRole =
    permissionRole || overrides[staffId]?.permissionRole || 'cashier';
  const outletList = overrides[staffId]?.authorizedOutlets || [dbState.activeOutletId || 'OUTLET-001'];

  const { data, error } = await client
    .from('staff_permissions')
    .upsert(
      {
        staff_id: staffId,
        outlet_id: outletList[0] || 'OUTLET-001',
        permission_role: resolvedRole,
        capabilities: {},
        authorized_outlets: outletList,
      },
      { onConflict: 'staff_id' },
    )
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mereset hak akses staf ke default role di database.',
        'Failed to reset staff permissions in database.',
      ),
    );
  }

  const nextOverrides = {
    ...overrides,
    [staffId]: {
      permissionRole: resolvedRole,
      capabilities: {},
      authorizedOutlets: outletList,
      updatedAt: data.updated_at || getCurrentIsoNowWib(),
    },
  };
  dbState.staffPermissionsMap = nextOverrides;
  emitDataSync('permissions');

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === resolvedRole);
  await appendAuditLog({
    module: 'permission',
    entityId: staffId,
    category: 'permission',
    action: 'permission_reset',
    actor: actorName || dbState.profile?.full_name || 'Arif Yuridul Firdaus',
    target: `${staffName} (${staffId})`,
    summaryId: `Izin ${staffName} dikembalikan ke default role "${roleInfo?.labelId || resolvedRole}".`,
    summaryEn: `Permissions for ${staffName} reset to "${roleInfo?.labelEn || resolvedRole}" role defaults.`,
  }).catch(() => {});

  return {
    overrides: nextOverrides,
    permissionRole: resolvedRole,
  };
}

export function getPasswordMetadataMap() {
  const map = {};
  for (const member of dbState.staffMembers || []) {
    if (member.passwordMeta && typeof member.passwordMeta === 'object') {
      map[member.id] = member.passwordMeta;
    }
  }
  return map;
}

export function getUserPasswordPolicyState(staffMember) {
  const metaMap = getPasswordMetadataMap();
  const entry = metaMap[staffMember?.id];
  return {
    passwordConfigured: Boolean(
      entry?.passwordConfigured ?? entry?.passwordSet ?? Boolean(staffMember?.email),
    ),
    hasSessionDigest: Boolean(
      (staffMember?.id && sessionPasswordDigestStore.has(staffMember.id)) ||
        entry?.passwordConfigured,
    ),
    updatedAt: entry?.updatedAt || null,
    mustChangeOnNextLogin: Boolean(entry?.mustChangeOnNextLogin ?? entry?.requireReset),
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
  const client = requireSupabaseClient();
  const validation = validatePasswordChange(
    { newPassword, confirmPassword },
    lang,
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Password baru tidak memenuhi syarat.');
  }

  const targetStaff = (dbState.staffMembers || []).find((m) => m.id === staffId);
  const isSelf =
    Boolean(dbState.activeUserId) &&
    ((targetStaff?.authUserId && targetStaff.authUserId === dbState.activeUserId) ||
      (email &&
        dbState.profile?.email &&
        String(email).trim().toLowerCase() ===
          String(dbState.profile.email).trim().toLowerCase()));

  if (isSelf) {
    const { error: authErr } = await client.auth.updateUser({
      password: newPassword,
    });
    if (authErr) {
      throw new Error(
        formatSupabaseError(
          authErr,
          'Gagal memperbarui kata sandi akun di Supabase Auth.',
          'Failed to update password in Supabase Auth.',
        ),
      );
    }
  }

  const nowIso = getCurrentIsoNowWib();
  const actor = actorName || dbState.profile?.full_name || 'Arif Yuridul Firdaus';
  const nextPasswordMeta = {
    passwordConfigured: true,
    passwordSet: true,
    updatedAt: nowIso,
    mustChangeOnNextLogin: Boolean(mustChangeOnNextLogin),
    requireReset: Boolean(mustChangeOnNextLogin),
    updatedBy: actor,
    strengthLevel: validation.strength.level,
  };

  const { error: dbErr } = await client
    .from('staff_members')
    .update({ password_meta: nextPasswordMeta })
    .eq('id', staffId);

  if (dbErr) {
    throw new Error(
      formatSupabaseError(
        dbErr,
        'Gagal menyimpan metadata keamanan password ke database.',
        'Failed to save password security metadata to database.',
      ),
    );
  }

  dbState.staffMembers = (dbState.staffMembers || []).map((m) =>
    m.id === staffId ? { ...m, passwordMeta: nextPasswordMeta } : m,
  );
  emitDataSync('permissions');

  await appendAuditLog({
    module: 'permission',
    entityId: staffId,
    category: 'password',
    action: 'password_updated',
    actor,
    target: `${staffName} (${email || staffId})`,
    summaryId: isSelf
      ? `Password akun ${staffName} diperbarui langsung di Supabase Auth.`
      : `Kebijakan password ${staffName} diperbarui di database (ubah password user lain via email reset / Dashboard Auth).`,
    summaryEn: isSelf
      ? `Password updated in Supabase Auth for ${staffName}.`
      : `Password policy updated for ${staffName} (admin password reset via reset email / Dashboard Auth).`,
  }).catch(() => {});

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
} = {}) {
  const client = requireSupabaseClient();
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

  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password: rawPassword,
  });

  if (error || !data?.user) {
    return {
      ok: false,
      reason: 'invalid_password',
      messageId: 'Email atau kata sandi tidak cocok.',
      messageEn: 'Email or password does not match.',
    };
  }

  return { ok: true, user: data.user };
}

export async function fetchPermissionCatalog() {
  const client = requireSupabaseClient();
  const [rolesRes, permRes, auditRes] = await Promise.all([
    client.from('roles').select('*').order('id', { ascending: true }),
    client.from('staff_permissions').select('*'),
    client
      .from('audit_logs')
      .select('*')
      .eq('module', 'permission')
      .order('created_at', { ascending: false })
      .limit(80),
  ]);

  const err = rolesRes.error || permRes.error || auditRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat katalog role dan hak akses dari database.',
        'Failed to load roles and permissions catalog from database.',
      ),
    );
  }

  dbState.roles = (rolesRes.data || []).map(mapRoleFromDb);
  const matrix = {};
  dbState.roles.forEach((role) => {
    matrix[role.id] = { ...(role.capabilities || {}) };
  });
  dbState.rolePermissionsMatrix = matrix;

  const permMap = {};
  (permRes.data || []).forEach((row) => {
    permMap[row.staff_id] = {
      permissionRole: row.permission_role,
      capabilities: row.capabilities || {},
      authorizedOutlets: Array.isArray(row.authorized_outlets)
        ? row.authorized_outlets
        : [row.outlet_id || 'OUTLET-001'],
      updatedAt: row.updated_at,
    };
  });
  dbState.staffPermissionsMap = permMap;
  emitDataSync('permissions');

  return {
    roles: dbState.roles.length > 0 ? dbState.roles : PERMISSION_ROLES,
    capabilities: PERMISSION_CAPABILITIES,
    matrix: getRolePermissionsMatrix(),
    overrides: getStaffPermissionOverrides(),
    auditLogs: getPermissionAuditLogs(),
    endpoint: PERMISSION_API_ENDPOINTS.GET_PERMISSIONS,
  };
}
