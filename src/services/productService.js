import { INVENTORY_OUTLET_CONTEXT } from '../constants/inventoryData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapProductFromDb,
  mapProductToDb,
  mapRecipeFromDb,
  mapRecipeToDb,
  mapStockMovementFromDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { calculateRecipeHpp } from '../utils/inventoryCalculations';
import {
  computeAdjustedStock,
  validateProductForm,
  validateStockAdjustment,
} from '../utils/stockValidation';
import { formatWibTimeOnly, toWibIsoString } from '../utils/transactionValidation';
import { removeProductImageByUrl } from '../utils/productImageUpload';
import { getInventoryItems } from './inventoryService';
import { pushSharedNotification } from './inventoryStorage';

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
  const invMap = Object.fromEntries(inventoryItems.map((item) => [item.id, item]));
  const hasIngredients =
    Array.isArray(payload.recipeIngredients) &&
    payload.recipeIngredients.length > 0;
  const calculatedHpp = hasIngredients
    ? calculateRecipeHpp(
        {
          yieldQuantity: payload.yieldQuantity || 1,
          ingredients: payload.recipeIngredients,
        },
        invMap,
      )
    : Math.max(0, Math.round(Number(payload.hpp) || 0));

  const resolvedCat = String(payload.category || payload.categoryId || '').trim();
  const draft = {
    id: 'AUTO',
    name: String(payload.name).trim(),
    type: 'menu',
    category: resolvedCat,
    categoryId: resolvedCat,
    description: String(payload.description ?? '').trim(),
    sellingPrice: Math.max(0, Math.round(Number(payload.sellingPrice))),
    hpp: calculatedHpp,
    previousHpp: calculatedHpp,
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
        noteId: 'Produk menu baru ditambahkan ke katalog toko.',
        noteEn: 'New menu product added to store catalog.',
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
        'Gagal menambahkan produk menu ke database.',
        'Failed to create menu product in database.',
      ),
    );
  }

  let created = mapProductFromDb(data);

  if (hasIngredients) {
    const assignedRecipeId = `RCP-${created.id.replace(/^MNU-/, '')}`;
    const recipeDraft = {
      id: assignedRecipeId,
      productId: created.id,
      name: created.name,
      yieldQuantity: Math.max(1, Number(payload.yieldQuantity) || 1),
      yieldUnit: payload.yieldUnit || 'Porsi',
      isActive: true,
      ingredients: payload.recipeIngredients.map((ing, idx) => {
        const invItem = invMap[ing.inventoryItemId];
        return {
          id: `ING-${created.id}-${idx + 1}`,
          inventoryItemId: ing.inventoryItemId,
          displayName: invItem?.name || ing.displayName || 'Bahan',
          groupKey: `g-${idx + 1}`,
          groupLabelId: invItem?.name || 'Bahan Resep',
          groupLabelEn: invItem?.name || 'Recipe Ingredient',
          quantity: Number(ing.quantity),
          unit: ing.unit || invItem?.unit || 'g',
        };
      }),
      revisionHistory: [
        {
          id: `REV-${Date.now()}`,
          changedAt: nowIso,
          actor,
          previousHpp: 0,
          newHpp: calculatedHpp,
          noteId: 'Resep awal dibuat saat pendaftaran menu baru.',
          noteEn: 'Initial recipe created with new menu product.',
        },
      ],
    };

    const { data: recipeRow, error: recipeErr } = await client
      .from('recipes')
      .insert(mapRecipeToDb(recipeDraft))
      .select('*')
      .single();

    if (recipeErr) {
      throw new Error(
        formatSupabaseError(
          recipeErr,
          'Produk tersimpan, namun gagal menyimpan resep HPP ke database.',
          'Product saved, but failed to save COGS recipe to database.',
        ),
      );
    }
    await client
      .from('menu_items')
      .update({ recipe_id: recipeRow.id })
      .eq('id', created.id);
    created = { ...created, recipeId: recipeRow.id };
    dbState.recipes = [mapRecipeFromDb(recipeRow), ...(dbState.recipes || [])];
    emitDataSync('recipes');
  }

  const nextProducts = [created, ...currentProducts];
  dispatchProductsUpdated(nextProducts);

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
  const nextHpp = Math.max(0, Math.round(Number(merged.hpp)));
  const nextSalesType = merged.salesType || target.salesType;
  const nextIsActive =
    nextSalesType !== 'inactive' && merged.isActive !== false;

  const nextImageUrl =
    merged.imageUrl !== undefined
      ? merged.imageUrl
        ? String(merged.imageUrl).trim()
        : null
      : target.imageUrl || null;

  const changeNotesId = [];
  const changeNotesEn = [];
  if (target.sellingPrice !== nextPrice) {
    changeNotesId.push(`Harga jual diperbarui (${target.sellingPrice} -> ${nextPrice})`);
    changeNotesEn.push(`Selling price updated (${target.sellingPrice} -> ${nextPrice})`);
  }
  if (target.hpp !== nextHpp) {
    changeNotesId.push(`HPP diperbarui (${target.hpp} -> ${nextHpp})`);
    changeNotesEn.push(`COGS updated (${target.hpp} -> ${nextHpp})`);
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
        : 'Detail informasi produk menu diperbarui.',
    noteEn:
      changeNotesEn.length > 0
        ? changeNotesEn.join(', ')
        : 'Menu product details updated.',
  };

  const resolvedCat = String(merged.category || merged.categoryId || '').trim();
  const draft = {
    ...target,
    name: String(merged.name).trim(),
    category: resolvedCat,
    categoryId: resolvedCat,
    description: String(merged.description ?? '').trim(),
    sellingPrice: nextPrice,
    previousHpp: target.hpp !== nextHpp ? target.hpp : target.previousHpp,
    hpp: nextHpp,
    salesType: nextSalesType,
    isActive: nextIsActive,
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
  const sourceRecipe = target.recipeId
    ? (dbState.recipes || []).find(
        (r) => r.id === target.recipeId || r.productId === target.id,
      )
    : null;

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
        'Gagal menduplikasi produk menu di database.',
        'Failed to duplicate menu product in database.',
      ),
    );
  }

  let duplicated = mapProductFromDb(data);

  if (sourceRecipe) {
    const clonedRecipeId = `RCP-${duplicated.id.replace(/^MNU-/, '')}`;
    const clonedRecipeDraft = {
      ...sourceRecipe,
      id: clonedRecipeId,
      productId: duplicated.id,
      name: `${target.name} (Salinan)`,
    };
    const { data: rcpRow } = await client
      .from('recipes')
      .insert(mapRecipeToDb(clonedRecipeDraft))
      .select('*')
      .single();
    if (rcpRow) {
      await client
        .from('menu_items')
        .update({ recipe_id: rcpRow.id })
        .eq('id', duplicated.id);
      duplicated = { ...duplicated, recipeId: rcpRow.id };
      dbState.recipes = [mapRecipeFromDb(rcpRow), ...(dbState.recipes || [])];
      emitDataSync('recipes');
    }
  }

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
  dbState.recipes = (dbState.recipes || []).filter((r) => r.productId !== productId);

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

  const isOpname = adjustmentPayload.type === 'opname';
  const { data, error } = await client.rpc('adjust_menu_stock', {
    p_menu_item_id: productId,
    p_change_qty: isOpname ? 0 : Math.round(computed.delta),
    p_reason: String(adjustmentPayload.reason || '').trim() || 'Penyesuaian stok produk',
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
        reason: String(adjustmentPayload.reason || '').trim(),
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
