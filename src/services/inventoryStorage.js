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
  const next = [
    notification,
    ...(Array.isArray(dbState.notifications) ? dbState.notifications : []),
  ].slice(0, 40);
  dbState.notifications = next;
  emitDataSync('notifications');
  void persistNotificationToDb(notification);
  return next;
}
