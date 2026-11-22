import {
  INITIAL_INVENTORY_ITEMS,
  INITIAL_PRODUCTS,
  INITIAL_STOCK_MOVEMENTS,
  INVENTORY_CATEGORIES,
  INVENTORY_OUTLET_CONTEXT,
} from '../constants/inventoryData';
import { getSupplierById } from './supplierService';
import { formatRupiah } from '../utils/currency';
import {
  calculateItemAssetValue,
  resolveStockStatus,
} from '../utils/inventoryCalculations';
import {
  computeAdjustedStock,
  validateMaterialForm,
  validateStockAdjustment,
} from '../utils/stockValidation';
import { formatWibTimeOnly, getWibDateKey, toWibIsoString } from '../utils/transactionValidation';
import {
  pushSharedNotification,
  readJsonStorage,
  STORAGE_KEYS,
  writeJsonStorage,
} from './inventoryStorage';

export const INVENTORY_API_ENDPOINTS = {
  LIST: '/api/v1/inventory',
  SUMMARY: '/api/v1/inventory/summary',
  DETAIL: '/api/v1/inventory/:id',
  CREATE: '/api/v1/inventory',
  UPDATE: '/api/v1/inventory/:id',
  ADJUST: '/api/v1/inventory/:id/adjustments',
  MOVEMENTS: '/api/v1/inventory/:id/movements',
};

export function getInventoryItems() {
  const stored = readJsonStorage(STORAGE_KEYS.INVENTORY_ITEMS, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(STORAGE_KEYS.INVENTORY_ITEMS, INITIAL_INVENTORY_ITEMS);
    return INITIAL_INVENTORY_ITEMS;
  }
  return stored;
}

export function getStockMovements() {
  const stored = readJsonStorage(STORAGE_KEYS.STOCK_MOVEMENTS, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(STORAGE_KEYS.STOCK_MOVEMENTS, INITIAL_STOCK_MOVEMENTS);
    return INITIAL_STOCK_MOVEMENTS;
  }
  return [...stored].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getCustomInventoryCategories() {
  const stored = readJsonStorage(STORAGE_KEYS.CUSTOM_CATEGORIES, null);
  return Array.isArray(stored) ? stored : [];
}

export function getAllInventoryCategories() {
  return [...INVENTORY_CATEGORIES, ...getCustomInventoryCategories()];
}

export function addCustomInventoryCategory(group, labelId, labelEn = labelId) {
  const cleanIdLabel = String(labelId ?? '').trim();
  if (!cleanIdLabel) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  const allCats = getAllInventoryCategories();
  const duplicate = allCats.some(
    (cat) => cat.labelId.toLowerCase() === cleanIdLabel.toLowerCase(),
  );
  if (duplicate) {
    throw new Error('Kategori dengan nama tersebut sudah tersedia.');
  }
  const slug = cleanIdLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const created = {
    id: `cat_${slug || Date.now()}`,
    group,
    labelId: cleanIdLabel,
    labelEn: String(labelEn ?? cleanIdLabel).trim() || cleanIdLabel,
    isCustom: true,
  };
  const nextCustom = [...getCustomInventoryCategories(), created];
  writeJsonStorage(STORAGE_KEYS.CUSTOM_CATEGORIES, nextCustom);
  return created;
}

export function appendStockMovementRecord(movement) {
  const current = getStockMovements();
  const next = [movement, ...current];
  writeJsonStorage(STORAGE_KEYS.STOCK_MOVEMENTS, next);
  return next;
}

function getAllExistingProductsSnapshot() {
  const stored = readJsonStorage(STORAGE_KEYS.PRODUCTS, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_PRODUCTS;
}

function generateInventoryId(existingItems) {
  const num = existingItems.length + 1;
  return `INV-${String(num).padStart(3, '0')}-${String(Date.now()).slice(-3)}`;
}

function generateMovementId(existingMovements, isoDate) {
  const compactDate = isoDate.slice(0, 10).replace(/-/g, '');
  const seq = String(existingMovements.length + 1).padStart(3, '0');
  const rand = String(Math.floor(10 + Math.random() * 89));
  return `MOV-${compactDate}-${seq}${rand}`;
}

export async function fetchInventoryOverview() {
  await new Promise((resolve) => setTimeout(resolve, 130));
  return {
    sourceMode: 'demo',
    endpoints: INVENTORY_API_ENDPOINTS,
    items: getInventoryItems(),
    movements: getStockMovements(),
    lastSyncedAt: toWibIsoString(),
  };
}

export async function createInventoryItem(
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const currentItems = getInventoryItems();
  const existingProducts = getAllExistingProductsSnapshot();
  const outletId = payload.outletId || INVENTORY_OUTLET_CONTEXT.outletId;

  const validation = validateMaterialForm(
    payload,
    existingProducts,
    currentItems,
    outletId,
    payload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data bahan baku belum lengkap.');
  }

  const supplierObj = getSupplierById(payload.supplierId);
  const nowIso = toWibIsoString();
  const initialQty = Math.max(0, Number(payload.quantity) || 0);
  const itemType =
    payload.type === 'packaging' ? 'packaging' : 'raw_material';

  const created = {
    id: generateInventoryId(currentItems),
    outletId,
    sku: String(payload.sku).trim().toUpperCase(),
    name: String(payload.name).trim(),
    type: itemType,
    categoryId: payload.categoryId,
    quantity: initialQty,
    unit: String(payload.unit).trim(),
    minStock: Math.max(0, Number(payload.minStock) || 0),
    maxStock: Math.max(
      Number(payload.maxStock) || 0,
      Number(payload.minStock) || 0,
    ),
    costPerUnit: Math.max(0, Math.round(Number(payload.costPerUnit) || 0)),
    packMassGrams: Number(payload.packMassGrams) || undefined,
    supplierId: payload.supplierId || 'SUP-001',
    supplierName:
      supplierObj?.name || String(payload.supplierName ?? '').trim() || '-',
    receivedDate: payload.receivedDate || getWibDateKey(new Date()),
    expiryDate: payload.expiryDate || '',
    storageLocation: String(payload.storageLocation ?? '').trim() || 'Gudang Utama',
    notes: String(payload.notes ?? '').trim(),
    isActive: true,
    catalogOrder: currentItems.length + 40,
    iconKey: itemType === 'packaging' ? 'packaging' : 'ingredient',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextItems = [created, ...currentItems];
  writeJsonStorage(STORAGE_KEYS.INVENTORY_ITEMS, nextItems);

  let nextMovements = getStockMovements();
  if (initialQty > 0) {
    const mov = {
      id: generateMovementId(nextMovements, nowIso),
      inventoryItemId: created.id,
      itemName: created.name,
      itemSku: created.sku,
      type: 'in',
      quantity: initialQty,
      unit: created.unit,
      stockBefore: 0,
      stockAfter: initialQty,
      reason: 'Saldo stok awal pendaftaran item inventaris',
      referenceId: `INIT-${created.sku}`,
      createdBy: actor,
      createdAt: nowIso,
    };
    nextMovements = appendStockMovementRecord(mov);
  }

  pushSharedNotification({
    id: `notif-inv-${created.id}`,
    titleId: `Item Inventaris Baru: ${created.name}`,
    titleEn: `New Inventory Item: ${created.name}`,
    descId: `${created.sku} • Stok awal ${initialQty} ${created.unit} (${formatRupiah(calculateItemAssetValue(created), true)}).`,
    descEn: `${created.sku} • Opening stock ${initialQty} ${created.unit} (${formatRupiah(calculateItemAssetValue(created), true)}).`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    item: created,
    items: nextItems,
    movements: nextMovements,
    endpoint: INVENTORY_API_ENDPOINTS.CREATE,
  };
}

export async function updateInventoryItem(
  itemId,
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const currentItems = getInventoryItems();
  const target = currentItems.find((item) => item.id === itemId);
  if (!target) {
    throw new Error('Item inventaris tidak ditemukan.');
  }

  const existingProducts = getAllExistingProductsSnapshot();
  const outletId = target.outletId || INVENTORY_OUTLET_CONTEXT.outletId;
  // Quantity stays locked on metadata edits; stock changes must go through recordStockAdjustment.
  const mergedForValidation = {
    ...target,
    ...payload,
    id: target.id,
    quantity: target.quantity,
  };

  const validation = validateMaterialForm(
    mergedForValidation,
    existingProducts,
    currentItems,
    outletId,
    payload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Perubahan data bahan tidak valid.');
  }

  const supplierObj = getSupplierById(mergedForValidation.supplierId);
  const nowIso = toWibIsoString();
  const updated = {
    ...target,
    sku: String(mergedForValidation.sku).trim().toUpperCase(),
    name: String(mergedForValidation.name).trim(),
    type: mergedForValidation.type === 'packaging' ? 'packaging' : 'raw_material',
    categoryId: mergedForValidation.categoryId,
    unit: String(mergedForValidation.unit).trim(),
    minStock: Math.max(0, Number(mergedForValidation.minStock) || 0),
    maxStock: Math.max(
      Number(mergedForValidation.maxStock) || 0,
      Number(mergedForValidation.minStock) || 0,
    ),
    costPerUnit: Math.max(0, Math.round(Number(mergedForValidation.costPerUnit) || 0)),
    supplierId: mergedForValidation.supplierId,
    supplierName:
      supplierObj?.name ||
      String(mergedForValidation.supplierName ?? target.supplierName).trim(),
    receivedDate: mergedForValidation.receivedDate || target.receivedDate,
    expiryDate: mergedForValidation.expiryDate ?? target.expiryDate ?? '',
    storageLocation:
      String(mergedForValidation.storageLocation ?? '').trim() ||
      target.storageLocation,
    notes: String(mergedForValidation.notes ?? '').trim(),
    updatedAt: nowIso,
    updatedBy: actor,
  };

  const nextItems = currentItems.map((item) =>
    item.id === itemId ? updated : item,
  );
  writeJsonStorage(STORAGE_KEYS.INVENTORY_ITEMS, nextItems);

  return {
    item: updated,
    items: nextItems,
    endpoint: INVENTORY_API_ENDPOINTS.UPDATE,
  };
}

export async function recordStockAdjustment(
  itemId,
  adjustmentPayload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const currentItems = getInventoryItems();
  const target = currentItems.find((item) => item.id === itemId);
  if (!target) {
    throw new Error('Item bahan/kemasan tidak ditemukan.');
  }

  const validation = validateStockAdjustment(
    adjustmentPayload,
    target,
    adjustmentPayload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Penyesuaian stok tidak valid.');
  }

  const computed = computeAdjustedStock(
    target,
    adjustmentPayload.type,
    adjustmentPayload.quantity,
    adjustmentPayload.unit || target.unit,
  );
  if (!computed.valid) {
    throw new Error('Stok sesudah mutasi tidak boleh kurang dari 0.');
  }

  const nowIso = toWibIsoString();
  const updatedItem = {
    ...target,
    quantity: computed.stockAfter,
    ...(adjustmentPayload.overrideCostPerUnit !== undefined &&
    Number(adjustmentPayload.overrideCostPerUnit) >= 0
      ? { costPerUnit: Math.round(Number(adjustmentPayload.overrideCostPerUnit)) }
      : {}),
    updatedAt: nowIso,
    updatedBy: actor,
  };

  const nextItems = currentItems.map((item) =>
    item.id === itemId ? updatedItem : item,
  );
  writeJsonStorage(STORAGE_KEYS.INVENTORY_ITEMS, nextItems);

  const movements = getStockMovements();
  const movement = {
    id: generateMovementId(movements, nowIso),
    inventoryItemId: target.id,
    itemName: target.name,
    itemSku: target.sku,
    type: adjustmentPayload.type,
    quantity: computed.convertedQty,
    unit: target.unit,
    stockBefore: target.quantity,
    stockAfter: computed.stockAfter,
    reason: String(adjustmentPayload.reason).trim(),
    referenceId: String(adjustmentPayload.referenceId ?? '').trim() || '-',
    ...(adjustmentPayload.purchaseOrderId
      ? { purchaseOrderId: adjustmentPayload.purchaseOrderId }
      : {}),
    ...(adjustmentPayload.poNumber
      ? { poNumber: adjustmentPayload.poNumber }
      : {}),
    ...(adjustmentPayload.goodsReceiptId
      ? { goodsReceiptId: adjustmentPayload.goodsReceiptId }
      : {}),
    ...(adjustmentPayload.receiptNumber
      ? { receiptNumber: adjustmentPayload.receiptNumber }
      : {}),
    ...(adjustmentPayload.supplierId
      ? { supplierId: adjustmentPayload.supplierId }
      : {}),
    createdBy: actor,
    createdAt: nowIso,
  };

  const nextMovements = appendStockMovementRecord(movement);
  const newStatus = resolveStockStatus(updatedItem.quantity, updatedItem.minStock);

  if (newStatus === 'low' || newStatus === 'empty') {
    pushSharedNotification({
      id: `notif-low-${updatedItem.id}-${Date.now()}`,
      titleId:
        newStatus === 'empty'
          ? `Stok Habis: ${updatedItem.name}`
          : `Stok Menipis: ${updatedItem.name}`,
      titleEn:
        newStatus === 'empty'
          ? `Out of Stock: ${updatedItem.name}`
          : `Low Stock Alert: ${updatedItem.name}`,
      descId: `Tersisa ${updatedItem.quantity} ${updatedItem.unit} (Batas aman ${updatedItem.minStock} ${updatedItem.unit}). Segera buat PO restock.`,
      descEn: `Remaining ${updatedItem.quantity} ${updatedItem.unit} (Safety threshold ${updatedItem.minStock} ${updatedItem.unit}).`,
      timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
      timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
      unread: true,
      type: 'warning',
    });
  }

  return {
    item: updatedItem,
    items: nextItems,
    movement,
    movements: nextMovements,
    endpoint: INVENTORY_API_ENDPOINTS.ADJUST,
  };
}

export async function toggleInventoryItemStatus(
  itemId,
  nextIsActive,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 120));
  const currentItems = getInventoryItems();
  const target = currentItems.find((item) => item.id === itemId);
  if (!target) {
    throw new Error('Item inventaris tidak ditemukan.');
  }

  const nowIso = toWibIsoString();
  const updated = {
    ...target,
    isActive: Boolean(nextIsActive),
    updatedAt: nowIso,
    updatedBy: actor,
  };
  const nextItems = currentItems.map((item) =>
    item.id === itemId ? updated : item,
  );
  writeJsonStorage(STORAGE_KEYS.INVENTORY_ITEMS, nextItems);

  return {
    item: updated,
    items: nextItems,
  };
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportInventoryCsv({
  rows = [],
  activeTab = 'all',
  lang = 'ID',
}) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(
      lang === 'ID'
        ? 'Tidak ada data inventaris yang sesuai filter untuk diekspor.'
        : 'There are no filtered inventory entries to export.',
    );
  }

  const isId = lang === 'ID';
  const headers = isId
    ? [
        'Nama Item',
        'SKU',
        'Kategori',
        'Jenis Item',
        'Jumlah Stok',
        'Satuan',
        'Harga Pokok (HPP/Biaya)',
        'Harga Jual',
        'Nilai Aset Stok',
        'Minimum Stok',
        'Status Stok',
        'Vendor',
      ]
    : [
        'Item Name',
        'SKU',
        'Category',
        'Item Type',
        'Stock Quantity',
        'Unit',
        'Unit Cost / COGS',
        'Selling Price',
        'Stock Asset Value',
        'Minimum Stock',
        'Stock Status',
        'Vendor',
      ];

  const csvRows = [headers];
  for (const row of rows) {
    csvRows.push([
      row.name,
      row.sku,
      row.categoryLabel,
      row.itemTypeLabel,
      row.stockDisplayValue,
      row.unitDisplay,
      row.costValue,
      row.sellingPriceValue || 0,
      row.assetValue,
      row.minStockValue ?? '-',
      row.statusLabel,
      row.vendorName || '-',
    ]);
  }

  const csvContent = csvRows
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayWib = getWibDateKey(new Date());
  const tabSlug = String(activeTab || 'semua').replace(/[^a-z0-9_-]/gi, '-');
  const filename = `PumpkinItuFood_Inventaris_${todayWib}_${tabSlug}.csv`;

  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    filename,
    exportedCount: rows.length,
  };
}
