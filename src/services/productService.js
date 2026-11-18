import {
  INITIAL_PRODUCTS,
  INVENTORY_OUTLET_CONTEXT,
} from '../constants/inventoryData';
import { calculateRecipeHpp } from '../utils/inventoryCalculations';
import { validateProductForm } from '../utils/stockValidation';
import { formatWibTimeOnly, toWibIsoString } from '../utils/transactionValidation';
import { getInventoryItems } from './inventoryService';
import {
  pushSharedNotification,
  readJsonStorage,
  STORAGE_KEYS,
  writeJsonStorage,
} from './inventoryStorage';

export const PRODUCT_API_ENDPOINTS = {
  LIST: '/api/v1/products',
  CREATE: '/api/v1/products',
  DETAIL: '/api/v1/products/:id',
  UPDATE: '/api/v1/products/:id',
  STATUS: '/api/v1/products/:id/status',
};

export function getProducts() {
  const stored = readJsonStorage(STORAGE_KEYS.PRODUCTS, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
    return INITIAL_PRODUCTS;
  }
  return stored;
}

export function getProductById(productId) {
  return getProducts().find((p) => p.id === productId) || null;
}

function generateProductId(existingProducts) {
  const num = existingProducts.length + 1;
  return `PRD-${String(num).padStart(3, '0')}-${String(Date.now()).slice(-3)}`;
}

function generateUniqueCopySku(baseSku, existingProducts, existingInventory) {
  const used = new Set(
    [...existingProducts, ...existingInventory].map((item) =>
      String(item.sku ?? '').trim().toUpperCase(),
    ),
  );
  let counter = 1;
  let candidate = `${baseSku}-COPY`;
  while (used.has(candidate.toUpperCase())) {
    counter += 1;
    candidate = `${baseSku}-C${counter}`;
  }
  return candidate;
}

export async function createProduct(
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const currentProducts = getProducts();
  const inventoryItems = getInventoryItems();
  const outletId = payload.outletId || INVENTORY_OUTLET_CONTEXT.outletId;

  const validation = validateProductForm(
    payload,
    currentProducts,
    inventoryItems,
    outletId,
    payload.lang || 'ID',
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

  const newProductId = generateProductId(currentProducts);
  const newRecipeId = hasIngredients ? `RCP-${newProductId.slice(4)}` : null;

  const created = {
    id: newProductId,
    outletId,
    sku: String(payload.sku).trim().toUpperCase(),
    name: String(payload.name).trim(),
    type: 'menu',
    categoryId: payload.categoryId,
    description: String(payload.description ?? '').trim(),
    photoUrl: String(payload.photoUrl ?? '').trim(),
    sellingPrice: Math.max(0, Math.round(Number(payload.sellingPrice))),
    hpp: calculatedHpp,
    previousHpp: calculatedHpp,
    salesType: payload.salesType || 'ready',
    isActive: payload.salesType !== 'inactive' && payload.isActive !== false,
    isNewThisMonth: true,
    monthlySold: 0,
    catalogOrder: 1,
    recipeId: newRecipeId,
    iconKey: payload.iconKey || 'pie',
    createdBy: actor,
    createdAt: nowIso,
    updatedAt: nowIso,
    history: [
      {
        id: `HIS-${Date.now()}`,
        at: nowIso,
        actor,
        noteId: 'Produk menu baru ditambahkan ke katalog gerai.',
        noteEn: 'New menu product added to outlet catalog.',
      },
    ],
  };

  const nextProducts = [created, ...currentProducts];
  writeJsonStorage(STORAGE_KEYS.PRODUCTS, nextProducts);

  if (hasIngredients) {
    const currentRecipes = readJsonStorage(STORAGE_KEYS.RECIPES, []);
    const newRecipe = {
      id: newRecipeId,
      productId: created.id,
      name: created.name,
      yieldQuantity: Math.max(1, Number(payload.yieldQuantity) || 1),
      yieldUnit: payload.yieldUnit || 'Porsi',
      isActive: true,
      ingredients: payload.recipeIngredients.map((ing, idx) => {
        const invItem = invMap[ing.inventoryItemId];
        return {
          id: `ING-${newProductId}-${idx + 1}`,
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
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    writeJsonStorage(STORAGE_KEYS.RECIPES, [newRecipe, ...currentRecipes]);
  }

  pushSharedNotification({
    id: `notif-prd-${created.id}`,
    titleId: `Menu Baru Ditambahkan: ${created.name}`,
    titleEn: `New Menu Added: ${created.name}`,
    descId: `${created.sku} siap digunakan di kasir dan katalog gerai.`,
    descEn: `${created.sku} is now available in the outlet catalog and POS.`,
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
  await new Promise((resolve) => setTimeout(resolve, 160));
  const currentProducts = getProducts();
  const target = currentProducts.find((p) => p.id === productId);
  if (!target) {
    throw new Error('Produk menu tidak ditemukan.');
  }

  const inventoryItems = getInventoryItems();
  const outletId = target.outletId || INVENTORY_OUTLET_CONTEXT.outletId;
  const merged = {
    ...target,
    ...payload,
    id: target.id,
  };

  const validation = validateProductForm(
    merged,
    currentProducts,
    inventoryItems,
    outletId,
    payload.lang || 'ID',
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

  const updated = {
    ...target,
    sku: String(merged.sku).trim().toUpperCase(),
    name: String(merged.name).trim(),
    categoryId: merged.categoryId,
    description: String(merged.description ?? '').trim(),
    photoUrl: String(merged.photoUrl ?? '').trim(),
    sellingPrice: nextPrice,
    previousHpp: target.hpp !== nextHpp ? target.hpp : target.previousHpp,
    hpp: nextHpp,
    salesType: nextSalesType,
    isActive: nextIsActive,
    iconKey: merged.iconKey || target.iconKey,
    updatedAt: nowIso,
    updatedBy: actor,
    history: [historyEntry, ...(target.history || [])],
  };

  const nextProducts = currentProducts.map((p) =>
    p.id === productId ? updated : p,
  );
  writeJsonStorage(STORAGE_KEYS.PRODUCTS, nextProducts);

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
  await new Promise((resolve) => setTimeout(resolve, 160));
  const currentProducts = getProducts();
  const target = currentProducts.find((p) => p.id === productId);
  if (!target) {
    throw new Error('Produk menu yang akan diduplikasi tidak ditemukan.');
  }

  const inventoryItems = getInventoryItems();
  const nowIso = toWibIsoString();
  const newId = generateProductId(currentProducts);
  const newSku = generateUniqueCopySku(
    target.sku,
    currentProducts,
    inventoryItems,
  );

  let clonedRecipeId = null;
  if (target.recipeId) {
    const recipes = readJsonStorage(STORAGE_KEYS.RECIPES, []);
    const sourceRecipe = recipes.find(
      (r) => r.id === target.recipeId || r.productId === target.id,
    );
    if (sourceRecipe) {
      clonedRecipeId = `RCP-${newId.slice(4)}`;
      const clonedRecipe = {
        ...sourceRecipe,
        id: clonedRecipeId,
        productId: newId,
        name: `${target.name} (Salinan)`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      writeJsonStorage(STORAGE_KEYS.RECIPES, [clonedRecipe, ...recipes]);
    }
  }

  const duplicated = {
    ...target,
    id: newId,
    sku: newSku,
    name: `${target.name} (Salinan)`,
    isNewThisMonth: true,
    monthlySold: 0,
    recipeId: clonedRecipeId,
    createdBy: actor,
    createdAt: nowIso,
    updatedAt: nowIso,
    history: [
      {
        id: `HIS-${Date.now()}`,
        at: nowIso,
        actor,
        noteId: `Duplikasi dari produk ${target.name} (${target.sku}).`,
        noteEn: `Duplicated from ${target.name} (${target.sku}).`,
      },
    ],
  };

  const nextProducts = [duplicated, ...currentProducts];
  writeJsonStorage(STORAGE_KEYS.PRODUCTS, nextProducts);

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
  await new Promise((resolve) => setTimeout(resolve, 120));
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

  const updated = {
    ...target,
    isActive: activeFlag,
    salesType: nextSalesType,
    updatedAt: nowIso,
    updatedBy: actor,
    history: [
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
    ],
  };

  const nextProducts = currentProducts.map((p) =>
    p.id === productId ? updated : p,
  );
  writeJsonStorage(STORAGE_KEYS.PRODUCTS, nextProducts);

  return {
    product: updated,
    products: nextProducts,
    endpoint: PRODUCT_API_ENDPOINTS.STATUS,
  };
}
