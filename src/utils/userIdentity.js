import { dbState } from '../lib/workspaceSync';
import { normalizeRoleKey } from '../constants/permissions';

const ROLE_LABELS_FALLBACK = {
  owner: { labelId: 'Owner', labelEn: 'Owner' },
  cashier: { labelId: 'Kasir', labelEn: 'Cashier' },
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
  const key = normalizeRoleKey(roleId);
  return ROLE_LABELS_FALLBACK[key] || ROLE_LABELS_FALLBACK.cashier;
}

export function resolveActiveUserIdentity({
  user = null,
  profile = null,
  storeSettings = null,
  outletSettings = null,
  roleInfo = null,
} = {}) {
  const email = user?.email || profile?.email || '';

  const metadataName = String(
    user?.user_metadata?.full_name || user?.user_metadata?.name || '',
  ).trim();

  const name =
    String(profile?.full_name || '').trim() ||
    metadataName ||
    formatDisplayNameFromEmail(email) ||
    'Pengguna';

  const initials = deriveUserInitials(name, email);

  const roleId = normalizeRoleKey(profile?.role_id || user?.user_metadata?.role_id || 'cashier');

  const roleLabels = getRoleDisplayLabels(roleId, roleInfo);
  const roleLabelId = roleLabels.labelId;
  const roleLabelEn = roleLabels.labelEn;

  const activeSettings = storeSettings || outletSettings || dbState.storeSettings || {};
  const storeName =
    activeSettings?.profile?.displayName ||
    activeSettings?.profile?.name ||
    'PumpkinutFood Khas Cepu';

  const storeAddress = activeSettings?.profile?.address || '';

  return {
    userId: profile?.id || user?.id || '',
    authUserId: user?.id || profile?.id || '',
    name,
    email,
    initials,
    roleId,
    roleLabelId,
    roleLabelEn,
    storeName,
    storeAddress,
  };
}

/**
 * Resolves the current logged-in actor display name for service audit/mutation calls.
 */
export function getActiveActorName() {
  const profileName = String(dbState.profile?.full_name || '').trim();
  if (profileName) return profileName;
  const emailName = formatDisplayNameFromEmail(
    dbState.profile?.email || dbState.activeUserEmail || '',
  );
  return emailName || 'Pengguna Sistem';
}
