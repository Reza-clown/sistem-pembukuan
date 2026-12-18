import { supabase } from '../lib/supabaseClient';
import { normalizeRoleKey } from '../constants/permissions';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import {
  classifyProductStockAlert,
  cleanNotificationCopy,
  readProductMinStockValue,
  readProductStockValue,
} from '../utils/stockNotifications';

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
  const rawTitle = row.title || row.titleId || 'Notifikasi Toko';
  const rawMessage = row.message || row.descId || '';
  const cleaned = cleanNotificationCopy({ title: rawTitle, message: rawMessage });
  const title = cleaned.title || 'Notifikasi Toko';
  const message = cleaned.message || '';
  const isRead = Boolean(row.is_read ?? (row.unread === false));
  const createdAt = row.created_at || row.createdAt || new Date().toISOString();

  return {
    id: row.id,
    title,
    titleId: title,
    titleEn: cleanNotificationCopy({ title: row.titleEn || title }).title,
    message,
    descId: message,
    descEn: cleanNotificationCopy({ message: row.descEn || message }).message,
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
  if (normRole === 'owner') return true;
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

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function isSuppressedRoutineNotification(row) {
  if (!row) return true;
  const title = String(row.title || row.titleId || '').trim();
  const dedup = String(row.dedup_key || row.dedupKey || '').trim();
  return title === 'Transaksi Tercatat' || dedup.startsWith('trx-recorded-');
}

export async function fetchStoreNotifications({ limit = 20, roleKey = null } = {}) {
  if (!supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session?.user) {
    return [];
  }

  const safeLimit = Math.min(20, Math.max(1, Number(limit) || 20));
  const thirtyDaysAgoIso = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();

  const { data, error } = await supabase
    .from('store_notifications')
    .select('*')
    .gte('created_at', thirtyDaysAgoIso)
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (error) {
    throw error;
  }

  const nowMs = Date.now();
  const mapped = (data || [])
    .filter((row) => !isSuppressedRoutineNotification(row))
    .map((row) => mapStoreNotification(row, nowMs))
    .filter((item) => item && isNotificationVisibleForRole(item, roleKey));

  dbState.notifications = mapped;
  if (dbState.activeUserId) {
    emitDataSync('notifications');
  }
  return mapped;
}

export async function clearStoreNotifications(targetIds = null) {
  if (!supabase) return 0;
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session?.user) return 0;

  const cleanIds =
    Array.isArray(targetIds) && targetIds.length > 0 ? targetIds : null;

  const { data: rpcCount, error: rpcError } = await supabase.rpc(
    'clear_store_notifications',
    { p_ids: cleanIds },
  );

  if (!rpcError) {
    return Number(rpcCount) || 0;
  }

  const isRpcMissing =
    rpcError.code === '42883' ||
    rpcError.code === 'PGRST202' ||
    /could not find the function|does not exist/i.test(String(rpcError.message || ''));

  if (isRpcMissing) {
    let query = supabase.from('store_notifications').delete();
    if (cleanIds) {
      query = query.in('id', cleanIds);
    } else {
      query = query.gte('created_at', '1970-01-01T00:00:00Z');
    }
    const { error: deleteErr } = await query;
    if (!deleteErr) return cleanIds ? cleanIds.length : 1;
  }

  if (cleanIds) {
    const readAt = new Date().toISOString();
    await supabase
      .from('store_notifications')
      .update({ is_read: true, read_at: readAt })
      .in('id', cleanIds);
  }
  return 0;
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
    ].slice(0, 20);
    emitDataSync('notifications');
    return mapped;
  } catch {
    return null;
  }
}

/**
 * Synchronizes low-stock / out-of-stock notification state for a menu product
 * with Supabase `store_notifications`:
 * - Deduplicates unread stock alerts per product (updates remaining qty & timestamp)
 * - Auto-resolves (marks read) when stock returns above min_stock or product is deactivated
 */
export async function syncProductStockNotificationToDb(
  product,
  { previousStock = null } = {},
) {
  if (!product?.id || !supabase || !dbState.activeUserId) return null;

  const dedupKey = `menu-low-stock-${product.id}`;
  const severity = classifyProductStockAlert(product);
  const nowIso = new Date().toISOString();

  try {
    if (severity !== 'empty' && severity !== 'low') {
      const { data: resolvedRows, error: resolveErr } = await supabase
        .from('store_notifications')
        .update({ is_read: true, read_at: nowIso })
        .eq('is_read', false)
        .or(`dedup_key.eq.${dedupKey},and(type.eq.stock,reference_id.eq.${product.id})`)
        .select('*');

      if (!resolveErr && Array.isArray(resolvedRows) && resolvedRows.length > 0) {
        const resolvedIds = new Set(resolvedRows.map((r) => r.id));
        dbState.notifications = (dbState.notifications || []).map((item) =>
          resolvedIds.has(item.id)
            ? { ...item, isRead: true, unread: false, readAt: nowIso }
            : item,
        );
        emitDataSync('notifications');
      }
      return { resolved: true, productId: product.id };
    }

    const stock = readProductStockValue(product);
    const minStock = readProductMinStockValue(product);
    const unit = String(product.unit || 'pcs').trim() || 'pcs';
    const name = String(product.name || 'Produk').trim();
    const isEmpty = severity === 'empty';

    const title = isEmpty ? `Stok Habis: ${name}` : `Stok Menipis: ${name}`;
    const message = isEmpty
      ? `${name} habis (0 ${unit}). Segera restok.`
      : `${name} tersisa ${stock} ${unit} (Min ${minStock}).`;

    // Check existing notification row for this product (deduplication)
    const { data: existingRows } = await supabase
      .from('store_notifications')
      .select('*')
      .or(`dedup_key.eq.${dedupKey},and(type.eq.stock,reference_id.eq.${product.id},is_read.eq.false)`)
      .order('created_at', { ascending: false })
      .limit(1);

    const existing = Array.isArray(existingRows) ? existingRows[0] : null;
    const hasPrev =
      previousStock !== null &&
      previousStock !== undefined &&
      Number.isFinite(Number(previousStock));
    const stockDropped =
      !hasPrev || stock < Number(previousStock) || Number(previousStock) > minStock;

    let savedRow = null;
    if (existing) {
      if (existing.is_read === false) {
        // Already unread -> update text/time only if changed (avoid redundant realtime loops)
        if (existing.title === title && existing.message === message) {
          return mapStoreNotification(existing);
        }
        const { data: updated } = await supabase
          .from('store_notifications')
          .update({
            title,
            message,
            dedup_key: dedupKey,
            target_route: '/menu-inventaris',
            created_at: nowIso,
          })
          .eq('id', existing.id)
          .select('*')
          .maybeSingle();
        savedRow = updated || existing;
      } else if (stockDropped) {
        // Previously read, now stock dropped again -> reopen
        const { data: reopened } = await supabase
          .from('store_notifications')
          .update({
            title,
            message,
            dedup_key: dedupKey,
            target_route: '/menu-inventaris',
            is_read: false,
            read_at: null,
            created_at: nowIso,
          })
          .eq('id', existing.id)
          .select('*')
          .maybeSingle();
        savedRow = reopened || null;
      }
    } else if (stockDropped) {
      const { data: inserted } = await supabase
        .from('store_notifications')
        .upsert(
          {
            title,
            message,
            type: 'stock',
            reference_id: product.id,
            target_route: '/menu-inventaris',
            target_roles: ['owner', 'cashier'],
            dedup_key: dedupKey,
            is_read: false,
            read_at: null,
            created_at: nowIso,
          },
          { onConflict: 'dedup_key' },
        )
        .select('*')
        .maybeSingle();
      savedRow = inserted || null;
    }

    if (savedRow) {
      const mapped = mapStoreNotification(savedRow);
      if (mapped) {
        dbState.notifications = [
          mapped,
          ...(Array.isArray(dbState.notifications)
            ? dbState.notifications.filter((item) => item.id !== mapped.id)
            : []),
        ].slice(0, 20);
        emitDataSync('notifications');
      }
      return mapped;
    }

    return null;
  } catch {
    return null;
  }
}
