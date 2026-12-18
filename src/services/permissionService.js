import {
  INITIAL_ROLE_PERMISSIONS,
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
  normalizeRoleKey,
} from '../constants/permissions';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import { mapAuditLogFromDb, mapRoleFromDb } from '../lib/supabaseMappers';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import {
  validateBasicUserInfo,
  validateNewUserAccount,
  validatePasswordChange,
} from '../utils/userAccessValidation';
import {
  deriveUserInitials,
  formatDisplayNameFromEmail,
  getActiveActorName,
} from '../utils/userIdentity';

export const PERMISSION_API_ENDPOINTS = {
  GET_PERMISSIONS: '/api/v1/permissions',
  GET_ROLES: '/api/v1/roles',
  CREATE_USER: '/api/v1/users',
  UPDATE_USER: '/api/v1/users/:id',
  UPDATE_STAFF_PERMISSIONS: '/api/v1/users/:id/permissions',
  UPDATE_USER_PASSWORD: '/api/v1/users/:id/password',
};

const sessionPasswordDigestStore = new Map();

export function getStoreProfileSummary() {
  const settings = dbState.storeSettings || {};
  const profile = settings.profile || {};
  return {
    id: 'STORE-001',
    code: profile.code || 'CPU-01',
    name: profile.name || profile.displayName || 'PumpkinutFood Khas Cepu',
    displayName: profile.displayName || profile.name || 'PumpkinutFood Khas Cepu',
    shortName: profile.shortName || 'Khas Cepu',
    address:
      profile.address ||
      'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah',
    status: profile.operationalStatus === 'temp_closed' ? 'inactive' : 'active',
  };
}

export function getRolePermissionsMatrix() {
  const matrix =
    dbState.rolePermissionsMatrix && typeof dbState.rolePermissionsMatrix === 'object'
      ? dbState.rolePermissionsMatrix
      : {};
  return {
    owner: { ...INITIAL_ROLE_PERMISSIONS.owner, ...(matrix.owner || {}) },
    cashier: { ...INITIAL_ROLE_PERMISSIONS.cashier, ...(matrix.cashier || {}) },
  };
}

export function getStaffPermissionOverrides() {
  const profiles = Array.isArray(dbState.profiles) ? dbState.profiles : [];
  const map = {};
  for (const profile of profiles) {
    if (!profile?.id) continue;
    map[profile.id] = {
      permissionRole: normalizeRoleKey(profile.role_id || 'cashier'),
      capabilities:
        profile.custom_permissions && typeof profile.custom_permissions === 'object'
          ? profile.custom_permissions
          : {},
      updatedAt: profile.updated_at || null,
    };
  }
  return map;
}

export function getAccessControlUsers() {
  const profiles = Array.isArray(dbState.profiles) ? dbState.profiles : [];

  const merged = profiles
    .filter((profile) => Boolean(profile?.id))
    .map((profile) => {
      const email = profile.email || '';
      const cleanName =
        String(profile.full_name || '').trim() ||
        formatDisplayNameFromEmail(email) ||
        'Pengguna';
      const permissionRole = normalizeRoleKey(profile.role_id || 'cashier');
      const roleMeta =
        PERMISSION_ROLES.find((r) => r.id === permissionRole) || PERMISSION_ROLES[1];
      const isInactive =
        profile.status === 'inactive' || profile.is_active === false;
      const emailConfirmedAt = profile.email_confirmed_at || null;
      const verificationKnown =
        Object.prototype.hasOwnProperty.call(profile, 'email_confirmed_at') ||
        profile._verificationChecked === true;
      const isEmailVerified = verificationKnown
        ? Boolean(emailConfirmedAt)
        : true;
      const isPendingActivation = !isEmailVerified || isInactive;
      const customPermissions =
        profile.custom_permissions &&
        typeof profile.custom_permissions === 'object' &&
        Object.keys(profile.custom_permissions).length > 0
          ? profile.custom_permissions
          : {};

      return {
        id: profile.id,
        profileId: profile.id,
        authUserId: profile.id,
        name: cleanName,
        initials: deriveUserInitials(cleanName, email),
        avatarTone: permissionRole === 'owner' ? 'amber' : 'teal',
        email,
        role: permissionRole,
        permissionRole,
        position: roleMeta.labelId,
        status: isInactive ? 'inactive' : 'active',
        emailConfirmedAt,
        isEmailVerified,
        isPendingActivation,
        hasAuthAccount: true,
        lastLoginAt: profile.last_login_at || null,
        customPermissions,
        passwordMeta: {
          passwordConfigured: true,
          passwordSet: true,
          updatedAt: profile.updated_at || null,
        },
      };
    });

  const rolePriority = {
    owner: 0,
    cashier: 1,
  };

  return merged.sort((a, b) => {
    const pa = rolePriority[a.permissionRole] ?? 9;
    const pb = rolePriority[b.permissionRole] ?? 9;
    if (pa !== pb) return pa - pb;
    return String(a.name || '').localeCompare(String(b.name || ''), 'id');
  });
}

export function resolvePermissionRoleForStaff(userObj) {
  if (!userObj) return 'cashier';
  if (userObj.permissionRole) return normalizeRoleKey(userObj.permissionRole);
  if (userObj.role_id) return normalizeRoleKey(userObj.role_id);
  return normalizeRoleKey(userObj.role);
}

export function getStaffEffectivePermissions(userObj) {
  if (!userObj) {
    return { ...INITIAL_ROLE_PERMISSIONS.cashier };
  }
  const matrix = getRolePermissionsMatrix();
  const permRole = resolvePermissionRoleForStaff(userObj);
  const roleBase = matrix[permRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const profileCustom =
    userObj.customPermissions && typeof userObj.customPermissions === 'object'
      ? userObj.customPermissions
      : userObj.custom_permissions && typeof userObj.custom_permissions === 'object'
        ? userObj.custom_permissions
        : {};
  const merged = { ...roleBase, ...profileCustom };
  if (permRole === 'owner') {
    return {
      ...merged,
      view: true,
      create: true,
      update: true,
      archive: true,
      export: true,
      financial_access: true,
      staff_management: true,
    };
  }
  return merged;
}

export function hasCustomPermissionOverrides(userObj) {
  const matrix = getRolePermissionsMatrix();
  const permRole = resolvePermissionRoleForStaff(userObj);
  const roleDefaults = matrix[permRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const effective = getStaffEffectivePermissions(userObj);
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

export function hasStaffCapability(userObj, capability) {
  const perms = getStaffEffectivePermissions(userObj);
  return Boolean(perms[capability]);
}

export function assertPermission(actorUser, capability) {
  if (!hasStaffCapability(actorUser, capability)) {
    throw new Error(
      `Akses ditolak: peran Anda tidak memiliki izin "${capability}" untuk fitur ini.`,
    );
  }
}

export async function recordAccessAuditLog({
  actorName,
  entityId = null,
  targetUserId = null,
  targetLabel = '-',
  category = 'user',
  action = 'user_updated',
  summaryId = '',
  summaryEn = '',
}) {
  const cleanActor = actorName || getActiveActorName();
  const cleanSummaryEn = summaryEn || summaryId;
  const client = requireSupabaseClient();
  const nowIso = getCurrentIsoNowWib();

  const auditRowId = `ACC-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const { data: inserted } = await client
    .from('access_audit_logs')
    .insert({
      id: auditRowId,
      actor_user_id: dbState.activeUserId || null,
      actor_name: cleanActor,
      target_user_id: targetUserId || null,
      target_label: targetLabel,
      category,
      action,
      summary_id: summaryId,
      summary_en: cleanSummaryEn,
    })
    .select('*')
    .single();

  const mapped = inserted
    ? {
        id: inserted.id,
        category: inserted.category || category,
        action: inserted.action || action,
        actor: inserted.actor_name || cleanActor,
        target: inserted.target_label || targetLabel,
        summaryId: inserted.summary_id || summaryId,
        summaryEn: inserted.summary_en || cleanSummaryEn,
        at: inserted.created_at || nowIso,
      }
    : {
        id: `acc-${Date.now()}`,
        category,
        action,
        actor: cleanActor,
        target: targetLabel,
        summaryId,
        summaryEn: cleanSummaryEn,
        at: nowIso,
      };

  dbState.accessAuditLogs = [
    mapped,
    ...(Array.isArray(dbState.accessAuditLogs) ? dbState.accessAuditLogs : []),
  ].slice(0, 200);

  await appendAuditLog({
    module: 'permission',
    entityId: entityId || targetUserId || null,
    category,
    action,
    actor: cleanActor,
    target: targetLabel,
    summaryId,
    summaryEn: cleanSummaryEn,
  }).catch(() => {});

  emitDataSync('permissions');
  return mapped;
}

export function getPermissionAuditLogs() {
  const accessLogs = Array.isArray(dbState.accessAuditLogs) ? dbState.accessAuditLogs : [];
  const legacyLogs = getAuditLogsByModule('permission', 80).map((entry) => ({
    id: entry.id,
    category: entry.category || 'permission',
    actor: entry.actor,
    target: entry.target,
    summaryId: entry.summaryId,
    summaryEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));

  const seen = new Set();
  const merged = [];
  for (const item of [...accessLogs, ...legacyLogs]) {
    const key = `${item.id || ''}::${item.summaryId || ''}::${String(item.at || '').slice(0, 16)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return merged
    .sort((a, b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime())
    .slice(0, 120);
}

export function logUserAccessAudit({
  actor,
  target,
  targetUserId = null,
  category = 'user',
  summaryId,
  summaryEn,
}) {
  void recordAccessAuditLog({
    actorName: actor || getActiveActorName(),
    targetUserId,
    targetLabel: target,
    category,
    action: category,
    summaryId,
    summaryEn,
  }).catch(() => {});
  return getPermissionAuditLogs();
}

export async function updateRolePermissionMatrix(roleId, capabilitiesPatch, actorName) {
  const client = requireSupabaseClient();
  const normalizedRole = normalizeRoleKey(roleId);
  const current = getRolePermissionsMatrix();
  const existingRole = current[normalizedRole];
  if (!existingRole) {
    throw new Error('Role akses tidak ditemukan.');
  }

  const nextCapabilities = {};
  for (const cap of PERMISSION_CAPABILITIES) {
    nextCapabilities[cap.id] = Boolean(
      capabilitiesPatch?.[cap.id] ?? existingRole[cap.id],
    );
  }

  if (normalizedRole === 'owner') {
    nextCapabilities.view = true;
    nextCapabilities.staff_management = true;
  }

  const { error } = await client
    .from('roles')
    .update({ capabilities: nextCapabilities })
    .eq('id', normalizedRole);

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
    [normalizedRole]: nextCapabilities,
  };
  dbState.rolePermissionsMatrix = updated;
  emitDataSync('permissions');

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === normalizedRole);
  await recordAccessAuditLog({
    entityId: normalizedRole,
    category: 'role',
    action: 'role_updated',
    actorName: actorName || getActiveActorName(),
    targetLabel: roleInfo?.labelId || normalizedRole,
    summaryId: `Izin default role "${roleInfo?.labelId || normalizedRole}" diperbarui.`,
    summaryEn: `Default permissions updated for role "${roleInfo?.labelEn || normalizedRole}".`,
  }).catch(() => {});

  return {
    matrix: updated,
    endpoint: PERMISSION_API_ENDPOINTS.GET_ROLES,
  };
}

export async function createSystemUserAccount(
  payload,
  actorName = getActiveActorName(),
  lang = 'ID',
) {
  const client = requireSupabaseClient();
  const allAccessUsers = getAccessControlUsers();
  const validation = validateNewUserAccount(payload, allAccessUsers, lang);
  if (!validation.isValid) {
    const firstErr = Object.values(validation.errors)[0];
    const err = new Error(firstErr || 'Data akun pengguna belum valid.');
    err.fieldErrors = validation.errors;
    throw err;
  }

  const permRole = normalizeRoleKey(payload.permissionRole || 'cashier');
  const cleanEmail = String(payload.email).trim().toLowerCase();
  const cleanName = String(payload.name).trim();
  const status = payload.status === 'inactive' ? 'inactive' : 'active';
  const customCapabilities =
    payload.capabilities && typeof payload.capabilities === 'object'
      ? payload.capabilities
      : {};

  let authUid = null;
  let serverProfile = null;

  const { data: rpcData, error: rpcError } = await client.rpc('owner_create_user', {
    p_email: cleanEmail,
    p_password: payload.newPassword,
    p_full_name: cleanName,
    p_role_id: permRole,
    p_status: status,
    p_custom_permissions: customCapabilities,
  });

  const isRpcMissing =
    rpcError &&
    (rpcError.code === '42883' ||
      rpcError.code === 'PGRST202' ||
      /could not find the function|does not exist/i.test(String(rpcError.message || '')));

  if (!rpcError && rpcData?.user_id) {
    authUid = rpcData.user_id;
    const confirmedAt = rpcData.email_confirmed_at || getCurrentIsoNowWib();
    serverProfile = {
      id: authUid,
      full_name: rpcData.full_name || cleanName,
      email: rpcData.email || cleanEmail,
      role_id: rpcData.role_id || permRole,
      status: rpcData.status || status,
      is_active: rpcData.is_active ?? status !== 'inactive',
      custom_permissions: customCapabilities,
      email_confirmed_at: confirmedAt,
      _verificationChecked: true,
      created_at: getCurrentIsoNowWib(),
      updated_at: getCurrentIsoNowWib(),
    };
  } else if (isRpcMissing) {
    const { data: fnData, error: fnError } = await client.functions.invoke(
      'admin-manage-users',
      {
        body: {
          action: 'create_user',
          email: cleanEmail,
          password: payload.newPassword,
          fullName: cleanName,
          roleId: permRole,
          status,
          customPermissions: customCapabilities,
        },
      },
    );

    if (fnError || !fnData?.ok || !fnData?.user?.id) {
      const rawMsg =
        fnData?.error ||
        fnError?.message ||
        'Layanan pembuatan akun langsung oleh pemilik toko sedang tidak tersedia.';
      const isDeployMissing =
        /failed to send|not found|404|fetch|relay|edge function/i.test(String(rawMsg));
      const err = new Error(
        isDeployMissing
          ? lang === 'EN'
            ? 'Direct account creation by the owner is not active yet. Please ask the staff member to sign up from the registration page.'
            : 'Fitur buat akun langsung oleh pemilik toko belum aktif. Silakan arahkan anggota tim untuk mendaftar melalui halaman Daftar Akun.'
          : lang === 'EN'
            ? 'Unable to create the new account right now. Please try again later.'
            : 'Akun baru belum dapat dibuat saat ini. Silakan coba beberapa saat lagi.',
      );
      err.isEdgeFunctionMissing = isDeployMissing;
      throw err;
    }

    authUid = fnData.user.id;
    serverProfile = fnData.profile || null;
  } else if (rpcError) {
    throw new Error(
      formatSupabaseError(
        rpcError,
        'Akun baru belum dapat dibuat saat ini. Silakan coba beberapa saat lagi.',
        'Unable to create the new account right now. Please try again later.',
      ),
    );
  }

  if (!authUid) {
    throw new Error(
      lang === 'EN'
        ? 'Unable to create the new account right now. Please try again later.'
        : 'Akun baru belum dapat dibuat saat ini. Silakan coba beberapa saat lagi.',
    );
  }

  const fallbackProfile = {
    id: authUid,
    full_name: cleanName,
    email: cleanEmail,
    role_id: permRole,
    status,
    is_active: status !== 'inactive',
    custom_permissions: customCapabilities,
    email_confirmed_at: getCurrentIsoNowWib(),
    _verificationChecked: true,
    created_at: getCurrentIsoNowWib(),
    updated_at: getCurrentIsoNowWib(),
  };

  const nextProfile = serverProfile || fallbackProfile;
  dbState.profiles = [
    nextProfile,
    ...(Array.isArray(dbState.profiles) ? dbState.profiles : []).filter(
      (p) => p.id !== authUid,
    ),
  ];

  emitDataSync('permissions');

  await recordAccessAuditLog({
    actorName,
    targetUserId: authUid,
    entityId: authUid,
    targetLabel: `${cleanName} (${cleanEmail})`,
    category: 'user',
    action: 'created',
    summaryId: `Akun ${cleanName} (${cleanEmail}) dibuat oleh ${actorName} dengan peran ${permRole === 'owner' ? 'Owner' : 'Kasir'}.`,
    summaryEn: `Account ${cleanName} (${cleanEmail}) created by ${actorName} with role ${permRole}.`,
  }).catch(() => {});

  return {
    user: {
      id: authUid,
      name: cleanName,
      email: cleanEmail,
      role: permRole,
      status,
    },
    profile: nextProfile,
    endpoint: PERMISSION_API_ENDPOINTS.CREATE_USER,
  };
}

export async function updateUserBasicInfo(
  userId,
  payload,
  actorName = getActiveActorName(),
  lang = 'ID',
) {
  const client = requireSupabaseClient();
  const allAccessUsers = getAccessControlUsers();
  const target = allAccessUsers.find(
    (u) => u.id === userId || u.profileId === userId || u.authUserId === userId,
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
  const realProfileId = target.profileId || target.id;

  const { data: profData, error: profErr } = await client
    .from('profiles')
    .update({
      full_name: cleanName,
      email: cleanEmail,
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

  emitDataSync('permissions');

  await recordAccessAuditLog({
    actorName,
    targetUserId: realProfileId,
    entityId: realProfileId,
    targetLabel: `${cleanName} (${cleanEmail})`,
    category: statusChanged ? 'status' : 'user',
    action: statusChanged
      ? nextStatus === 'inactive'
        ? 'deactivated'
        : 'reactivated'
      : 'user_updated',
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
    user: {
      ...target,
      name: cleanName,
      email: cleanEmail,
      status: nextStatus,
    },
    profile: profData,
    endpoint: PERMISSION_API_ENDPOINTS.UPDATE_USER,
  };
}

export async function approveUserAccountByOwner(
  userId,
  actorName = getActiveActorName(),
  lang = 'ID',
) {
  const client = requireSupabaseClient();
  const target = getAccessControlUsers().find(
    (u) => u.id === userId || u.profileId === userId || u.authUserId === userId,
  );
  const realProfileId = target?.profileId || target?.id || userId;
  if (!realProfileId) {
    throw new Error(
      lang === 'EN'
        ? 'Target user account was not found.'
        : 'Akun pengguna tidak ditemukan.',
    );
  }

  let { data, error } = await client.rpc('owner_activate_user', {
    p_user_id: realProfileId,
  });

  if (
    error &&
    (error.code === '42883' ||
      error.code === 'PGRST202' ||
      /could not find the function|does not exist/i.test(String(error.message || '')))
  ) {
    const legacyRes = await client.rpc('approve_user_by_owner', {
      p_user_id: realProfileId,
    });
    data = legacyRes.data;
    error = legacyRes.error;
  }

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengaktifkan akun pengguna.',
        'Failed to activate user account.',
      ),
    );
  }

  const confirmedAt = data?.email_confirmed_at || new Date().toISOString();
  dbState.profiles = (Array.isArray(dbState.profiles) ? dbState.profiles : []).map(
    (p) =>
      p.id === realProfileId
        ? {
            ...p,
            status: 'active',
            is_active: true,
            email_confirmed_at: p.email_confirmed_at || confirmedAt,
            _verificationChecked: true,
            updated_at: new Date().toISOString(),
          }
        : p,
  );

  if (dbState.activeUserId && realProfileId === dbState.activeUserId && dbState.profile) {
    dbState.profile = {
      ...dbState.profile,
      status: 'active',
      is_active: true,
      email_confirmed_at: dbState.profile.email_confirmed_at || confirmedAt,
    };
  }

  emitDataSync('permissions');

  const label = target
    ? `${target.name}${target.email ? ` (${target.email})` : ''}`
    : String(realProfileId);

  await recordAccessAuditLog({
    actorName,
    targetUserId: realProfileId,
    entityId: realProfileId,
    targetLabel: label,
    category: 'status',
    action: 'account_activated_by_owner',
    summaryId: `Akun ${label} diaktifkan dan diverifikasi oleh Owner.`,
    summaryEn: `Account ${label} verified and activated by Owner.`,
  }).catch(() => {});

  return {
    ok: true,
    userId: realProfileId,
    emailConfirmedAt: confirmedAt,
    data,
  };
}

export async function updateStaffPermissions({
  staffId,
  profileId = null,
  authUserId = null,
  staffName,
  permissionRole,
  capabilities,
  actorName,
}) {
  const client = requireSupabaseClient();
  const normalizedRole = normalizeRoleKey(permissionRole);
  const matrix = getRolePermissionsMatrix();
  const roleBase = matrix[normalizedRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const normalizedCaps = {};

  for (const cap of PERMISSION_CAPABILITIES) {
    normalizedCaps[cap.id] = Boolean(capabilities?.[cap.id]);
  }
  if (normalizedRole === 'owner') {
    normalizedCaps.view = true;
    normalizedCaps.staff_management = true;
  }

  const matchesRoleDefault = PERMISSION_CAPABILITIES.every(
    (cap) => Boolean(normalizedCaps[cap.id]) === Boolean(roleBase[cap.id]),
  );

  const effectiveCapabilities = matchesRoleDefault ? {} : normalizedCaps;

  const targetUser = getAccessControlUsers().find(
    (u) => u.id === staffId || u.profileId === staffId || u.authUserId === staffId,
  );
  const realProfileId =
    profileId || authUserId || targetUser?.profileId || staffId;

  const { data: profData, error: profError } = await client
    .from('profiles')
    .update({
      role_id: normalizedRole,
      custom_permissions: effectiveCapabilities,
    })
    .eq('id', realProfileId)
    .select('*')
    .single();

  if (profError) {
    throw new Error(
      formatSupabaseError(
        profError,
        'Gagal memperbarui role dan izin profil akun di database.',
        'Failed to update account profile role and permissions in database.',
      ),
    );
  }

  if (profData) {
    dbState.profiles = (dbState.profiles || []).map((p) =>
      p.id === realProfileId ? profData : p,
    );
  }

  if (dbState.activeUserId && realProfileId === dbState.activeUserId && dbState.profile) {
    dbState.profile = {
      ...dbState.profile,
      role_id: normalizedRole,
      custom_permissions: effectiveCapabilities,
    };
  }
  emitDataSync('permissions');

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === normalizedRole);
  await recordAccessAuditLog({
    entityId: realProfileId,
    targetUserId: realProfileId,
    category: 'permission',
    action: 'staff_permission_updated',
    actorName: actorName || getActiveActorName(),
    targetLabel: `${staffName} (${targetUser?.email || realProfileId})`,
    summaryId: `Role (${roleInfo?.labelId || normalizedRole}) & izin spesifik ${staffName} diperbarui.`,
    summaryEn: `Role (${roleInfo?.labelEn || normalizedRole}) & permissions updated for ${staffName}.`,
  }).catch(() => {});

  return {
    overrides: getStaffPermissionOverrides(),
    endpoint: PERMISSION_API_ENDPOINTS.UPDATE_STAFF_PERMISSIONS,
  };
}

export async function resetStaffPermissionsToRoleDefault(
  userId,
  userName,
  permissionRole,
  actorName,
) {
  const client = requireSupabaseClient();
  const targetUser = getAccessControlUsers().find(
    (u) => u.id === userId || u.profileId === userId || u.authUserId === userId,
  );
  const realProfileId = targetUser?.profileId || userId;
  const resolvedRole = normalizeRoleKey(
    permissionRole || targetUser?.permissionRole || 'cashier',
  );

  const { data: profData, error: profErr } = await client
    .from('profiles')
    .update({
      role_id: resolvedRole,
      custom_permissions: {},
    })
    .eq('id', realProfileId)
    .select('*')
    .single();

  if (profErr) {
    throw new Error(
      formatSupabaseError(
        profErr,
        'Gagal mereset izin profil akun ke default role.',
        'Failed to reset profile permissions to role defaults.',
      ),
    );
  }

  if (profData) {
    dbState.profiles = (dbState.profiles || []).map((p) =>
      p.id === realProfileId ? profData : p,
    );
  }

  if (dbState.activeUserId && realProfileId === dbState.activeUserId && dbState.profile) {
    dbState.profile = {
      ...dbState.profile,
      role_id: resolvedRole,
      custom_permissions: {},
    };
  }
  emitDataSync('permissions');

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === resolvedRole);
  await recordAccessAuditLog({
    entityId: realProfileId,
    targetUserId: realProfileId,
    category: 'permission',
    action: 'permission_reset',
    actorName: actorName || getActiveActorName(),
    targetLabel: `${userName} (${targetUser?.email || realProfileId})`,
    summaryId: `Izin ${userName} dikembalikan ke default role "${roleInfo?.labelId || resolvedRole}".`,
    summaryEn: `Permissions for ${userName} reset to "${roleInfo?.labelEn || resolvedRole}" role defaults.`,
  }).catch(() => {});

  return {
    overrides: getStaffPermissionOverrides(),
    permissionRole: resolvedRole,
  };
}

export function getPasswordMetadataMap() {
  const map = {};
  for (const member of getAccessControlUsers()) {
    if (member.passwordMeta && typeof member.passwordMeta === 'object') {
      map[member.id] = member.passwordMeta;
    }
  }
  return map;
}

export function getUserPasswordPolicyState(userObj) {
  const metaMap = getPasswordMetadataMap();
  const entry = metaMap[userObj?.id] || (userObj?.profileId ? metaMap[userObj.profileId] : null);
  return {
    passwordConfigured: Boolean(
      entry?.passwordConfigured ?? entry?.passwordSet ?? Boolean(userObj?.email),
    ),
    hasSessionDigest: Boolean(
      (userObj?.id && sessionPasswordDigestStore.has(userObj.id)) ||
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

  const targetUser = getAccessControlUsers().find(
    (u) => u.id === staffId || u.profileId === staffId || u.authUserId === staffId,
  );
  const resolvedEmail = String(email || targetUser?.email || '').trim().toLowerCase();
  const targetAuthUserId = targetUser?.authUserId || targetUser?.id || staffId;

  const isSelf =
    Boolean(dbState.activeUserId) &&
    ((targetAuthUserId && targetAuthUserId === dbState.activeUserId) ||
      (resolvedEmail &&
        dbState.profile?.email &&
        resolvedEmail === String(dbState.profile.email).trim().toLowerCase()));

  if (isSelf) {
    const { error: authErr } = await client.auth.updateUser({
      password: newPassword,
    });
    if (authErr) {
      throw new Error(
        formatSupabaseError(
          authErr,
          'Gagal memperbarui kata sandi akun.',
          'Failed to update account password.',
        ),
      );
    }
  } else {
    if (!targetAuthUserId) {
      const noAuthErr = new Error(
        lang === 'EN'
          ? 'This user does not have a linked email login account yet.'
          : 'Akun ini belum tertaut ke login email.',
      );
      noAuthErr.canFallbackResetEmail = Boolean(resolvedEmail);
      noAuthErr.targetEmail = resolvedEmail;
      throw noAuthErr;
    }

    const { data: rpcData, error: rpcError } = await client.rpc(
      'owner_reset_user_password',
      {
        p_user_id: targetAuthUserId,
        p_new_password: newPassword,
      },
    );

    const isRpcMissing =
      rpcError &&
      (rpcError.code === '42883' ||
        rpcError.code === 'PGRST202' ||
        /could not find the function|does not exist/i.test(String(rpcError.message || '')));

    if (isRpcMissing) {
      const { data: fnData, error: fnError } = await client.functions.invoke(
        'admin-manage-users',
        {
          body: {
            action: 'update_password',
            targetUserId: targetAuthUserId,
            email: resolvedEmail,
            targetName: staffName || targetUser?.name,
            newPassword,
            mustChangeOnNextLogin: Boolean(mustChangeOnNextLogin),
          },
        },
      );

      if (fnError || !fnData?.ok) {
        const serverMsg =
          fnData?.error ||
          fnError?.message ||
          'Layanan ubah kata sandi langsung belum aktif.';
        const isDeployMissing =
          /failed to send|not found|404|fetch|relay|edge function/i.test(String(serverMsg));
        const friendlyMsg = isDeployMissing
          ? lang === 'EN'
            ? 'Direct password change for other accounts is not active yet. Please send a password reset email below.'
            : 'Fitur ubah kata sandi akun lain secara langsung belum aktif. Silakan kirim tautan atur ulang kata sandi ke email pengguna di bawah ini.'
          : lang === 'EN'
            ? 'Unable to update password right now. Please send a reset email instead.'
            : 'Kata sandi belum dapat diperbarui saat ini. Gunakan opsi kirim tautan atur ulang kata sandi di bawah.';
        const err = new Error(friendlyMsg);
        err.canFallbackResetEmail = Boolean(resolvedEmail);
        err.targetEmail = resolvedEmail;
        err.isEdgeFunctionMissing = isDeployMissing;
        throw err;
      }
    } else if (rpcError) {
      const formatted = formatSupabaseError(
        rpcError,
        'Gagal memperbarui kata sandi pengguna.',
        'Failed to update user password.',
      );
      const err = new Error(formatted);
      err.canFallbackResetEmail = Boolean(resolvedEmail);
      err.targetEmail = resolvedEmail;
      throw err;
    } else {
      const confirmedAt = rpcData?.email_confirmed_at || new Date().toISOString();
      dbState.profiles = (Array.isArray(dbState.profiles) ? dbState.profiles : []).map(
        (p) =>
          p.id === targetAuthUserId
            ? {
                ...p,
                status: 'active',
                is_active: true,
                email_confirmed_at: p.email_confirmed_at || confirmedAt,
                _verificationChecked: true,
                updated_at: new Date().toISOString(),
              }
            : p,
      );
    }
  }

  const nowIso = getCurrentIsoNowWib();
  const actor = actorName || getActiveActorName();
  sessionPasswordDigestStore.set(targetAuthUserId, nowIso);
  emitDataSync('permissions');

  await recordAccessAuditLog({
    entityId: targetAuthUserId,
    targetUserId: targetAuthUserId,
    category: 'password',
    action: 'password_updated',
    actorName: actor,
    targetLabel: `${staffName} (${resolvedEmail || targetAuthUserId})`,
    summaryId: isSelf
      ? `Password akun ${staffName} diperbarui langsung di sistem.`
      : `Password akun ${staffName} diperbarui oleh ${actor}.`,
    summaryEn: isSelf
      ? `Password updated for ${staffName}.`
      : `Password updated for ${staffName} by ${actor}.`,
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

export async function sendUserPasswordResetEmail({
  email,
  staffName = '',
  targetUserId = null,
  actorName = '',
}) {
  const client = requireSupabaseClient();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Email pengguna tidak tersedia untuk mengirim tautan reset password.');
  }

  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;

  const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo,
  });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengirim email atur ulang kata sandi.',
        'Failed to send password reset email.',
      ),
    );
  }

  const actor = actorName || getActiveActorName();
  await recordAccessAuditLog({
    entityId: targetUserId || cleanEmail,
    targetUserId,
    category: 'password',
    action: 'password_reset_email_sent',
    actorName: actor,
    targetLabel: `${staffName || cleanEmail} (${cleanEmail})`,
    summaryId: `Tautan reset password dikirim ke email ${cleanEmail}.`,
    summaryEn: `Password reset email sent to ${cleanEmail}.`,
  }).catch(() => {});

  return {
    ok: true,
    email: cleanEmail,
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
  const [rolesRes, profilesRes, verificationStatusesRes, accessAuditRes, auditRes] =
    await Promise.all([
      client.from('roles').select('*').order('id', { ascending: true }),
      client
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: true })
        .then((res) => (res.error ? { data: dbState.profiles || [], error: null } : res)),
      client
        .rpc('get_access_control_user_statuses')
        .then((res) => (res.error ? { data: null, error: null } : res)),
      client
        .from('access_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200)
        .then((res) => (res.error ? { data: [], error: null } : res)),
      client
        .from('audit_logs')
        .select('*')
        .eq('module', 'permission')
        .order('created_at', { ascending: false })
        .limit(80),
    ]);

  const err = rolesRes.error || auditRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat katalog role dan hak akses dari database.',
        'Failed to load roles and permissions catalog from database.',
      ),
    );
  }

  const allowedRoleIds = new Set(PERMISSION_ROLES.map((r) => r.id));
  dbState.roles = (rolesRes.data || [])
    .map(mapRoleFromDb)
    .filter((r) => allowedRoleIds.has(r.id));
  const matrix = {};
  dbState.roles.forEach((role) => {
    matrix[role.id] = { ...(role.capabilities || {}) };
  });
  dbState.rolePermissionsMatrix = matrix;

  if (Array.isArray(profilesRes?.data)) {
    const verificationById = new Map(
      Array.isArray(verificationStatusesRes?.data)
        ? verificationStatusesRes.data.map((row) => [row.id, row])
        : [],
    );
    dbState.profiles = profilesRes.data.map((profile) => {
      const authStatus = verificationById.get(profile.id);
      if (!authStatus) {
        return profile;
      }
      return {
        ...profile,
        email_confirmed_at:
          authStatus.email_confirmed_at ?? profile.email_confirmed_at ?? null,
        _verificationChecked: true,
      };
    });
  }
  if (Array.isArray(accessAuditRes?.data)) {
    dbState.accessAuditLogs = accessAuditRes.data.map((row) => ({
      id: row.id,
      category: row.category || 'role',
      action: row.action || row.category || 'role',
      actor: row.actor_name || 'Sistem',
      target: row.target_label || row.target_user_id || '-',
      summaryId: row.summary_id || '-',
      summaryEn: row.summary_en || row.summary_id || '-',
      at: row.created_at || new Date().toISOString(),
    }));
  }
  if (Array.isArray(auditRes?.data)) {
    const incoming = auditRes.data.map(mapAuditLogFromDb);
    const others = (dbState.auditLogs || []).filter((log) => log.module !== 'permission');
    dbState.auditLogs = [...incoming, ...others];
  }

  emitDataSync('permissions');

  return {
    roles: dbState.roles.length > 0 ? dbState.roles : PERMISSION_ROLES,
    capabilities: PERMISSION_CAPABILITIES,
    matrix: getRolePermissionsMatrix(),
    overrides: getStaffPermissionOverrides(),
    users: getAccessControlUsers(),
    auditLogs: getPermissionAuditLogs(),
    endpoint: PERMISSION_API_ENDPOINTS.GET_PERMISSIONS,
  };
}

export async function fetchAccessControlDirectory() {
  const catalog = await fetchPermissionCatalog();
  const allUsers = catalog.users;

  return {
    ...catalog,
    users: allUsers,
    allUsers,
  };
}
