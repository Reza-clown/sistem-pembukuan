import { supabase } from '../lib/supabaseClient';
import { normalizeRoleKey } from '../constants/permissions';
import { dbState, emitDataSync } from '../lib/workspaceSync';

export function formatRelativeTime(isoDate, lang = 'ID', nowMs = Date.now()) {
  const isId = lang !== 'EN';
  if (!isoDate) return isId ? 'Baru saja' : 'Just now';

  const parsedMs = Date.parse(isoDate);
  if (!Number.isFinite(parsedMs)) return isId ? 'Baru saja' : 'Just now';

  const diffSec = Math.max(0, Math.floor((nowMs - parsedMs) / 1000));
  if (diffSec < 45) return isId ? 'Baru saja' : 'Just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return isId ? `${diffMin} menit lalu` : `${diffMin} mins ago`;
  }

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return isId ? `${diffHours} jam lalu` : `${diffHours} hours ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return isId ? `${diffDays} hari lalu` : `${diffDays} days ago`;
  }

  const diffMonths = Math.floor(diffDays / 30);
  return isId ? `${diffMonths} bulan lalu` : `${diffMonths} months ago`;
}

export function mapStoreNotification(row, nowMs = Date.now()) {
  if (!row) return null;
  const title = row.title || row.titleId || 'Notifikasi Toko';
  const message = row.message || row.descId || '';
  const isRead = Boolean(row.is_read ?? (row.unread === false));
  const createdAt = row.created_at || row.createdAt || new Date().toISOString();

  return {
    id: row.id,
    title,
    titleId: title,
    titleEn: row.titleEn || title,
    message,
    descId: message,
    descEn: row.descEn || message,
    type: row.type || 'system',
    referenceId: row.reference_id ?? row.referenceId ?? null,
    targetRoute: row.target_route ?? row.targetRoute ?? null,
    targetRoles: Array.isArray(row.target_roles)
      ? row.target_roles
      : Array.isArray(row.targetRoles)
        ? row.targetRoles
        : null,
    dedupKey: row.dedup_key ?? row.dedupKey ?? null,
    isRead,
    unread: !isRead,
    readAt: row.read_at || row.readAt || null,
    createdAt,
    timeId: formatRelativeTime(createdAt, 'ID', nowMs),
    timeEn: formatRelativeTime(createdAt, 'EN', nowMs),
  };
}

export function isNotificationVisibleForRole(notif, roleKey = null) {
  if (!notif) return false;
  const targetRoles = Array.isArray(notif.targetRoles) ? notif.targetRoles : null;
  if (!targetRoles || targetRoles.length === 0) return true;
  if (!roleKey) return true;

  const normRole = normalizeRoleKey(roleKey);
  if (normRole === 'owner' || normRole === 'manager') return true;
  return targetRoles.map((r) => normalizeRoleKey(r)).includes(normRole);
}

export async function cleanupOldReadNotifications() {
  if (!supabase) return 0;
  try {
    const { data, error } = await supabase.rpc('cleanup_old_read_notifications');
    if (error) return 0;
    return Number(data) || 0;
  } catch {
    return 0;
  }
}

export async function checkAndTriggerTaxDueNotification() {
  if (!supabase) return false;
  try {
    const { data, error } = await supabase.rpc('check_and_create_tax_due_notification');
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

export async function fetchStoreNotifications({ limit = 50, roleKey = null } = {}) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('store_notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  const nowMs = Date.now();
  const mapped = (data || [])
    .map((row) => mapStoreNotification(row, nowMs))
    .filter((item) => item && isNotificationVisibleForRole(item, roleKey));

  dbState.notifications = mapped;
  emitDataSync('notifications');
  return mapped;
}

export async function markStoreNotificationAsRead(notifId) {
  if (!supabase || !notifId) return null;
  const readAt = new Date().toISOString();
  const { data, error } = await supabase
    .from('store_notifications')
    .update({ is_read: true, read_at: readAt })
    .eq('id', notifId)
    .select('*')
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data ? mapStoreNotification(data) : null;
}

export async function markAllStoreNotificationsAsRead(targetIds = null) {
  if (!supabase) return [];
  const readAt = new Date().toISOString();
  let query = supabase
    .from('store_notifications')
    .update({ is_read: true, read_at: readAt })
    .eq('is_read', false);

  if (Array.isArray(targetIds) && targetIds.length > 0) {
    query = query.in('id', targetIds);
  }

  const { data, error } = await query.select('*');
  if (error) {
    throw error;
  }
  return (data || []).map((row) => mapStoreNotification(row)).filter(Boolean);
}

export async function createStoreNotification({
  title,
  message,
  type = 'system',
  referenceId = null,
  targetRoute = null,
  targetRoles = null,
  dedupKey = null,
}) {
  if (!supabase || !dbState.activeUserId) return null;
  const cleanTitle = String(title || '').trim();
  const cleanMessage = String(message || '').trim();
  if (!cleanTitle) return null;

  const payload = {
    title: cleanTitle,
    message: cleanMessage || cleanTitle,
    type: type || 'system',
    reference_id: referenceId || null,
    target_route: targetRoute || null,
    target_roles:
      Array.isArray(targetRoles) && targetRoles.length > 0 ? targetRoles : null,
    dedup_key: dedupKey || null,
    is_read: false,
    read_at: null,
  };

  try {
    let result;
    if (dedupKey) {
      result = await supabase
        .from('store_notifications')
        .upsert(payload, { onConflict: 'dedup_key', ignoreDuplicates: true })
        .select('*')
        .maybeSingle();
    } else {
      result = await supabase
        .from('store_notifications')
        .insert(payload)
        .select('*')
        .maybeSingle();
    }

    if (result.error || !result.data) return null;
    const mapped = mapStoreNotification(result.data);
    dbState.notifications = [
      mapped,
      ...(Array.isArray(dbState.notifications)
        ? dbState.notifications.filter((item) => item.id !== mapped.id)
        : []),
    ].slice(0, 50);
    emitDataSync('notifications');
    return mapped;
  } catch {
    return null;
  }
}
