import { dbState } from '../lib/workspaceSync';

const ROLE_LABELS_FALLBACK = {
  owner: { labelId: 'Owner Gerai', labelEn: 'Outlet Owner' },
  manager: { labelId: 'Manajer Gerai', labelEn: 'Outlet Manager' },
  supervisor: { labelId: 'Supervisor Shift', labelEn: 'Shift Supervisor' },
  cashier: { labelId: 'Kasir', labelEn: 'Cashier' },
  kitchen: { labelId: 'Dapur / Produksi', labelEn: 'Kitchen Staff' },
  logistics: { labelId: 'Gudang & Supplier', labelEn: 'Logistics & Supply' },
  admin: { labelId: 'Administrator', labelEn: 'Administrator' },
};

/**
 * Formats an email local-part into a clean display name (e.g. "admin@..." -> "Admin").
 */
export function formatDisplayNameFromEmail(email) {
  const clean = String(email || '').trim();
  if (!clean || !clean.includes('@')) return '';
  const localPart = clean.split('@')[0] || '';
  const tokens = localPart
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return '';
  return tokens
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Generates 2-letter avatar initials dynamically from a user's display name or email.
 */
export function deriveUserInitials(name, email = '') {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  const emailName = formatDisplayNameFromEmail(email);
  if (emailName) {
    return deriveUserInitials(emailName);
  }
  return 'US';
}

export function getRoleDisplayLabels(roleId, roleObj = null) {
  if (roleObj?.labelId || roleObj?.labelEn) {
    return {
      labelId: roleObj.labelId || roleObj.labelEn,
      labelEn: roleObj.labelEn || roleObj.labelId,
    };
  }
  const key = String(roleId || 'owner').toLowerCase();
  return ROLE_LABELS_FALLBACK[key] || {
    labelId: roleId ? String(roleId) : 'Pengguna Gerai',
    labelEn: roleId ? String(roleId) : 'Outlet User',
  };
}

export function resolveActiveUserIdentity({
  user = null,
  profile = null,
  staffMember = null,
  activeOutlet = null,
  outletSettings = null,
  roleInfo = null,
} = {}) {
  const email =
    user?.email ||
    profile?.email ||
    staffMember?.email ||
    '';

  const metadataName = String(
    user?.user_metadata?.full_name || user?.user_metadata?.name || '',
  ).trim();

  const name =
    String(profile?.full_name || '').trim() ||
    String(staffMember?.name || '').trim() ||
    metadataName ||
    formatDisplayNameFromEmail(email) ||
    'Pengguna';

  const initials = deriveUserInitials(name, email);

  const roleId =
    profile?.role_id ||
    staffMember?.permissionRole ||
    staffMember?.role ||
    'owner';

  const roleLabels = getRoleDisplayLabels(roleId, roleInfo);
  const roleLabelId = staffMember?.roleId || roleLabels.labelId;
  const roleLabelEn = staffMember?.roleEn || roleLabels.labelEn;

  const outletId =
    activeOutlet?.id ||
    profile?.outlet_id ||
    staffMember?.outletId ||
    dbState.activeOutletId ||
    'OUTLET-001';

  const outletName =
    activeOutlet?.displayName ||
    activeOutlet?.name ||
    outletSettings?.profile?.displayName ||
    'Gerai Aktif';

  const outletAddress =
    activeOutlet?.address ||
    outletSettings?.profile?.address ||
    '';

  return {
    userId: profile?.staff_id || staffMember?.id || user?.id || '',
    authUserId: user?.id || profile?.id || '',
    name,
    email,
    initials,
    roleId,
    roleLabelId,
    roleLabelEn,
    outletId,
    outletName,
    outletAddress,
  };
}

/**
 * Resolves the current logged-in actor display name for service audit/mutation calls.
 */
export function getActiveActorName() {
  const profileName = String(dbState.profile?.full_name || '').trim();
  if (profileName) return profileName;
  const staffName = String(dbState.activeStaffMember?.name || '').trim();
  if (staffName) return staffName;
  const emailName = formatDisplayNameFromEmail(
    dbState.profile?.email || dbState.activeUserEmail || '',
  );
  return emailName || 'Pengguna Sistem';
}
