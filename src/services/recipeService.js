import { INVENTORY_OUTLET_CONTEXT } from '../constants/inventoryData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapProductFromDb,
  mapRecipeFromDb,
  mapRecipeToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import {
  calculateGrossMargin,
  calculateIngredientCost,
  calculateRecipeHpp,
  calculateRecommendedSellingPrice,
  convertUnitQuantity,
} from '../utils/inventoryCalculations';
import { validateRecipeForm } from '../utils/stockValidation';
import { toWibIsoString } from '../utils/transactionValidation';
import {
  fetchInventoryOverview,
  getInventoryItems,
  recordStockAdjustment,
} from './inventoryService';
import { getProducts, PRODUCTS_UPDATED_EVENT } from './productService';

export const RECIPE_API_ENDPOINTS = {
  LIST: '/api/v1/recipes',
  CREATE: '/api/v1/recipes',
  DETAIL: '/api/v1/recipes/:id',
  UPDATE: '/api/v1/recipes/:id',
  COST: '/api/v1/recipes/:id/cost',
};

const consumedTransactionsLedger = {};

export function getRecipes() {
  return Array.isArray(dbState.recipes) ? dbState.recipes : [];
}

export async function fetchRecipes() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('recipes')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat data resep HPP dari database.',
        'Failed to load COGS recipes from database.',
      ),
    );
  }

  const mapped = (data || []).map(mapRecipeFromDb);
  dbState.recipes = mapped;
  emitDataSync('recipes');
  return mapped;
}

export function getRecipeByProductId(productId) {
  return getRecipes().find((r) => r.productId === productId) || null;
}

export function calculateLiveRecipeCost(recipe, product, inventoryItems = []) {
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));
  const currentHpp = calculateRecipeHpp(recipe, invMap);
  const savedHpp = Number(product?.hpp) || 0;
  const sellingPrice = Number(product?.sellingPrice) || 0;
  const yieldQty = Math.max(1, Number(recipe?.yieldQuantity) || 1);

  const ingredientsBreakdown = (recipe?.ingredients || []).map((ing) => {
    const invItem = invMap[ing.inventoryItemId];
    const batchCost = calculateIngredientCost(ing, invItem);
    return {
      ...ing,
      inventoryItem: invItem || null,
      batchCost,
      perUnitCost: Math.round(batchCost / yieldQty),
    };
  });

  const grossMarginPct = calculateGrossMargin(sellingPrice, currentHpp);
  const recommendedSellingPrice = calculateRecommendedSellingPrice(currentHpp, 55);

  return {
    currentHpp,
    savedHpp,
    hppDelta: currentHpp - savedHpp,
    hasCostDrift: currentHpp !== savedHpp,
    ingredientsBreakdown,
    grossMarginPct,
    recommendedSellingPrice,
  };
}

export async function saveRecipe(
  payload,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const inventoryItems = getInventoryItems();
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));

  const validation = validateRecipeForm(payload, invMap, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Komposisi resep belum valid.');
  }

  const currentRecipes = getRecipes();
  const currentProducts = getProducts();
  const targetProduct = currentProducts.find((p) => p.id === payload.productId);
  if (!targetProduct) {
    throw new Error('Produk tujuan resep tidak ditemukan.');
  }

  const nowIso = toWibIsoString();
  const existingRecipe = currentRecipes.find(
    (r) => r.id === payload.id || r.productId === payload.productId,
  );
  const normalizedIngredients = payload.ingredients.map((ing, idx) => {
    const invItem = invMap[ing.inventoryItemId];
    return {
      id: ing.id || `ING-${Date.now()}-${idx + 1}`,
      inventoryItemId: ing.inventoryItemId,
      displayName: ing.displayName || invItem?.name || 'Bahan',
      groupKey: ing.groupKey || `g-${idx + 1}`,
      groupLabelId: ing.groupLabelId || invItem?.name || 'Bahan Resep',
      groupLabelEn: ing.groupLabelEn || invItem?.name || 'Recipe Ingredient',
      quantity: Number(ing.quantity),
      unit: ing.unit || invItem?.unit || 'g',
      ...(ing.yieldFactor ? { yieldFactor: Number(ing.yieldFactor) } : {}),
    };
  });

  const newHpp = calculateRecipeHpp(
    {
      yieldQuantity: payload.yieldQuantity,
      ingredients: normalizedIngredients,
    },
    invMap,
  );
  const previousHpp = Number(targetProduct.hpp) || 0;

  const revisionEntry = {
    id: `REV-${Date.now()}`,
    changedAt: nowIso,
    actor,
    previousHpp,
    newHpp,
    noteId:
      String(payload.revisionNote ?? '').trim() ||
      (existingRecipe
        ? 'Pembaruan komposisi takaran resep & HPP.'
        : 'Pembuatan resep HPP baru untuk menu.'),
    noteEn:
      String(payload.revisionNote ?? '').trim() ||
      (existingRecipe
        ? 'Updated recipe proportions and COGS.'
        : 'Created new COGS recipe for menu.'),
  };

  const recipeDraft = existingRecipe
    ? {
        ...existingRecipe,
        name: String(payload.name || targetProduct.name).trim(),
        yieldQuantity: Math.max(1, Number(payload.yieldQuantity) || 1),
        yieldUnit: String(payload.yieldUnit || 'Porsi').trim(),
        isActive: payload.isActive !== false,
        ingredients: normalizedIngredients,
        revisionHistory: [revisionEntry, ...(existingRecipe.revisionHistory || [])],
      }
    : {
        id: `RCP-${String(currentRecipes.length + 1).padStart(3, '0')}-${String(Date.now()).slice(-3)}`,
        productId: targetProduct.id,
        name: String(payload.name || targetProduct.name).trim(),
        yieldQuantity: Math.max(1, Number(payload.yieldQuantity) || 1),
        yieldUnit: String(payload.yieldUnit || 'Porsi').trim(),
        isActive: payload.isActive !== false,
        ingredients: normalizedIngredients,
        revisionHistory: [revisionEntry],
      };

  const { data: recipeRow, error: recipeErr } = await client
    .from('recipes')
    .upsert(mapRecipeToDb(recipeDraft), { onConflict: 'id' })
    .select('*')
    .single();

  if (recipeErr) {
    throw new Error(
      formatSupabaseError(
        recipeErr,
        'Gagal menyimpan resep HPP ke database.',
        'Failed to save COGS recipe to database.',
      ),
    );
  }

  const savedRecipe = mapRecipeFromDb(recipeRow);
  const nextRecipes = existingRecipe
    ? currentRecipes.map((r) => (r.id === existingRecipe.id ? savedRecipe : r))
    : [savedRecipe, ...currentRecipes];
  dbState.recipes = nextRecipes;
  emitDataSync('recipes');

  const productPatch = {
    recipe_id: savedRecipe.id,
    previous_hpp: targetProduct.hpp,
    hpp: newHpp,
    updated_by: actor,
    ...(payload.applySellingPrice && Number(payload.sellingPrice) > 0
      ? { selling_price: Math.round(Number(payload.sellingPrice)) }
      : {}),
  };

  const { data: prodRow, error: prodErr } = await client
    .from('menu_items')
    .update(productPatch)
    .eq('id', targetProduct.id)
    .select('*')
    .single();

  if (prodErr) {
    throw new Error(
      formatSupabaseError(
        prodErr,
        'Resep tersimpan, namun gagal memperbarui HPP menu di database.',
        'Recipe saved, but failed to update product COGS in database.',
      ),
    );
  }

  const updatedProduct = mapProductFromDb(prodRow);
  const nextProducts = currentProducts.map((p) =>
    p.id === targetProduct.id ? updatedProduct : p,
  );
  dbState.products = nextProducts;
  emitDataSync('products');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: nextProducts }));
  }

  return {
    recipe: savedRecipe,
    recipes: nextRecipes,
    products: nextProducts,
    newHpp,
    endpoint: existingRecipe
      ? RECIPE_API_ENDPOINTS.UPDATE
      : RECIPE_API_ENDPOINTS.CREATE,
  };
}

export async function syncProductHppFromRecipe(
  productId,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const client = requireSupabaseClient();
  const recipes = getRecipes();
  const recipe = recipes.find((r) => r.productId === productId);
  if (!recipe) {
    throw new Error('Produk ini belum memiliki resep aktif.');
  }

  const inventoryItems = getInventoryItems();
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));
  const recalculatedHpp = calculateRecipeHpp(recipe, invMap);
  const currentProducts = getProducts();
  const targetProduct = currentProducts.find((p) => p.id === productId);

  const { data: prodRow, error } = await client
    .from('menu_items')
    .update({
      previous_hpp: targetProduct?.hpp || 0,
      hpp: recalculatedHpp,
      updated_by: actor,
    })
    .eq('id', productId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyinkronkan HPP produk ke database.',
        'Failed to sync product COGS to database.',
      ),
    );
  }

  const updatedProduct = mapProductFromDb(prodRow);
  const nextProducts = currentProducts.map((p) =>
    p.id === productId ? updatedProduct : p,
  );
  dbState.products = nextProducts;
  emitDataSync('products');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: nextProducts }));
  }

  return {
    products: nextProducts,
    recalculatedHpp,
  };
}

export async function consumeInventoryForTransaction(
  transaction,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  const effectiveLines =
    Array.isArray(transaction?.menuItems) && transaction.menuItems.length > 0
      ? transaction.menuItems
      : transaction?.menuItemId || transaction?.productName
        ? [
            {
              productId: transaction.menuItemId || null,
              productName: transaction.productName || null,
              quantity: transaction.qty || 1,
            },
          ]
        : [];

  if (
    !transaction?.id ||
    transaction.type !== 'income' ||
    transaction.status === 'cancelled' ||
    effectiveLines.length === 0
  ) {
    return { skipped: true, reason: 'no_menu_items' };
  }

  if (transaction.inventoryConsumed?.consumed && !transaction.inventoryConsumed?.reversed) {
    return { skipped: true, reason: 'already_consumed' };
  }
  const existingMem = consumedTransactionsLedger[transaction.id];
  if (existingMem?.consumed && !existingMem?.reversed) {
    return { skipped: true, reason: 'already_consumed' };
  }

  let recipes = getRecipes();
  if (recipes.length === 0) {
    recipes = await fetchRecipes().catch(() => []);
  }
  let inventoryItems = getInventoryItems();
  if (inventoryItems.length === 0) {
    await fetchInventoryOverview().catch(() => null);
    inventoryItems = getInventoryItems();
  }
  const productsList = getProducts();
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));

  const deductionsByItem = {};
  for (const soldLine of effectiveLines) {
    const qtySold = Math.max(0, Number(soldLine.quantity) || 0);
    if (qtySold === 0) continue;

    const resolvedProductId =
      soldLine.productId ||
      productsList.find(
        (p) =>
          soldLine.productName &&
          String(p.name || '').trim().toLowerCase() ===
            String(soldLine.productName).trim().toLowerCase(),
      )?.id ||
      null;

    const recipe = recipes.find(
      (r) =>
        r.isActive !== false &&
        ((resolvedProductId && r.productId === resolvedProductId) ||
          (soldLine.productName &&
            String(r.name || '').trim().toLowerCase() ===
              String(soldLine.productName).trim().toLowerCase())),
    );
    if (!recipe || !Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
      continue;
    }

    const yieldQty = Math.max(1, Number(recipe.yieldQuantity) || 1);
    const batchMultiplier = qtySold / yieldQty;

    for (const ing of recipe.ingredients) {
      const invItem = invMap[ing.inventoryItemId];
      if (!invItem) continue;

      const packMassGrams = Number(invItem.packMassGrams) || 0;
      const yieldFactor = Math.max(0.01, Number(ing.yieldFactor) || 1);
      let baseQtyNeeded = 0;

      if (packMassGrams > 0) {
        const gramsNeeded = convertUnitQuantity(ing.quantity, ing.unit, 'g');
        if (gramsNeeded !== null) {
          baseQtyNeeded = (gramsNeeded / yieldFactor / packMassGrams) * batchMultiplier;
        }
      } else {
        const converted = convertUnitQuantity(ing.quantity, ing.unit, invItem.unit);
        if (converted !== null) {
          baseQtyNeeded = (converted / yieldFactor) * batchMultiplier;
        }
      }

      if (baseQtyNeeded > 0) {
        deductionsByItem[invItem.id] =
          (deductionsByItem[invItem.id] || 0) + baseQtyNeeded;
      }
    }
  }

  const consumedRecords = [];
  for (const [invItemId, totalNeeded] of Object.entries(deductionsByItem)) {
    const latestItems = getInventoryItems();
    const targetItem = latestItems.find((i) => i.id === invItemId);
    if (!targetItem) continue;

    const roundedNeed = Number(totalNeeded.toFixed(4));
    const safeDeduct = Math.min(targetItem.quantity, roundedNeed);
    if (safeDeduct <= 0) continue;

    await recordStockAdjustment(
      invItemId,
      {
        type: 'production_out',
        quantity: safeDeduct,
        unit: targetItem.unit,
        reason: `Pemakaian resep penjualan POS (${transaction.description})`,
        referenceId: transaction.id,
      },
      actor,
    );
    consumedRecords.push({
      inventoryItemId: invItemId,
      quantity: safeDeduct,
      unit: targetItem.unit,
    });
  }

  const ledgerEntry = {
    consumed: true,
    reversed: false,
    items: consumedRecords,
    consumedAt: toWibIsoString(),
  };
  consumedTransactionsLedger[transaction.id] = ledgerEntry;

  return {
    skipped: false,
    consumedRecords,
    inventoryConsumed: ledgerEntry,
  };
}

export async function reverseInventoryForVoidedTransaction(
  transactionId,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  if (!transactionId) return { skipped: true };
  const trxRecord = (dbState.transactions || []).find((t) => t.id === transactionId);
  const entry = trxRecord?.inventoryConsumed || consumedTransactionsLedger[transactionId];
  if (!entry || !entry.consumed || entry.reversed) {
    return { skipped: true };
  }

  for (const record of entry.items || []) {
    if (record.quantity <= 0) continue;
    await recordStockAdjustment(
      record.inventoryItemId,
      {
        type: 'void_reversal',
        quantity: record.quantity,
        unit: record.unit,
        reason: `Pengembalian stok pembatalan (Void) transaksi ${transactionId}`,
        referenceId: transactionId,
      },
      actor,
    );
  }

  consumedTransactionsLedger[transactionId] = {
    ...entry,
    reversed: true,
    reversedAt: toWibIsoString(),
  };

  return { skipped: false };
}
