import {
  INITIAL_RECIPES,
  INVENTORY_OUTLET_CONTEXT,
} from '../constants/inventoryData';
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
  getInventoryItems,
  recordStockAdjustment,
} from './inventoryService';
import {
  readJsonStorage,
  STORAGE_KEYS,
  writeJsonStorage,
} from './inventoryStorage';
import { getProducts } from './productService';

export const RECIPE_API_ENDPOINTS = {
  LIST: '/api/v1/recipes',
  CREATE: '/api/v1/recipes',
  DETAIL: '/api/v1/recipes/:id',
  UPDATE: '/api/v1/recipes/:id',
  COST: '/api/v1/recipes/:id/cost',
};

export function getRecipes() {
  const stored = readJsonStorage(STORAGE_KEYS.RECIPES, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(STORAGE_KEYS.RECIPES, INITIAL_RECIPES);
    return INITIAL_RECIPES;
  }
  return stored;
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
  await new Promise((resolve) => setTimeout(resolve, 170));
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

  let savedRecipe;
  let nextRecipes;
  if (existingRecipe) {
    savedRecipe = {
      ...existingRecipe,
      name: String(payload.name || targetProduct.name).trim(),
      yieldQuantity: Math.max(1, Number(payload.yieldQuantity) || 1),
      yieldUnit: String(payload.yieldUnit || 'Porsi').trim(),
      isActive: payload.isActive !== false,
      ingredients: normalizedIngredients,
      revisionHistory: [revisionEntry, ...(existingRecipe.revisionHistory || [])],
      updatedAt: nowIso,
    };
    nextRecipes = currentRecipes.map((r) =>
      r.id === existingRecipe.id ? savedRecipe : r,
    );
  } else {
    savedRecipe = {
      id: `RCP-${String(currentRecipes.length + 1).padStart(3, '0')}-${String(Date.now()).slice(-3)}`,
      productId: targetProduct.id,
      name: String(payload.name || targetProduct.name).trim(),
      yieldQuantity: Math.max(1, Number(payload.yieldQuantity) || 1),
      yieldUnit: String(payload.yieldUnit || 'Porsi').trim(),
      isActive: payload.isActive !== false,
      ingredients: normalizedIngredients,
      revisionHistory: [revisionEntry],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    nextRecipes = [savedRecipe, ...currentRecipes];
  }

  writeJsonStorage(STORAGE_KEYS.RECIPES, nextRecipes);

  // Update product HPP only; selling price never changes automatically unless explicitly requested.
  const nextProducts = currentProducts.map((p) => {
    if (p.id !== targetProduct.id) return p;
    return {
      ...p,
      recipeId: savedRecipe.id,
      previousHpp: p.hpp,
      hpp: newHpp,
      ...(payload.applySellingPrice && Number(payload.sellingPrice) > 0
        ? { sellingPrice: Math.round(Number(payload.sellingPrice)) }
        : {}),
      updatedAt: nowIso,
    };
  });
  writeJsonStorage(STORAGE_KEYS.PRODUCTS, nextProducts);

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
  await new Promise((resolve) => setTimeout(resolve, 120));
  const recipes = getRecipes();
  const recipe = recipes.find((r) => r.productId === productId);
  if (!recipe) {
    throw new Error('Produk ini belum memiliki resep aktif.');
  }

  const inventoryItems = getInventoryItems();
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));
  const recalculatedHpp = calculateRecipeHpp(recipe, invMap);
  const currentProducts = getProducts();
  const nowIso = toWibIsoString();

  const nextProducts = currentProducts.map((p) => {
    if (p.id !== productId) return p;
    return {
      ...p,
      previousHpp: p.hpp,
      hpp: recalculatedHpp,
      updatedAt: nowIso,
      updatedBy: actor,
    };
  });
  writeJsonStorage(STORAGE_KEYS.PRODUCTS, nextProducts);

  return {
    products: nextProducts,
    recalculatedHpp,
  };
}

/**
 * Idempotently deducts raw materials and packaging when a completed POS income transaction
 * includes linked catalog menuItems. Safe against API retries and incomplete recipes.
 */
export async function consumeInventoryForTransaction(
  transaction,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  if (
    !transaction?.id ||
    transaction.type !== 'income' ||
    transaction.status !== 'completed' ||
    !Array.isArray(transaction.menuItems) ||
    transaction.menuItems.length === 0
  ) {
    return { skipped: true, reason: 'no_menu_items' };
  }

  const ledgerMap = readJsonStorage(STORAGE_KEYS.CONSUMED_TRX_IDS, {});
  if (ledgerMap[transaction.id]?.consumed && !ledgerMap[transaction.id]?.reversed) {
    return { skipped: true, reason: 'already_consumed' };
  }

  const recipes = getRecipes();
  const inventoryItems = getInventoryItems();
  const invMap = Object.fromEntries(inventoryItems.map((i) => [i.id, i]));

  const deductionsByItem = {};
  for (const soldLine of transaction.menuItems) {
    const qtySold = Math.max(0, Number(soldLine.quantity) || 0);
    if (qtySold === 0) continue;

    const recipe = recipes.find(
      (r) => r.productId === soldLine.productId && r.isActive !== false,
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

  const updatedLedger = {
    ...ledgerMap,
    [transaction.id]: {
      consumed: true,
      reversed: false,
      items: consumedRecords,
      consumedAt: toWibIsoString(),
    },
  };
  writeJsonStorage(STORAGE_KEYS.CONSUMED_TRX_IDS, updatedLedger);

  return {
    skipped: false,
    consumedRecords,
  };
}

export async function reverseInventoryForVoidedTransaction(
  transactionId,
  actor = INVENTORY_OUTLET_CONTEXT.actorName,
) {
  if (!transactionId) return { skipped: true };
  const ledgerMap = readJsonStorage(STORAGE_KEYS.CONSUMED_TRX_IDS, {});
  const entry = ledgerMap[transactionId];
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

  writeJsonStorage(STORAGE_KEYS.CONSUMED_TRX_IDS, {
    ...ledgerMap,
    [transactionId]: {
      ...entry,
      reversed: true,
      reversedAt: toWibIsoString(),
    },
  });

  return { skipped: false };
}
