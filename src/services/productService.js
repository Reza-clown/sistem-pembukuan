import { INVENTORY_OUTLET_CONTEXT } from '../constants/inventoryData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapProductFromDb,
  mapProductToDb,
  mapStockMovementFromDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import {
  computeAdjustedStock,
  validateProductForm,
  validateStockAdjustment,
} from '../utils/stockValidation';
import { formatWibTimeOnly, toWibIsoString } from '../utils/transactionValidation';
import { removeProductImageByUrl } from '../utils/productImageUpload';
import { getInventoryItems } from './inventoryService';
import { pushSharedNotification } from './inventoryStorage';
import { syncProductStockNotificationToDb } from './notificationService';

export const PRODUCT_API_ENDPOINTS = {
  LIST: '/api/v1/products',
  CREATE: '/api/v1/products',
  DETAIL: '/api/v1/products/:id',
  UPDATE: '/api/v1/products/:id',
  STATUS: '/api/v1/products/:id/status',
};

export const PRODUCTS_UPDATED_EVENT = 'pumpkinut:products-updated';

function dispatchProductsUpdated(products) {
  dbState.products = products;
  emitDataSync('products');
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: products }),
  );
}

export function getProducts() {
  return Array.isArray(dbState.products) ? dbState.products : [];
}

export async function fetchProducts() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('menu_items')
    .select('*')
    .order('catalog_order', { ascending: true });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat daftar produk menu dari database.',
        'Failed to load menu products from database.',
      ),
    );
  }

  const mapped = (data || []).map(mapProductFromDb);
  dispatchProductsUpdated(mapped);
  return mapped;
}

export function getProductById(productId) {
  return getProducts().find((p) => p.id === productId) || null;
}

export async function createProduct(
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentProducts = getProducts();
  const inventoryItems = getInventoryItems();
  const lang = payload.lang || 'ID';

  const validation = validateProductForm(
    payload,
    currentProducts,
    inventoryItems,
    lang,
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data produk belum valid.');
  }

  const nowIso = toWibIsoString();
  const directBuyPrice = Math.max(
    0,
    Math.round(Number(payload.buyPrice ?? payload.hpp) || 0),
  );

  const resolvedCat = String(payload.category || payload.categoryId || '').trim();
  const draft = {
    id: 'AUTO',
    name: String(payload.name).trim(),
    type: 'menu',
    category: resolvedCat,
    categoryId: resolvedCat,
    description: String(payload.description ?? '').trim(),
    sellingPrice: Math.max(0, Math.round(Number(payload.sellingPrice))),
    buyPrice: directBuyPrice,
    hpp: directBuyPrice,
    previousHpp: directBuyPrice,
    salesType: payload.salesType || 'ready',
    stock: Math.max(0, Math.round(Number(payload.stock ?? payload.stockQty ?? 0))),
    stockQty: Math.max(0, Math.round(Number(payload.stock ?? payload.stockQty ?? 0))),
    minStock: Math.max(0, Math.round(Number(payload.minStock ?? 10))),
    unit: String(payload.unit || 'pcs').trim() || 'pcs',
    trackStock: payload.trackStock !== false,
    isActive: payload.salesType !== 'inactive' && payload.isActive !== false,
    isNewThisMonth: true,
    monthlySold: 0,
    catalogOrder: Math.max(1, currentProducts.length + 1),
    imageUrl: payload.imageUrl ? String(payload.imageUrl).trim() : null,
    recipeId: null,
    createdBy: actor,
    history: [
      {
        id: `HIS-${Date.now()}`,
        at: nowIso,
        actor,
        noteId: 'Produk baru ditambahkan ke katalog toko.',
        noteEn: 'New product added to store catalog.',
      },
    ],
  };

  const { data, error } = await client
    .from('menu_items')
    .insert(mapProductToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menambahkan produk ke database.',
        'Failed to create product in database.',
      ),
    );
  }

  const created = mapProductFromDb(data);

  const nextProducts = [created, ...currentProducts];
  dispatchProductsUpdated(nextProducts);
  void syncProductStockNotificationToDb(created);

  pushSharedNotification({
    id: `notif-prd-${created.id}`,
    titleId: `Menu Baru Ditambahkan: ${created.name}`,
    titleEn: `New Menu Added: ${created.name}`,
    descId: `${created.name} siap digunakan di kasir dan katalog toko.`,
    descEn: `${created.name} is now available in the store catalog and POS.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'success',
  });

  return {
    product: created,
    products: nextProducts,
    endpoint: PRODUCT_API_ENDPOINTS.CREATE,
  };
}

export async function updateProduct(
  productId,
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentProducts = getProducts();
  const target = currentProducts.find((p) => p.id === productId);
  if (!target) {
    throw new Error('Produk menu tidak ditemukan.');
  }

  const inventoryItems = getInventoryItems();
  const lang = payload.lang || 'ID';

  const merged = {
    ...target,
    ...payload,
    id: target.id,
  };

  const validation = validateProductForm(
    merged,
    currentProducts,
    inventoryItems,
    lang,
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data perubahan produk tidak valid.');
  }

  const nowIso = toWibIsoString();
  const nextPrice = Math.max(0, Math.round(Number(merged.sellingPrice)));
  const prevBuyPrice = Math.max(
    0,
    Math.round(Number(target.buyPrice ?? target.hpp) || 0),
  );
  const nextBuyPrice = Math.max(
    0,
    Math.round(Number(merged.buyPrice ?? merged.hpp) || 0),
  );
  const nextSalesType = merged.salesType || target.salesType;
  const nextIsActive =
    nextSalesType !== 'inactive' && merged.isActive !== false;

  const nextImageUrl =
    merged.imageUrl !== undefined
      ? merged.imageUrl
        ? String(merged.imageUrl).trim()
        : null
      : target.imageUrl || null;

  const nextStock =
    merged.stockQty !== undefined || merged.stock !== undefined
      ? Math.max(0, Math.round(Number(merged.stockQty ?? merged.stock) || 0))
      : Math.max(0, Math.round(Number(target.stock ?? target.stockQty ?? 0)));
  const nextMinStock =
    merged.minStock !== undefined
      ? Math.max(0, Math.round(Number(merged.minStock) || 0))
      : Math.max(0, Math.round(Number(target.minStock ?? 10)));
  const nextUnit = String(merged.unit || target.unit || 'pcs').trim() || 'pcs';

  const changeNotesId = [];
  const changeNotesEn = [];
  if (target.sellingPrice !== nextPrice) {
    changeNotesId.push(`Harga jual diperbarui (${target.sellingPrice} -> ${nextPrice})`);
    changeNotesEn.push(`Selling price updated (${target.sellingPrice} -> ${nextPrice})`);
  }
  if (prevBuyPrice !== nextBuyPrice) {
    changeNotesId.push(`Harga beli diperbarui (${prevBuyPrice} -> ${nextBuyPrice})`);
    changeNotesEn.push(`Buy price updated (${prevBuyPrice} -> ${nextBuyPrice})`);
  }
  if (Math.round(Number(target.stock ?? target.stockQty ?? 0)) !== nextStock) {
    changeNotesId.push(`Stok diperbarui (${target.stock ?? 0} -> ${nextStock})`);
    changeNotesEn.push(`Stock updated (${target.stock ?? 0} -> ${nextStock})`);
  }
  if ((target.imageUrl || null) !== nextImageUrl) {
    changeNotesId.push(nextImageUrl ? 'Foto produk diperbarui' : 'Foto produk dihapus');
    changeNotesEn.push(nextImageUrl ? 'Product photo updated' : 'Product photo removed');
  }

  const historyEntry = {
    id: `HIS-${Date.now()}`,
    at: nowIso,
    actor,
    noteId:
      changeNotesId.length > 0
        ? changeNotesId.join(', ')
        : 'Detail produk diperbarui.',
    noteEn:
      changeNotesEn.length > 0
        ? changeNotesEn.join(', ')
        : 'Product details updated.',
  };

  const resolvedCat = String(merged.category || merged.categoryId || '').trim();
  const draft = {
    ...target,
    name: String(merged.name).trim(),
    category: resolvedCat,
    categoryId: resolvedCat,
    description: String(merged.description ?? '').trim(),
    sellingPrice: nextPrice,
    previousHpp: prevBuyPrice !== nextBuyPrice ? prevBuyPrice : target.previousHpp,
    buyPrice: nextBuyPrice,
    hpp: nextBuyPrice,
    salesType: nextSalesType,
    isActive: nextIsActive,
    stock: nextStock,
    stockQty: nextStock,
    minStock: nextMinStock,
    unit: nextUnit,
    imageUrl: nextImageUrl,
    updatedBy: actor,
    history: [historyEntry, ...(target.history || [])],
  };

  const dbRow = mapProductToDb(draft);
  delete dbRow.id;

  const { data, error } = await client
    .from('menu_items')
    .update(dbRow)
    .eq('id', productId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui data produk menu di database.',
        'Failed to update menu product in database.',
      ),
    );
  }
  const updated = mapProductFromDb(data);

  const nextProducts = currentProducts.map((p) =>
    p.id === productId ? updated : p,
  );

  dispatchProductsUpdated(nextProducts);
  void syncProductStockNotificationToDb(updated, {
    previousStock: target.stock ?? target.stockQty ?? null,
  });

  return {
    product: updated,
    products: nextProducts,
    endpoint: PRODUCT_API_ENDPOINTS.UPDATE,
  };
}

export async function duplicateProduct(
  productId,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentProducts = getProducts();
  const target = currentProducts.find((p) => p.id === productId);
  if (!target) {
    throw new Error('Produk menu yang akan diduplikasi tidak ditemukan.');
  }

  const nowIso = toWibIsoString();
  const draft = {
    ...target,
    id: 'AUTO',
    name: `${target.name} (Salinan)`,
    isNewThisMonth: true,
    monthlySold: 0,
    imageUrl: null,
    recipeId: null,
    createdBy: actor,
    history: [
      {
        id: `HIS-${Date.now()}`,
        at: nowIso,
        actor,
        noteId: `Duplikasi dari produk ${target.name}.`,
        noteEn: `Duplicated from ${target.name}.`,
      },
    ],
  };

  const { data, error } = await client
    .from('menu_items')
    .insert(mapProductToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menduplikasi produk di database.',
        'Failed to duplicate product in database.',
      ),
    );
  }

  const duplicated = mapProductFromDb(data);
  const nextProducts = [duplicated, ...currentProducts];
  dispatchProductsUpdated(nextProducts);

  return {
    product: duplicated,
    products: nextProducts,
  };
}

export async function toggleProductStatus(
  productId,
  nextIsActive,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentProducts = getProducts();
  const target = currentProducts.find((p) => p.id === productId);
  if (!target) {
    throw new Error('Produk menu tidak ditemukan.');
  }

  const nowIso = toWibIsoString();
  const activeFlag = Boolean(nextIsActive);
  const nextSalesType = activeFlag
    ? target.salesType === 'inactive'
      ? 'ready'
      : target.salesType
    : 'inactive';

  const nextHistory = [
    {
      id: `HIS-${Date.now()}`,
      at: nowIso,
      actor,
      noteId: activeFlag
        ? 'Produk diaktifkan kembali pada katalog jual.'
        : 'Produk dinonaktifkan (diarsipkan tanpa menghapus histori).',
      noteEn: activeFlag
        ? 'Product reactivated in active sales catalog.'
        : 'Product archived without deleting historical records.',
    },
    ...(target.history || []),
  ];

  const { data, error } = await client
    .from('menu_items')
    .update({
      is_active: activeFlag,
      sales_type: nextSalesType,
      updated_by: actor,
      history: nextHistory,
    })
    .eq('id', productId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengubah status produk menu di database.',
        'Failed to toggle menu product status in database.',
      ),
    );
  }

  const updated = mapProductFromDb(data);
  const nextProducts = currentProducts.map((p) =>
    p.id === productId ? updated : p,
  );
  dispatchProductsUpdated(nextProducts);
  void syncProductStockNotificationToDb(updated, {
    previousStock: target.stock ?? target.stockQty ?? null,
  });

  return {
    product: updated,
    products: nextProducts,
    endpoint: PRODUCT_API_ENDPOINTS.STATUS,
  };
}

export async function deleteProduct(productId) {
  const client = requireSupabaseClient();
  const currentProducts = getProducts();
  const target = currentProducts.find((p) => p.id === productId);
  if (!target) {
    throw new Error('Produk menu tidak ditemukan.');
  }

  const protectedHistoricalNames = new Set([
    'brownies',
    'eggroll',
    'kecimpring',
    'opak',
    'stik',
  ]);
  const isLinkedToTransactions = (dbState.transactions || []).some(
    (trx) =>
      trx.menuItemId === productId ||
      (Array.isArray(trx.menuItems) &&
        trx.menuItems.some((item) => item.productId === productId)),
  );

  if (
    protectedHistoricalNames.has(String(target.name || '').trim().toLowerCase()) ||
    isLinkedToTransactions
  ) {
    throw new Error(
      `Produk "${target.name}" terhubung dengan histori transaksi database dan tidak boleh dihapus permanen. Gunakan Nonaktifkan / Arsip agar relasi data tetap utuh.`,
    );
  }

  const { error } = await client
    .from('menu_items')
    .delete()
    .eq('id', productId);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menghapus produk menu dari database.',
        'Failed to delete menu product from database.',
      ),
    );
  }

  if (target.imageUrl) {
    void removeProductImageByUrl(target.imageUrl);
  }

  const nextProducts = currentProducts.filter((p) => p.id !== productId);
  dispatchProductsUpdated(nextProducts);

  return {
    deletedProductId: productId,
    products: nextProducts,
    endpoint: PRODUCT_API_ENDPOINTS.DETAIL,
  };
}

export async function adjustMenuProductStock(
  productId,
  adjustmentPayload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentProducts = getProducts();
  const target = currentProducts.find((p) => p.id === productId);
  if (!target) {
    throw new Error('Produk menu tidak ditemukan.');
  }

  const normalizedItem = {
    id: target.id,
    name: target.name,
    quantity: Math.max(0, Number(target.stock ?? target.stockQty ?? 0)),
    minStock: Math.max(0, Number(target.minStock ?? 10)),
    unit: target.unit || 'pcs',
  };

  const validation = validateStockAdjustment(
    { ...adjustmentPayload, unit: adjustmentPayload.unit || normalizedItem.unit },
    normalizedItem,
    adjustmentPayload.lang || 'ID',
  );
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Penyesuaian stok produk tidak valid.');
  }

  const computed = computeAdjustedStock(
    normalizedItem,
    adjustmentPayload.type,
    adjustmentPayload.quantity,
    adjustmentPayload.unit || normalizedItem.unit,
  );
  if (!computed.valid) {
    throw new Error('Stok sesudah mutasi tidak boleh kurang dari 0.');
  }

  const defaultReasonMap = {
    in: 'Tambah stok',
    out: 'Kurangi stok',
    waste: 'Rusak / Basi',
    opname: 'Sesuaikan fisik',
  };
  const resolvedReason =
    String(adjustmentPayload.reason || '').trim() ||
    defaultReasonMap[adjustmentPayload.type] ||
    'Penyesuaian stok produk';

  const isOpname = adjustmentPayload.type === 'opname';
  const { data, error } = await client.rpc('adjust_menu_stock', {
    p_menu_item_id: productId,
    p_change_qty: isOpname ? 0 : Math.round(computed.delta),
    p_reason: resolvedReason,
    p_reference_id: String(adjustmentPayload.referenceId || '').trim() || null,
    p_movement_type: adjustmentPayload.type,
    p_actor: actor,
    p_is_opname: isOpname,
    p_new_stock: isOpname ? Math.round(computed.stockAfter) : null,
    p_sold_delta: 0,
  });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui stok produk di database.',
        'Failed to update menu stock in database.',
      ),
    );
  }

  const updatedProduct = data?.menu_item
    ? mapProductFromDb(data.menu_item)
    : {
        ...target,
        stock: Math.round(computed.stockAfter),
        stockQty: Math.round(computed.stockAfter),
      };
  const nextProducts = currentProducts.map((p) =>
    p.id === productId ? updatedProduct : p,
  );
  dispatchProductsUpdated(nextProducts);
  void syncProductStockNotificationToDb(updatedProduct, {
    previousStock: normalizedItem.quantity,
  });

  const mappedMovement = data?.movement
    ? mapStockMovementFromDb(data.movement)
    : {
        id: `STK-MNU-${Date.now()}`,
        inventoryItemId: null,
        menuItemId: target.id,
        itemType: 'menu',
        itemId: target.id,
        itemName: target.name,
        type: adjustmentPayload.type,
        quantity: Math.abs(Math.round(computed.delta)),
        changeQty: Math.round(computed.delta),
        unit: normalizedItem.unit,
        stockBefore: normalizedItem.quantity,
        stockAfter: Math.round(computed.stockAfter),
        reason: resolvedReason,
        referenceId: String(adjustmentPayload.referenceId || '').trim() || null,
        createdBy: actor,
        createdAt: toWibIsoString(),
      };

  const nextMovements = [mappedMovement, ...(dbState.stockMovements || [])];
  dbState.stockMovements = nextMovements;
  emitDataSync('stockMovements');

  return {
    item: updatedProduct,
    products: nextProducts,
    movement: mappedMovement,
    movements: nextMovements,
  };
}

export async function runBulkProductStockOpname(
  entries = [],
  note = '',
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const currentProducts = getProducts();
  const productMap = new Map(currentProducts.map((p) => [p.id, p]));

  const changedEntries = [];
  for (const entry of entries || []) {
    const target = productMap.get(entry?.productId);
    if (!target) continue;
    const currentStock = Math.max(
      0,
      Math.round(Number(target.stock ?? target.stockQty ?? 0) || 0),
    );
    const physicalStock = Math.max(
      0,
      Math.round(Number(entry?.physicalStock ?? currentStock) || 0),
    );
    if (physicalStock === currentStock) continue;
    changedEntries.push({
      target,
      currentStock,
      physicalStock,
    });
  }

  if (changedEntries.length === 0) {
    return {
      changedCount: 0,
      products: currentProducts,
      movements: [],
    };
  }

  const resolvedReason =
    String(note || '').trim() || 'Stok opname cepat';
  const batchRef = `OPN-${toWibIsoString().slice(0, 10).replace(/-/g, '')}`;

  const results = await Promise.all(
    changedEntries.map(async ({ target, currentStock, physicalStock }) => {
      const { data, error } = await client.rpc('adjust_menu_stock', {
        p_menu_item_id: target.id,
        p_change_qty: 0,
        p_reason: resolvedReason,
        p_reference_id: batchRef,
        p_movement_type: 'opname',
        p_actor: actor,
        p_is_opname: true,
        p_new_stock: physicalStock,
        p_sold_delta: 0,
      });

      if (error) {
        throw new Error(
          formatSupabaseError(
            error,
            `Gagal menyimpan stok opname untuk ${target.name}.`,
            `Failed to save stock opname for ${target.name}.`,
          ),
        );
      }

      const updatedProduct = data?.menu_item
        ? mapProductFromDb(data.menu_item)
        : {
            ...target,
            stock: physicalStock,
            stockQty: physicalStock,
          };

      const mappedMovement = data?.movement
        ? mapStockMovementFromDb(data.movement)
        : {
            id: `STK-MNU-${Date.now()}-${target.id}`,
            inventoryItemId: null,
            menuItemId: target.id,
            itemType: 'menu',
            itemId: target.id,
            itemName: target.name,
            type: 'opname',
            quantity: Math.abs(physicalStock - currentStock),
            changeQty: physicalStock - currentStock,
            unit: target.unit || 'pcs',
            stockBefore: currentStock,
            stockAfter: physicalStock,
            reason: resolvedReason,
            referenceId: batchRef,
            createdBy: actor,
            createdAt: toWibIsoString(),
          };

      return { updatedProduct, mappedMovement };
    }),
  );

  const updatedMap = new Map(
    results.map((r) => [r.updatedProduct.id, r.updatedProduct]),
  );
  const nextProducts = currentProducts.map(
    (p) => updatedMap.get(p.id) || p,
  );
  const createdMovements = results.map((r) => r.mappedMovement);
  const nextMovements = [...createdMovements, ...(dbState.stockMovements || [])];

  dbState.stockMovements = nextMovements;
  dispatchProductsUpdated(nextProducts);
  emitDataSync('stockMovements');

  for (const { target } of changedEntries) {
    const updatedItem = updatedMap.get(target.id);
    if (updatedItem) {
      void syncProductStockNotificationToDb(updatedItem, {
        previousStock: target.stock ?? target.stockQty ?? null,
      });
    }
  }

  return {
    changedCount: results.length,
    products: nextProducts,
    movements: createdMovements,
  };
}
