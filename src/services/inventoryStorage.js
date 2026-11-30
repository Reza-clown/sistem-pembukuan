import { dbState, emitDataSync, persistNotificationToDb } from '../lib/workspaceSync';

export const STORAGE_KEYS = {
  PRODUCTS: 'products',
  INVENTORY_ITEMS: 'inventoryItems',
  RECIPES: 'recipes',
  STOCK_MOVEMENTS: 'stockMovements',
  PURCHASE_ORDERS: 'purchaseOrders',
  SUPPLIERS: 'suppliers',
  GOODS_RECEIPTS: 'goodsReceipts',
  CUSTOM_CATEGORIES: 'inventoryCustomCategories',
  CONSUMED_TRX_IDS: 'consumedTrxIds',
  SHARED_NOTIFICATIONS: 'notifications',
};

const consumedTrxCache = new Set();

export function readJsonStorage(key, fallback) {
  if (key === STORAGE_KEYS.CONSUMED_TRX_IDS) {
    return Array.from(consumedTrxCache);
  }
  if (key && Object.prototype.hasOwnProperty.call(dbState, key)) {
    const val = dbState[key];
    return val !== null && val !== undefined ? val : fallback;
  }
  return fallback;
}

export function writeJsonStorage(key, value) {
  if (key === STORAGE_KEYS.CONSUMED_TRX_IDS) {
    consumedTrxCache.clear();
    if (Array.isArray(value)) {
      value.forEach((id) => consumedTrxCache.add(id));
    }
    return;
  }
  if (key && Object.prototype.hasOwnProperty.call(dbState, key)) {
    dbState[key] = value;
    emitDataSync(key);
  }
}

export function pushSharedNotification(notification) {
  if (!notification) return [];
  const text = `${notification.title || notification.titleId || ''} ${notification.id || ''}`.toLowerCase();
  const inferredRoute =
    notification.targetRoute ||
    (text.includes('supplier') ? '/manajemen-supplier' : '/menu-inventaris');

  void persistNotificationToDb({
    ...notification,
    title: notification.title || notification.titleId || 'Notifikasi Inventaris',
    message: notification.message || notification.descId || '',
    type: notification.type || 'stock',
    targetRoute: inferredRoute,
    targetRoles: notification.targetRoles || ['owner', 'manager', 'supervisor', 'kitchen', 'logistics'],
  });
  return Array.isArray(dbState.notifications) ? dbState.notifications : [];
}
