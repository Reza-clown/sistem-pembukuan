const MASS_TO_GRAMS = {
  g: 1,
  gram: 1,
  gr: 1,
  kg: 1000,
};

const VOLUME_TO_ML = {
  ml: 1,
  l: 1000,
  liter: 1000,
};

function normalizeUnitKey(unit) {
  return String(unit ?? '')
    .trim()
    .toLowerCase();
}

export function getUnitFamily(unit) {
  const key = normalizeUnitKey(unit);
  if (key in MASS_TO_GRAMS) return 'mass';
  if (key in VOLUME_TO_ML) return 'volume';
  return key ? `count:${key}` : 'unknown';
}

export function areUnitsCompatible(unitA, unitB) {
  const famA = getUnitFamily(unitA);
  const famB = getUnitFamily(unitB);
  if (famA === 'unknown' || famB === 'unknown') return false;
  return famA === famB;
}

export function convertUnitQuantity(quantity, fromUnit, toUnit) {
  const numericQty = Number(quantity);
  if (!Number.isFinite(numericQty)) return null;

  const fromKey = normalizeUnitKey(fromUnit);
  const toKey = normalizeUnitKey(toUnit);
  if (!fromKey || !toKey) return null;
  if (fromKey === toKey) return numericQty;

  if (fromKey in MASS_TO_GRAMS && toKey in MASS_TO_GRAMS) {
    return (numericQty * MASS_TO_GRAMS[fromKey]) / MASS_TO_GRAMS[toKey];
  }
  if (fromKey in VOLUME_TO_ML && toKey in VOLUME_TO_ML) {
    return (numericQty * VOLUME_TO_ML[fromKey]) / VOLUME_TO_ML[toKey];
  }
  return null;
}

export function resolveEffectiveMinStock(item) {
  if (typeof item === 'number') {
    return Math.max(0, Number(item) || 0);
  }
  return Math.max(0, Number(item?.minStock) || 0);
}

export function resolveStockStatus(quantity, minStock) {
  const qty = Number(quantity) || 0;
  const min = Number(minStock) || 0;
  if (qty <= 0) return 'empty';
  if (qty <= min) return 'low';
  return 'safe';
}

export function calculateItemAssetValue(item) {
  if (!item) return 0;
  const qty = Math.max(0, Number(item.quantity) || 0);
  const cost = Math.max(0, Number(item.costPerUnit) || 0);
  return Math.round(qty * cost);
}

export function calculateRecommendedRestock(item, pendingPoQty = 0) {
  if (!item) return 0;
  const current = Math.max(0, Number(item.quantity) || 0);
  const minStock = Math.max(0, Number(item.minStock) || 0);
  const maxStock = Math.max(Number(item.maxStock) || minStock * 2, minStock);
  const pending = Math.max(0, Number(pendingPoQty) || 0);
  const needed = maxStock - current - pending;
  return Math.max(0, Number(needed.toFixed(2)));
}

export function calculateProductProfit(sellingPrice, hpp) {
  const price = Number(sellingPrice) || 0;
  const cost = Number(hpp) || 0;
  return Math.round(price - cost);
}

export function calculateGrossMargin(sellingPrice, hpp) {
  const price = Number(sellingPrice) || 0;
  if (price <= 0) return 0;
  const profit = calculateProductProfit(price, hpp);
  const margin = (profit / price) * 100;
  return Number(margin.toFixed(1));
}

export function resolveProductHpp(product) {
  if (!product) return 0;
  const buyPrice = Number(product.buyPrice ?? product.buy_price);
  if (Number.isFinite(buyPrice) && buyPrice > 0) {
    return Math.round(buyPrice);
  }
  return Math.max(0, Math.round(Number(product.hpp ?? product.costPrice) || 0));
}

export const resolveProductBuyPrice = resolveProductHpp;

export function buildProductLookup(products = []) {
  const byId = new Map();
  const byName = new Map();
  for (const prod of products || []) {
    if (!prod) continue;
    if (prod.id) byId.set(String(prod.id), prod);
    const nameKey = String(prod.name || '').trim().toLowerCase();
    if (nameKey) byName.set(nameKey, prod);
  }
  return { byId, byName };
}

export function calculateTransactionProductProfit(trx, productLookup = null) {
  if (!trx || trx.status === 'cancelled' || trx.status === 'draft' || trx.type === 'expense') {
    return { profit: 0, costTotal: 0, hppTotal: 0, revenue: 0 };
  }

  const grossRevenue = Math.round(
    Number(trx.total_amount ?? trx.totalAmount ?? trx.finalAmount ?? trx.amount) || 0,
  );
  const taxAmount = Math.max(
    0,
    Math.round(Number(trx.tax_amount ?? trx.taxAmount) || 0),
  );
  const revenue = Math.max(0, grossRevenue - taxAmount);

  // Prefer persisted cost_total snapshot when available (> 0)
  const storedCostTotal = Math.round(
    Number(trx.costTotal ?? trx.cost_total ?? 0) || 0,
  );
  if (storedCostTotal > 0) {
    return {
      profit: Math.round(revenue - storedCostTotal),
      costTotal: storedCostTotal,
      hppTotal: storedCostTotal,
      revenue,
    };
  }

  const byId = productLookup?.byId;
  const byName = productLookup?.byName;
  const findProduct = (id, name) => {
    if (id && byId?.has(String(id))) return byId.get(String(id));
    const key = String(name || '').trim().toLowerCase();
    if (key && byName?.has(key)) return byName.get(key);
    return null;
  };

  let costTotal = 0;
  const lines = Array.isArray(trx.menuItems)
    ? trx.menuItems
    : Array.isArray(trx.menu_items)
      ? trx.menu_items
      : [];

  if (lines.length > 0) {
    for (const line of lines) {
      if (!line) continue;
      const qty = Math.max(0, Number(line.quantity ?? line.qty) || 0);
      if (qty <= 0) continue;
      const snapshotCost = Math.max(
        0,
        Math.round(
          Number(
            line.buyPrice ??
              line.buy_price ??
              line.unitBuyPrice ??
              line.unit_buy_price ??
              line.costPrice ??
              line.cost_price ??
              line.hpp,
          ) || 0,
        ),
      );
      const matched = findProduct(
        line.productId ?? line.product_id,
        line.productName ?? line.product_name ?? line.name,
      );
      const catalogCost = matched ? resolveProductHpp(matched) : 0;
      const unitCost = snapshotCost > 0 ? snapshotCost : catalogCost;
      costTotal += Math.round(unitCost * qty);
    }
  } else {
    const unitBuySnapshot = Math.max(
      0,
      Math.round(Number(trx.unitBuyPrice ?? trx.unit_buy_price) || 0),
    );
    const matched = findProduct(
      trx.menuItemId ?? trx.menu_item_id,
      trx.productName ?? trx.product_name,
    );
    const qty = Math.max(1, Number(trx.qty) || 1);
    const unitCost =
      unitBuySnapshot > 0
        ? unitBuySnapshot
        : matched
          ? resolveProductHpp(matched)
          : 0;
    if (unitCost > 0) {
      costTotal += Math.round(unitCost * qty);
    }
  }

  return {
    profit: Math.round(revenue - costTotal),
    costTotal,
    hppTotal: costTotal,
    revenue,
  };
}

export function calculateInventoryKpis({
  products = [],
  inventoryItems = [],
  lowStockThreshold = null,
}) {
  const activeProducts = products.filter(
    (p) => p.isActive !== false && p.salesType !== 'inactive',
  );
  const outOfStockProductsCount = activeProducts.filter(
    (p) => Number(p.stock ?? p.stockQty ?? 0) <= 0,
  ).length;
  const readyProductsCount = activeProducts.filter(
    (p) => p.salesType === 'ready' && Number(p.stock ?? p.stockQty ?? 0) > 0,
  ).length;
  const preorderProductsCount = activeProducts.filter(
    (p) => p.salesType === 'preorder',
  ).length;
  const newProductsThisMonthCount = activeProducts.filter(
    (p) => p.isNewThisMonth === true,
  ).length;

  const activeInventory = inventoryItems.filter((item) => item.isActive !== false);
  const lowStockInventory = activeInventory.filter((item) => {
    const effMin = resolveEffectiveMinStock(item, lowStockThreshold);
    const status = resolveStockStatus(item.quantity, effMin);
    return status === 'low' || status === 'empty';
  });
  const lowStockTrackedProducts = activeProducts.filter((prod) => {
    const stockVal = Number(prod.stock ?? prod.stockQty ?? 0);
    const minVal = Number(prod.minStock ?? 10);
    const status = resolveStockStatus(stockVal, minVal);
    return status === 'low' || status === 'empty';
  });
  const lowStockItems = [...lowStockTrackedProducts, ...lowStockInventory];

  let rawMaterialAssetValue = 0;
  let packagingAssetValue = 0;
  for (const item of activeInventory) {
    const val = calculateItemAssetValue(item);
    if (item.type === 'packaging') {
      packagingAssetValue += val;
    } else {
      rawMaterialAssetValue += val;
    }
  }
  const materialAssetValue = rawMaterialAssetValue + packagingAssetValue;

  let finishedProductAssetValue = 0;
  for (const prod of activeProducts) {
    const preparedQty = Math.max(
      0,
      Number(prod.stock ?? prod.stockQty ?? prod.preparedStock) || 0,
    );
    if (preparedQty > 0) {
      const hpp = resolveProductHpp(prod);
      finishedProductAssetValue += Math.round(preparedQty * hpp);
    }
  }

  const totalAssetValue =
    materialAssetValue + finishedProductAssetValue;

  const margins = activeProducts
    .filter((p) => (Number(p.sellingPrice) || 0) > 0)
    .map((p) => {
      const hpp = resolveProductHpp(p);
      return calculateGrossMargin(p.sellingPrice, hpp);
    });

  const averageGrossMargin =
    margins.length > 0
      ? Number(
          (margins.reduce((sum, m) => sum + m, 0) / margins.length).toFixed(1),
        )
      : 0;

  return {
    activeProductsCount: activeProducts.length,
    readyProductsCount,
    outOfStockProductsCount,
    preorderProductsCount,
    newProductsThisMonthCount,
    lowStockCount: lowStockItems.length,
    lowStockItems,
    rawMaterialAssetValue,
    packagingAssetValue,
    materialAssetValue,
    finishedProductAssetValue,
    totalAssetValue,
    averageGrossMargin,
  };
}
