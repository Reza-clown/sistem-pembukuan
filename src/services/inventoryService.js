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
import { formatRupiah } from '../utils/currency';
import { calculateItemAssetValue } from '../utils/inventoryCalculations';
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
  const storedCustom = getCustomInventoryCategories();
  const baseAndCustom =
    storedCustom.length > 0 ? storedCustom : INVENTORY_CATEGORIES;
  const seenIds = new Set(baseAndCustom.map((c) => String(c.id).toLowerCase()));
  const dynamicFromProducts = [];

  for (const prod of dbState.products || []) {
    const rawCat = String(prod.category || prod.categoryId || '').trim();
    if (!rawCat) continue;
    const key = rawCat.toLowerCase();
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    dynamicFromProducts.push({
      id: rawCat,
      group: 'menu',
      labelId: rawCat,
      labelEn: rawCat,
      isCustom: true,
    });
  }

  return [...baseAndCustom, ...dynamicFromProducts];
}

async function ensureInventoryCategoriesSeededInDb() {
  const current = getCustomInventoryCategories();
  if (current.length > 0) return current;

  const seeded = INVENTORY_CATEGORIES.map((cat) => ({
    id: cat.id,
    group: cat.group,
    labelId: cat.labelId,
    labelEn: cat.labelEn,
    isCustom: true,
  }));

  dbState.inventoryCustomCategories = seeded;
  emitDataSync('inventoryCustomCategories');

  if (supabase) {
    const rows = seeded.map((cat) => ({
      id: cat.id,
      category_group: cat.group,
      label_id: cat.labelId,
      label_en: cat.labelEn,
      is_custom: true,
    }));
    const { error } = await supabase
      .from('inventory_custom_categories')
      .upsert(rows, { onConflict: 'id' });
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menyinkronkan kategori awal ke database.',
          'Failed to sync initial categories to database.',
        ),
      );
    }
  }

  return seeded;
}

export async function createInventoryCategory(
  group,
  labelId,
  labelEn = labelId,
) {
  const cleanIdLabel = String(labelId ?? '').trim();
  const cleanEnLabel = String(labelEn ?? cleanIdLabel).trim() || cleanIdLabel;
  const normalizedGroup = String(group || 'menu').trim();
  if (!cleanIdLabel) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }

  await ensureInventoryCategoriesSeededInDb();

  const existingInGroup = getCustomInventoryCategories().filter(
    (cat) => cat.group === normalizedGroup,
  );
  const duplicate = existingInGroup.some(
    (cat) =>
      String(cat.labelId || '').trim().toLowerCase() ===
      cleanIdLabel.toLowerCase(),
  );
  if (duplicate) {
    throw new Error('Kategori dengan nama tersebut sudah tersedia.');
  }

  const slug = cleanIdLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  let candidateId = `cat_${normalizedGroup}_${slug || Date.now()}`;
  const allIds = new Set(
    getCustomInventoryCategories().map((c) => String(c.id).toLowerCase()),
  );
  if (allIds.has(candidateId.toLowerCase())) {
    candidateId = `${candidateId}_${Date.now()}`;
  }

  const created = {
    id: candidateId,
    group: normalizedGroup,
    labelId: cleanIdLabel,
    labelEn: cleanEnLabel,
    isCustom: true,
  };

  if (supabase) {
    const { error } = await supabase.from('inventory_custom_categories').insert({
      id: created.id,
      category_group: created.group,
      label_id: created.labelId,
      label_en: created.labelEn,
      is_custom: true,
    });
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menambahkan kategori baru ke database.',
          'Failed to create category in database.',
        ),
      );
    }
  }

  dbState.inventoryCustomCategories = [...getCustomInventoryCategories(), created];
  emitDataSync('inventoryCustomCategories');
  return created;
}

export function addCustomInventoryCategory(group, labelId, labelEn = labelId) {
  return createInventoryCategory(group, labelId, labelEn);
}

export async function updateInventoryCategory(id, updates = {}) {
  const targetId = String(id ?? '').trim();
  if (!targetId) {
    throw new Error('ID kategori tidak valid.');
  }

  await ensureInventoryCategoriesSeededInDb();

  const currentList = getCustomInventoryCategories();
  const existing = currentList.find((c) => c.id === targetId);
  if (!existing) {
    throw new Error('Kategori tidak ditemukan.');
  }

  const nextGroup = String(updates.group ?? existing.group).trim();
  const nextLabelId = String(updates.labelId ?? existing.labelId).trim();
  const nextLabelEn =
    String(updates.labelEn ?? updates.labelId ?? existing.labelEn).trim() ||
    nextLabelId;

  if (!nextLabelId) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }

  const duplicate = currentList.some(
    (cat) =>
      cat.id !== targetId &&
      cat.group === nextGroup &&
      String(cat.labelId || '').trim().toLowerCase() ===
        nextLabelId.toLowerCase(),
  );
  if (duplicate) {
    throw new Error('Kategori dengan nama tersebut sudah tersedia.');
  }

  if (supabase) {
    const { error } = await supabase
      .from('inventory_custom_categories')
      .update({
        category_group: nextGroup,
        label_id: nextLabelId,
        label_en: nextLabelEn,
      })
      .eq('id', targetId);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal memperbarui kategori di database.',
          'Failed to update category in database.',
        ),
      );
    }
  }

  const updated = {
    ...existing,
    group: nextGroup,
    labelId: nextLabelId,
    labelEn: nextLabelEn,
  };

  dbState.inventoryCustomCategories = currentList.map((cat) =>
    cat.id === targetId ? updated : cat,
  );
  emitDataSync('inventoryCustomCategories');
  return updated;
}

export function getInventoryCategoryUsageCount(id) {
  const targetId = String(id ?? '').trim().toLowerCase();
  if (!targetId) return 0;
  let count = 0;
  for (const prod of dbState.products || []) {
    const cat = String(prod.categoryId || prod.category || '')
      .trim()
      .toLowerCase();
    if (cat === targetId) count += 1;
  }
  for (const item of dbState.inventoryItems || []) {
    const cat = String(item.categoryId || '').trim().toLowerCase();
    if (cat === targetId) count += 1;
  }
  return count;
}

export async function deleteInventoryCategory(id) {
  const targetId = String(id ?? '').trim();
  if (!targetId) {
    throw new Error('ID kategori tidak valid.');
  }

  await ensureInventoryCategoriesSeededInDb();

  const usageCount = getInventoryCategoryUsageCount(targetId);
  if (usageCount > 0) {
    throw new Error(
      `Kategori masih digunakan oleh ${usageCount} produk/item. Ubah kategori item tersebut terlebih dahulu sebelum menghapus.`,
    );
  }

  if (supabase) {
    const { error } = await supabase
      .from('inventory_custom_categories')
      .delete()
      .eq('id', targetId);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menghapus kategori dari database.',
          'Failed to delete category from database.',
        ),
      );
    }
  }

  dbState.inventoryCustomCategories = getCustomInventoryCategories().filter(
    (cat) => cat.id !== targetId,
  );
  emitDataSync('inventoryCustomCategories');
  return true;
}

export async function appendStockMovementRecord(movement) {
  const client = requireSupabaseClient();
  const payload = mapStockMovementToDb(movement);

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

  const validation = validateMaterialForm(
    payload,
    existingProducts,
    currentItems,
    payload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data bahan baku belum lengkap.');
  }

  const nowIso = toWibIsoString();
  const initialQty = Math.max(0, Number(payload.quantity) || 0);
  const itemType =
    payload.type === 'packaging' ? 'packaging' : 'raw_material';

  const draft = {
    id: 'AUTO',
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
      inventoryItemId: created.id,
      itemName: created.name,
      type: 'in',
      quantity: initialQty,
      unit: created.unit,
      stockBefore: 0,
      stockAfter: initialQty,
      reason: 'Stok awal',
      referenceId: `INIT-${created.id}`,
      createdBy: actor,
      createdAt: nowIso,
    };
    nextMovements = await appendStockMovementRecord(mov);
  }

  pushSharedNotification({
    id: `notif-inv-${created.id}`,
    titleId: `Item Inventaris Baru: ${created.name}`,
    titleEn: `New Inventory Item: ${created.name}`,
    descId: `${created.name} • Stok awal ${initialQty} ${created.unit} (${formatRupiah(calculateItemAssetValue(created), true)}).`,
    descEn: `${created.name} • Opening stock ${initialQty} ${created.unit} (${formatRupiah(calculateItemAssetValue(created), true)}).`,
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
    payload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Perubahan data bahan tidak valid.');
  }

  const draft = {
    ...target,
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
  const isOpname = adjustmentPayload.type === 'opname';
  const overrideCost =
    adjustmentPayload.overrideCostPerUnit !== undefined &&
    Number(adjustmentPayload.overrideCostPerUnit) >= 0
      ? Math.round(Number(adjustmentPayload.overrideCostPerUnit))
      : null;

  let updatedItem = null;
  let mappedMovement = null;

  const defaultReasonMap = {
    in: 'Tambah stok',
    out: 'Kurangi stok',
    waste: 'Rusak / Basi',
    opname: 'Sesuaikan fisik',
    return: 'Retur masuk',
    adjustment: 'Penyesuaian stok',
  };
  const resolvedReason =
    String(adjustmentPayload.reason ?? '').trim() ||
    defaultReasonMap[adjustmentPayload.type] ||
    'Penyesuaian stok';

  const rpcRes = await client.rpc('adjust_inventory_stock', {
    p_inventory_item_id: itemId,
    p_change_qty: isOpname ? 0 : computed.delta,
    p_reason: resolvedReason,
    p_reference_id: String(adjustmentPayload.referenceId ?? '').trim() || null,
    p_movement_type: adjustmentPayload.type,
    p_actor: actor,
    p_is_opname: isOpname,
    p_new_stock: isOpname ? computed.stockAfter : null,
    p_override_cost: overrideCost,
  });

  if (!rpcRes.error && rpcRes.data?.inventory_item) {
    updatedItem = mapInventoryItemFromDb(rpcRes.data.inventory_item);
    mappedMovement = rpcRes.data.movement
      ? mapStockMovementFromDb(rpcRes.data.movement)
      : null;
  } else {
    // Fallback for environments before adjust_inventory_stock RPC migration
    const updatePatch = {
      quantity: computed.stockAfter,
      updated_by: actor,
      ...(overrideCost !== null ? { cost_per_unit: overrideCost } : {}),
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

    updatedItem = mapInventoryItemFromDb(data);
    const movements = getStockMovements();
    const fallbackMov = {
      id: generateMovementId(movements, nowIso),
      inventoryItemId: target.id,
      itemType: target.type === 'packaging' ? 'packaging' : 'ingredient',
      itemId: target.id,
      itemName: target.name,
      type: adjustmentPayload.type,
      quantity: computed.convertedQty,
      changeQty: computed.delta,
      unit: target.unit,
      stockBefore: target.quantity,
      stockAfter: computed.stockAfter,
      reason: resolvedReason,
      referenceId: String(adjustmentPayload.referenceId ?? '').trim() || '-',
      createdBy: actor,
      createdAt: nowIso,
    };
    const nextMovements = await appendStockMovementRecord(fallbackMov);
    const nextItems = currentItems.map((item) =>
      item.id === itemId ? updatedItem : item,
    );
    dbState.inventoryItems = nextItems;
    emitDataSync('inventoryItems');
    return {
      item: updatedItem,
      items: nextItems,
      movement: fallbackMov,
      movements: nextMovements,
      endpoint: INVENTORY_API_ENDPOINTS.ADJUST,
    };
  }

  const nextItems = currentItems.map((item) =>
    item.id === itemId ? updatedItem : item,
  );
  dbState.inventoryItems = nextItems;
  emitDataSync('inventoryItems');

  const nextMovements = mappedMovement
    ? [mappedMovement, ...getStockMovements()]
    : getStockMovements();
  dbState.stockMovements = nextMovements;
  emitDataSync('stockMovements');

  return {
    item: updatedItem,
    items: nextItems,
    movement: mappedMovement,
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

export async function deleteInventoryItem(itemId) {
  const client = requireSupabaseClient();
  const currentItems = getInventoryItems();
  const target = currentItems.find((item) => item.id === itemId);
  if (!target) {
    throw new Error('Item inventaris tidak ditemukan.');
  }

  const { error } = await client
    .from('inventory_items')
    .delete()
    .eq('id', itemId);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menghapus item inventaris dari database.',
        'Failed to delete inventory item from database.',
      ),
    );
  }

  const nextItems = currentItems.filter((item) => item.id !== itemId);
  dbState.inventoryItems = nextItems;
  dbState.stockMovements = getStockMovements().filter(
    (movement) => movement.inventoryItemId !== itemId,
  );
  emitDataSync('inventoryItems');
  emitDataSync('stockMovements');

  return {
    deletedItemId: itemId,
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
        'Kategori',
        'Jenis Item',
        'Jumlah Stok',
        'Satuan',
        'Harga Pokok (HPP/Biaya)',
        'Harga Jual',
        'Nilai Aset Stok',
        'Minimum Stok',
        'Status Stok',
      ]
    : [
        'Item Name',
        'Category',
        'Item Type',
        'Stock Quantity',
        'Unit',
        'Unit Cost / COGS',
        'Selling Price',
        'Stock Asset Value',
        'Minimum Stock',
        'Stock Status',
      ];

  const csvRows = [headers];
  for (const row of rows) {
    csvRows.push([
      row.name,
      row.categoryLabel,
      row.itemTypeLabel,
      row.stockDisplayValue,
      row.unitDisplay,
      row.costValue,
      row.sellingPriceValue || 0,
      row.assetValue,
      row.minStockValue ?? '-',
      row.statusLabel,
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
