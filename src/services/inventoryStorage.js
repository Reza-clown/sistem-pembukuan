import { INITIAL_NOTIFICATIONS } from '../constants/dashboardData';

export const STORAGE_KEYS = {
  PRODUCTS: 'pumpkinut_products_v1',
  INVENTORY_ITEMS: 'pumpkinut_inventory_items_v1',
  RECIPES: 'pumpkinut_recipes_v1',
  STOCK_MOVEMENTS: 'pumpkinut_stock_movements_v1',
  PURCHASE_ORDERS: 'pumpkinut_purchase_orders_v1',
  SUPPLIERS: 'pumpkinut_suppliers_v1',
  GOODS_RECEIPTS: 'pumpkinut_goods_receipts_v1',
  CUSTOM_CATEGORIES: 'pumpkinut_inventory_custom_categories_v1',
  CONSUMED_TRX_IDS: 'pumpkinut_consumed_trx_inventory_v1',
  SHARED_NOTIFICATIONS: 'pumpkinut_shared_notifications_v1',
};

export function readJsonStorage(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function pushSharedNotification(notification) {
  const stored = readJsonStorage(STORAGE_KEYS.SHARED_NOTIFICATIONS, null);
  const current =
    Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_NOTIFICATIONS;
  const next = [notification, ...current].slice(0, 20);
  writeJsonStorage(STORAGE_KEYS.SHARED_NOTIFICATIONS, next);
  return next;
}
