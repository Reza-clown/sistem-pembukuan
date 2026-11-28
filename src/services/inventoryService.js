import {
  INVENTORY_CATEGORIES,
  INVENTORY_OUTLET_CONTEXT,
} from '../constants/inventoryData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import {
  mapInventoryItemFromDb,
  mapInventoryItemToDb,
  mapStockMovementFromDb,
  mapStockMovementToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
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
import { pushSharedNotification } from './inventoryStorage';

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
  return Array.isArray(dbState.inventoryItems) ? dbState.inventoryItems : [];
}

export function getStockMovements() {
  const list = Array.isArray(dbState.stockMovements) ? dbState.stockMovements : [];
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getCustomInventoryCategories() {
  return Array.isArray(dbState.inventoryCustomCategories)
    ? dbState.inventoryCustomCategories
    : [];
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
    outletId: dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId,
    group,
    labelId: cleanIdLabel,
    labelEn: String(labelEn ?? cleanIdLabel).trim() || cleanIdLabel,
    isCustom: true,
  };
  dbState.inventoryCustomCategories = [...getCustomInventoryCategories(), created];
  emitDataSync('inventoryCustomCategories');

  if (supabase) {
    void supabase.from('inventory_custom_categories').upsert({
      id: created.id,
      outlet_id: created.outletId,
      category_group: created.group,
      label_id: created.labelId,
      label_en: created.labelEn,
      is_custom: true,
    });
  }
  return created;
}

export async function appendStockMovementRecord(movement) {
  const client = requireSupabaseClient();
  const payload = mapStockMovementToDb({
    ...movement,
    outletId: movement.outletId || dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId,
  });

  const { data, error } = await client
    .from('stock_movements')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mencatat mutasi stok ke database.',
        'Failed to record stock movement to database.',
      ),
    );
  }

  const mapped = mapStockMovementFromDb(data);
  const next = [mapped, ...getStockMovements()];
  dbState.stockMovements = next;
  emitDataSync('stockMovements');
  return next;
}

function getAllExistingProductsSnapshot() {
  return Array.isArray(dbState.products) ? dbState.products : [];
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
  const client = requireSupabaseClient();
  const [itemsRes, movRes, catsRes] = await Promise.all([
    client.from('inventory_items').select('*').order('catalog_order', { ascending: true }),
    client.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(500),
    client.from('inventory_custom_categories').select('*').order('created_at', { ascending: true }),
  ]);

  const err = itemsRes.error || movRes.error || catsRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat data inventaris dari database.',
        'Failed to load inventory data from database.',
      ),
    );
  }

  dbState.inventoryItems = (itemsRes.data || []).map(mapInventoryItemFromDb);
  dbState.stockMovements = (movRes.data || []).map(mapStockMovementFromDb);
  dbState.inventoryCustomCategories = (catsRes.data || []).map((row) => ({
    id: row.id,
    outletId: row.outlet_id,
    group: row.category_group,
    labelId: row.label_id,
    labelEn: row.label_en,
    isCustom: row.is_custom !== false,
  }));
  emitDataSync('inventory');

  return {
    sourceMode: 'supabase',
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
  const client = requireSupabaseClient();
  const currentItems = getInventoryItems();
  const existingProducts = getAllExistingProductsSnapshot();
  const outletId = payload.outletId || dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId;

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

  const draft = {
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
    packMassGrams: Number(payload.packMassGrams) || null,
    supplierId: payload.supplierId || null,
    supplierName:
      supplierObj?.name || String(payload.supplierName ?? '').trim() || '-',
    receivedDate: payload.receivedDate || getWibDateKey(new Date()),
    expiryDate: payload.expiryDate || '',
    storageLocation: String(payload.storageLocation ?? '').trim() || 'Gudang Utama',
    notes: String(payload.notes ?? '').trim(),
    isActive: true,
    catalogOrder: currentItems.length + 40,
    iconKey: itemType === 'packaging' ? 'packaging' : 'ingredient',
    updatedBy: actor,
  };

  const { data, error } = await client
    .from('inventory_items')
    .insert(mapInventoryItemToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menambahkan item inventaris ke database.',
        'Failed to create inventory item in database.',
      ),
    );
  }

  const created = mapInventoryItemFromDb(data);
  const nextItems = [created, ...currentItems];
  dbState.inventoryItems = nextItems;
  emitDataSync('inventoryItems');

  let nextMovements = getStockMovements();
  if (initialQty > 0) {
    const mov = {
      id: generateMovementId(nextMovements, nowIso),
      outletId,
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
    nextMovements = await appendStockMovementRecord(mov);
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
  const client = requireSupabaseClient();
  const currentItems = getInventoryItems();
  const target = currentItems.find((item) => item.id === itemId);
  if (!target) {
    throw new Error('Item inventaris tidak ditemukan.');
  }

  const existingProducts = getAllExistingProductsSnapshot();
  const outletId = target.outletId || dbState.activeOutletId || INVENTORY_OUTLET_CONTEXT.outletId;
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
  const draft = {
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
    supplierId: mergedForValidation.supplierId || null,
    supplierName:
      supplierObj?.name ||
      String(mergedForValidation.supplierName ?? target.supplierName).trim(),
    receivedDate: mergedForValidation.receivedDate || target.receivedDate,
    expiryDate: mergedForValidation.expiryDate ?? target.expiryDate ?? '',
    storageLocation:
      String(mergedForValidation.storageLocation ?? '').trim() ||
      target.storageLocation,
    notes: String(mergedForValidation.notes ?? '').trim(),
    updatedBy: actor,
  };

  const dbRow = mapInventoryItemToDb(draft);
  delete dbRow.id;

  const { data, error } = await client
    .from('inventory_items')
    .update(dbRow)
    .eq('id', itemId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui data item inventaris di database.',
        'Failed to update inventory item in database.',
      ),
    );
  }

  const updated = mapInventoryItemFromDb(data);
  const nextItems = currentItems.map((item) =>
    item.id === itemId ? updated : item,
  );
  dbState.inventoryItems = nextItems;
  emitDataSync('inventoryItems');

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
  const client = requireSupabaseClient();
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
  const updatePatch = {
    quantity: computed.stockAfter,
    updated_by: actor,
    ...(adjustmentPayload.overrideCostPerUnit !== undefined &&
    Number(adjustmentPayload.overrideCostPerUnit) >= 0
      ? { cost_per_unit: Math.round(Number(adjustmentPayload.overrideCostPerUnit)) }
      : {}),
  };

  const { data, error } = await client
    .from('inventory_items')
    .update(updatePatch)
    .eq('id', itemId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui jumlah stok di database.',
        'Failed to update inventory stock quantity in database.',
      ),
    );
  }

  const updatedItem = mapInventoryItemFromDb(data);
  const nextItems = currentItems.map((item) =>
    item.id === itemId ? updatedItem : item,
  );
  dbState.inventoryItems = nextItems;
  emitDataSync('inventoryItems');

  const movements = getStockMovements();
  const movement = {
    id: generateMovementId(movements, nowIso),
    outletId: updatedItem.outletId,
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

  const nextMovements = await appendStockMovementRecord(movement);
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
  const client = requireSupabaseClient();
  const currentItems = getInventoryItems();
  const target = currentItems.find((item) => item.id === itemId);
  if (!target) {
    throw new Error('Item inventaris tidak ditemukan.');
  }

  const { data, error } = await client
    .from('inventory_items')
    .update({ is_active: Boolean(nextIsActive), updated_by: actor })
    .eq('id', itemId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengubah status item inventaris di database.',
        'Failed to toggle inventory item status in database.',
      ),
    );
  }

  const updated = mapInventoryItemFromDb(data);
  const nextItems = currentItems.map((item) =>
    item.id === itemId ? updated : item,
  );
  dbState.inventoryItems = nextItems;
  emitDataSync('inventoryItems');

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
  const filename = `PumpkinutFood_Inventaris_${todayWib}_${tabSlug}.csv`;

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
