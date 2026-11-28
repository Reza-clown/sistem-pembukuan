import { normalizeRoleKey } from '../constants/permissions';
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
import {
  mapAuditLogFromDb,
  mapOutletFromDb,
  mapRoleFromDb,
  mapStaffFromDb,
} from '../lib/supabaseMappers';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validatePasswordChange } from '../utils/userAccessValidation';
import {
  deriveUserInitials,
  formatDisplayNameFromEmail,
  getActiveActorName,
} from '../utils/userIdentity';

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

export function getAccessControlUsers() {
  const profiles = Array.isArray(dbState.profiles) ? dbState.profiles : [];
  const staffMembers = Array.isArray(dbState.staffMembers) ? dbState.staffMembers : [];
  const overrides = getStaffPermissionOverrides();
  const matchedStaffIds = new Set();

  const findLinkedStaff = (profile) => {
    const pEmail = String(profile?.email || '').trim().toLowerCase();
    return (
      staffMembers.find(
        (s) =>
          (profile?.staff_id && s.id === profile.staff_id) ||
          (s.authUserId && s.authUserId === profile.id) ||
          (pEmail && s.email && String(s.email).trim().toLowerCase() === pEmail),
      ) || null
    );
  };

  const mapUnifiedUser = (profile, staff) => {
    const id = staff?.id || profile?.id;
    const profileId = profile?.id || staff?.authUserId || null;
    const email = profile?.email || staff?.email || '';
    const cleanName =
      profile?.full_name ||
      staff?.name ||
      formatDisplayNameFromEmail(email) ||
      'Pengguna';
    const overrideEntry = overrides[id] || (profileId ? overrides[profileId] : null);
    const rawRole =
      overrideEntry?.permissionRole ||
      profile?.role_id ||
      staff?.permissionRole ||
      staff?.role ||
      'cashier';
    const permissionRole = normalizeRoleKey(rawRole);
    const roleMeta =
      PERMISSION_ROLES.find((r) => r.id === permissionRole) || PERMISSION_ROLES[3];
    const outletId =
      profile?.outlet_id || staff?.outletId || dbState.activeOutletId || 'OUTLET-001';
    const assignedOutletIds =
      Array.isArray(staff?.assignedOutletIds) && staff.assignedOutletIds.length > 0
        ? staff.assignedOutletIds
        : [outletId];
    const isInactive =
      profile?.status === 'inactive' ||
      profile?.is_active === false ||
      staff?.status === 'inactive';
    const customPermissions =
      profile?.custom_permissions &&
      typeof profile.custom_permissions === 'object' &&
      Object.keys(profile.custom_permissions).length > 0
        ? profile.custom_permissions
        : overrideEntry?.capabilities && typeof overrideEntry.capabilities === 'object'
          ? overrideEntry.capabilities
          : {};

    return {
      id,
      profileId,
      authUserId: profile?.id || staff?.authUserId || null,
      staffId: staff?.id || profile?.staff_id || null,
      outletId,
      assignedOutletIds,
      name: cleanName,
      initials: deriveUserInitials(cleanName, email),
      avatarTone: staff?.avatarTone || (permissionRole === 'owner' ? 'amber' : 'teal'),
      phone: staff?.phone || '',
      email,
      role: staff?.role || permissionRole,
      permissionRole,
      position: staff?.position || roleMeta.labelId,
      status: isInactive ? 'inactive' : 'active',
      hasAuthAccount: Boolean(profile?.id || staff?.authUserId),
      lastLoginAt: profile?.last_login_at || staff?.lastLoginAt || null,
      customPermissions,
      passwordMeta:
        staff?.passwordMeta ||
        (profile?.id
          ? {
              passwordConfigured: true,
              passwordSet: true,
              updatedAt: profile.updated_at || null,
            }
          : null),
    };
  };

  const merged = [];
  for (const profile of profiles) {
    const linked = findLinkedStaff(profile);
    if (linked) matchedStaffIds.add(linked.id);
    merged.push(mapUnifiedUser(profile, linked));
  }
  for (const staff of staffMembers) {
    if (!matchedStaffIds.has(staff.id)) {
      merged.push(mapUnifiedUser(null, staff));
    }
  }

  const rolePriority = {
    owner: 0,
    manager: 1,
    supervisor: 2,
    cashier: 3,
    kitchen: 4,
    logistics: 5,
  };

  return merged.sort((a, b) => {
    if (a.hasAuthAccount !== b.hasAuthAccount) return a.hasAuthAccount ? -1 : 1;
    const pa = rolePriority[a.permissionRole] ?? 9;
    const pb = rolePriority[b.permissionRole] ?? 9;
    if (pa !== pb) return pa - pb;
    return String(a.name || '').localeCompare(String(b.name || ''), 'id');
  });
}

export function resolvePermissionRoleForStaff(staffMember) {
  if (!staffMember) return 'cashier';
  const overrides = getStaffPermissionOverrides();
  const overrideRole =
    overrides[staffMember.id]?.permissionRole ||
    (staffMember.profileId ? overrides[staffMember.profileId]?.permissionRole : null);
  if (overrideRole) return normalizeRoleKey(overrideRole);
  if (staffMember.permissionRole) return normalizeRoleKey(staffMember.permissionRole);
  if (staffMember.role_id) return normalizeRoleKey(staffMember.role_id);
  const roleMeta = STAFF_ROLES.find((r) => r.id === staffMember.role);
  return roleMeta ? normalizeRoleKey(roleMeta.permissionRole) : normalizeRoleKey(staffMember.role);
}

export function getStaffEffectivePermissions(staffMember) {
  if (!staffMember) {
    return { ...INITIAL_ROLE_PERMISSIONS.cashier };
  }
  const matrix = getRolePermissionsMatrix();
  const overrides = getStaffPermissionOverrides();
  const permRole = resolvePermissionRoleForStaff(staffMember);
  const roleBase = matrix[permRole] || INITIAL_ROLE_PERMISSIONS.cashier;
  const profileCustom =
    staffMember.customPermissions && typeof staffMember.customPermissions === 'object'
      ? staffMember.customPermissions
      : {};
  const staffOverride =
    overrides[staffMember.id]?.capabilities ||
    (staffMember.profileId ? overrides[staffMember.profileId]?.capabilities : null) ||
    {};
  return { ...roleBase, ...profileCustom, ...staffOverride };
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

export async function recordAccessAuditLog({
  actorName,
  targetUserId = null,
  targetLabel = '-',
  entityId = null,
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
      outlet_id: dbState.activeOutletId || 'OUTLET-001',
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
  await recordAccessAuditLog({
    entityId: roleId,
    category: 'role',
    action: 'role_updated',
    actorName: actorName || getActiveActorName(),
    targetLabel: roleInfo?.labelId || roleId,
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
  profileId = null,
  authUserId = null,
  staffName,
  permissionRole,
  capabilities,
  authorizedOutlets,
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

  const outletList = Array.isArray(authorizedOutlets) && authorizedOutlets.length > 0
    ? authorizedOutlets
    : [dbState.activeOutletId || 'OUTLET-001'];
  const effectiveCapabilities = matchesRoleDefault ? {} : normalizedCaps;

  const targetUser = getAccessControlUsers().find(
    (u) => u.id === staffId || u.profileId === staffId || u.staffId === staffId,
  );
  const realStaffId =
    targetUser?.staffId ||
    (String(staffId || '').startsWith('STF-') ? staffId : null);
  const realProfileId =
    profileId ||
    authUserId ||
    targetUser?.profileId ||
    (!realStaffId ? staffId : null);

  let savedRowUpdatedAt = getCurrentIsoNowWib();

  if (realProfileId) {
    const { data: profData, error: profError } = await client
      .from('profiles')
      .update({
        role_id: normalizedRole,
        outlet_id: outletList[0] || 'OUTLET-001',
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
      savedRowUpdatedAt = profData.updated_at || savedRowUpdatedAt;
      dbState.profiles = (dbState.profiles || []).map((p) =>
        p.id === realProfileId ? profData : p,
      );
    }
  }

  if (realStaffId) {
    const { data, error } = await client
      .from('staff_permissions')
      .upsert(
        {
          staff_id: realStaffId,
          outlet_id: outletList[0] || 'OUTLET-001',
          permission_role: normalizedRole,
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

    savedRowUpdatedAt = data?.updated_at || savedRowUpdatedAt;

    await client
      .from('staff_members')
      .update({
        permission_role: normalizedRole,
        outlet_id: outletList[0] || 'OUTLET-001',
        assigned_outlet_ids: outletList,
      })
      .eq('id', realStaffId);
  }

  const overrideKey = realStaffId || realProfileId || staffId;
  const nextOverrides = {
    ...getStaffPermissionOverrides(),
    [overrideKey]: {
      permissionRole: normalizedRole,
      capabilities: effectiveCapabilities,
      authorizedOutlets: outletList,
      updatedAt: savedRowUpdatedAt,
    },
  };
  dbState.staffPermissionsMap = nextOverrides;
  if (realStaffId) {
    dbState.staffMembers = (dbState.staffMembers || []).map((m) =>
      m.id === realStaffId
        ? {
            ...m,
            permissionRole: normalizedRole,
            outletId: outletList[0] || m.outletId,
            assignedOutletIds: outletList,
          }
        : m,
    );
  }
  if (dbState.activeUserId && realProfileId === dbState.activeUserId && dbState.profile) {
    dbState.profile = {
      ...dbState.profile,
      role_id: normalizedRole,
      outlet_id: outletList[0] || dbState.profile.outlet_id,
      custom_permissions: effectiveCapabilities,
    };
  }
  emitDataSync('permissions');

  const roleInfo = PERMISSION_ROLES.find((r) => r.id === normalizedRole);
  await recordAccessAuditLog({
    entityId: overrideKey,
    targetUserId: realProfileId,
    category: 'permission',
    action: 'staff_permission_updated',
    actorName: actorName || getActiveActorName(),
    targetLabel: `${staffName} (${targetUser?.email || overrideKey})`,
    summaryId: `Role (${roleInfo?.labelId || normalizedRole}) & izin spesifik ${staffName} diperbarui.`,
    summaryEn: `Role (${roleInfo?.labelEn || normalizedRole}) & permissions updated for ${staffName}.`,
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
  const targetUser = getAccessControlUsers().find(
    (u) => u.id === staffId || u.profileId === staffId || u.staffId === staffId,
  );
  const realStaffId =
    targetUser?.staffId ||
    (String(staffId || '').startsWith('STF-') ? staffId : null);
  const realProfileId =
    targetUser?.profileId || (!realStaffId ? staffId : null);
  const resolvedRole = normalizeRoleKey(
    permissionRole ||
      targetUser?.permissionRole ||
      overrides[staffId]?.permissionRole ||
      'cashier',
  );
  const outletList =
    overrides[realStaffId || staffId]?.authorizedOutlets ||
    targetUser?.assignedOutletIds ||
    [dbState.activeOutletId || 'OUTLET-001'];

  let updatedAt = getCurrentIsoNowWib();

  if (realProfileId) {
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
      updatedAt = profData.updated_at || updatedAt;
      dbState.profiles = (dbState.profiles || []).map((p) =>
        p.id === realProfileId ? profData : p,
      );
    }
  }

  if (realStaffId) {
    const { data, error } = await client
      .from('staff_permissions')
      .upsert(
        {
          staff_id: realStaffId,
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
    updatedAt = data?.updated_at || updatedAt;
  }

  const overrideKey = realStaffId || realProfileId || staffId;
  const nextOverrides = {
    ...overrides,
    [overrideKey]: {
      permissionRole: resolvedRole,
      capabilities: {},
      authorizedOutlets: outletList,
      updatedAt,
    },
  };
  dbState.staffPermissionsMap = nextOverrides;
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
    entityId: overrideKey,
    targetUserId: realProfileId,
    category: 'permission',
    action: 'permission_reset',
    actorName: actorName || getActiveActorName(),
    targetLabel: `${staffName} (${targetUser?.email || overrideKey})`,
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
  for (const member of getAccessControlUsers()) {
    if (member.passwordMeta && typeof member.passwordMeta === 'object') {
      map[member.id] = member.passwordMeta;
      if (member.profileId) map[member.profileId] = member.passwordMeta;
    }
  }
  return map;
}

export function getUserPasswordPolicyState(staffMember) {
  const metaMap = getPasswordMetadataMap();
  const entry = metaMap[staffMember?.id] || (staffMember?.profileId ? metaMap[staffMember.profileId] : null);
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

  const targetUser = getAccessControlUsers().find(
    (u) => u.id === staffId || u.profileId === staffId || u.staffId === staffId,
  );
  const resolvedEmail = String(email || targetUser?.email || '').trim().toLowerCase();
  const targetAuthUserId =
    targetUser?.authUserId ||
    (!String(staffId || '').startsWith('STF-') ? staffId : null);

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
          'Gagal memperbarui kata sandi akun di Supabase Auth.',
          'Failed to update password in Supabase Auth.',
        ),
      );
    }
  } else {
    if (!targetAuthUserId) {
      const noAuthErr = new Error(
        lang === 'EN'
          ? 'This user does not have a linked Supabase Auth account yet. Create an Auth account or send a password setup email.'
          : 'Akun ini belum terhubung ke Supabase Auth. Buat akun Auth terlebih dahulu.',
      );
      noAuthErr.canFallbackResetEmail = Boolean(resolvedEmail);
      noAuthErr.targetEmail = resolvedEmail;
      throw noAuthErr;
    }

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
        'Edge Function admin-manage-users tidak merespons atau belum di-deploy.';
      const isDeployMissing =
        /failed to send|not found|404|fetch|relay|edge function/i.test(String(serverMsg));
      const friendlyMsg = isDeployMissing
        ? lang === 'EN'
          ? 'Supabase Edge Function "admin-manage-users" is not deployed yet, so admin password replacement cannot execute directly. Deploy the Edge Function or send a password reset email below.'
          : 'Edge Function "admin-manage-users" belum di-deploy ke Supabase, sehingga ubah password user lain langsung belum aktif. Deploy Edge Function atau kirim link reset password ke email user.'
        : serverMsg;
      const err = new Error(friendlyMsg);
      err.canFallbackResetEmail = Boolean(resolvedEmail);
      err.targetEmail = resolvedEmail;
      err.isEdgeFunctionMissing = isDeployMissing;
      throw err;
    }
  }

  const nowIso = getCurrentIsoNowWib();
  const actor = actorName || getActiveActorName();
  const nextPasswordMeta = {
    passwordConfigured: true,
    passwordSet: true,
    updatedAt: nowIso,
    mustChangeOnNextLogin: Boolean(mustChangeOnNextLogin),
    requireReset: Boolean(mustChangeOnNextLogin),
    updatedBy: actor,
    strengthLevel: validation.strength.level,
  };

  const realStaffId =
    targetUser?.staffId ||
    (String(staffId || '').startsWith('STF-') ? staffId : null);

  if (realStaffId) {
    await client
      .from('staff_members')
      .update({ password_meta: nextPasswordMeta })
      .eq('id', realStaffId);

    dbState.staffMembers = (dbState.staffMembers || []).map((m) =>
      m.id === realStaffId ? { ...m, passwordMeta: nextPasswordMeta } : m,
    );
  }

  emitDataSync('permissions');

  await recordAccessAuditLog({
    entityId: realStaffId || targetAuthUserId || staffId,
    targetUserId: targetAuthUserId,
    category: 'password',
    action: 'password_updated',
    actorName: actor,
    targetLabel: `${staffName} (${resolvedEmail || staffId})`,
    summaryId: isSelf
      ? `Password akun ${staffName} diperbarui langsung di Supabase Auth.`
      : `Password akun ${staffName} diperbarui ke Supabase Auth oleh ${actor}.`,
    summaryEn: isSelf
      ? `Password updated in Supabase Auth for ${staffName}.`
      : `Password updated in Supabase Auth for ${staffName} by ${actor}.`,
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
        'Gagal mengirim email reset password ke Supabase Auth.',
        'Failed to send password reset email via Supabase Auth.',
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
  const [rolesRes, permRes, profilesRes, accessAuditRes, auditRes] = await Promise.all([
    client.from('roles').select('*').order('id', { ascending: true }),
    client.from('staff_permissions').select('*'),
    client
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true })
      .then((res) => (res.error ? { data: dbState.profiles || [], error: null } : res)),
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

  if (Array.isArray(profilesRes?.data)) {
    dbState.profiles = profilesRes.data;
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

export async function fetchAccessControlDirectory({ outletId = null } = {}) {
  const client = requireSupabaseClient();
  const [outletsRes, staffRes] = await Promise.all([
    client.from('outlets').select('*').order('created_at', { ascending: true }),
    client.from('staff_members').select('*').order('created_at', { ascending: true }),
  ]);

  if (!outletsRes.error && Array.isArray(outletsRes.data)) {
    dbState.outlets = outletsRes.data.map(mapOutletFromDb);
  }
  if (!staffRes.error && Array.isArray(staffRes.data)) {
    dbState.staffMembers = staffRes.data.map(mapStaffFromDb);
  }

  const catalog = await fetchPermissionCatalog();
  const allUsers = catalog.users;
  const filtered =
    outletId && outletId !== 'all'
      ? allUsers.filter(
          (u) =>
            u.permissionRole === 'owner' ||
            u.permissionRole === 'manager' ||
            u.outletId === outletId ||
            (Array.isArray(u.assignedOutletIds) && u.assignedOutletIds.includes(outletId)),
        )
      : allUsers;

  return {
    ...catalog,
    users: filtered,
    allUsers,
    outlets: dbState.outlets || [],
  };
}
