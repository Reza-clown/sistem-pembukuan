// Centralized camelCase <-> snake_case row mappers between React UI models and PostgreSQL tables.
import { cleanNotificationCopy } from '../utils/stockNotifications.js';

const num = (value, fallback = 0) => {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const nullableNum = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const nullableUuid = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
};

const stripUndefined = (obj) => {
  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      out[key] = val;
    }
  }
  return out;
};

const DEFAULT_DISCOUNT_PRESETS = [];

function normalizeDiscountPresets(rawPresets) {
  if (!Array.isArray(rawPresets)) return DEFAULT_DISCOUNT_PRESETS;
  return rawPresets
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const type = item.type === 'percent' ? 'percent' : 'fixed';
      const rawVal = Math.max(0, num(item.value, 0));
      const value = type === 'percent' ? Math.min(100, rawVal) : Math.round(rawVal);
      const label = String(item.label || '').trim();
      if (!label || value <= 0) return null;
      return {
        id: String(item.id || `disc-${idx}-${Date.now()}`).trim(),
        label,
        type,
        value,
      };
    })
    .filter(Boolean);
}

// ─── Store Profile & Single-Store Settings ───────────────────────────────────
export function mapStoreSettingsFromDb(row) {
  if (!row) return null;
  const rawBookkeeping =
    row.bookkeeping && typeof row.bookkeeping === 'object' ? row.bookkeeping : {};
  const rawShu =
    row.shu_config && typeof row.shu_config === 'object' ? row.shu_config : {};
  const rawProfile =
    row.profile && typeof row.profile === 'object' ? row.profile : {};
  const rawPos = row.pos && typeof row.pos === 'object' ? row.pos : {};

  const rawOfficialName =
    rawProfile.name ||
    row.store_name ||
    row.display_name ||
    'PumpkinutFood Khas Cepu';
  const normalizedOfficialName =
    String(rawOfficialName).trim().toLowerCase() === 'gerai produksi khas cepu'
      ? 'PumpkinutFood Khas Cepu'
      : rawOfficialName;

  const mergedProfile = {
    ...rawProfile,
    code: rawProfile.code ?? row.store_code ?? '',
    name: normalizedOfficialName,
    displayName: normalizedOfficialName,
    shortName: rawProfile.shortName || row.short_name || 'Khas Cepu',
    address: rawProfile.address ?? row.address ?? '',
    city: rawProfile.city || row.city || '',
    postalCode: rawProfile.postalCode || row.postal_code || '',
    phone: rawProfile.phone ?? row.phone ?? '',
    email: rawProfile.email ?? row.email ?? '',
    instagram: rawProfile.instagram ?? row.instagram ?? '',
    openingHoursText:
      rawProfile.openingHoursText !== undefined
        ? String(rawProfile.openingHoursText)
        : '',
    category: rawProfile.category || row.category || 'traditional_snacks',
    operationalStatus:
      rawProfile.operationalStatus || row.operational_status || 'open',
    timezone: rawProfile.timezone || row.timezone || 'Asia/Jakarta',
  };

  const drawers =
    Array.isArray(rawPos.drawers) && rawPos.drawers.length > 0
      ? rawPos.drawers
      : Array.isArray(row.drawers) && row.drawers.length > 0
        ? row.drawers
        : ['Laci #01', 'Laci #02'];

  const monthlyRevenueTarget =
    row.daily_revenue_target !== undefined && row.daily_revenue_target !== null
      ? num(row.daily_revenue_target, 8000000)
      : num(
          rawBookkeeping.monthlyRevenueTarget ?? rawBookkeeping.dailyRevenueTarget,
          8000000,
        );
  const dailyRevenueTarget = monthlyRevenueTarget;
  const netMarginTarget =
    row.net_margin_target !== undefined && row.net_margin_target !== null
      ? num(row.net_margin_target, 32)
      : num(rawBookkeeping.netMarginTargetPct, 32);
  const bookClosingDay =
    row.book_closing_day !== undefined && row.book_closing_day !== null
      ? num(row.book_closing_day, 28)
      : num(rawBookkeeping.closingDayOfMonth, 28);
  const lowStockThreshold =
    row.low_stock_threshold !== undefined && row.low_stock_threshold !== null
      ? num(row.low_stock_threshold, 10)
      : num(rawBookkeeping.lowStockThresholdPct, 10);
  const shuReservePct = num(
    rawShu.reservePct ?? rawBookkeeping.shuReservePct,
    30,
  );
  const shuDistributionPct = num(
    rawShu.distributionPct ?? rawBookkeeping.shuDistributionPct,
    100 - shuReservePct,
  );

  const taxEnabled =
    row.tax_enabled !== undefined && row.tax_enabled !== null
      ? Boolean(row.tax_enabled)
      : Boolean(rawBookkeeping.taxEnabled ?? false);
  const taxRate = Math.max(
    0,
    Math.min(100, num(row.tax_rate ?? rawBookkeeping.taxRate, 11)),
  );
  const qrisImageUrl = String(
    row.qris_image_url ?? rawPos.qrisImageUrl ?? '',
  ).trim();

  const discountEnabled = row.discount_enabled !== false;
  const discountDefaultType = 'percent';
  const allowCashierManualDiscount = row.allow_cashier_manual_discount !== false;
  const cashierMaxDiscountPercent = Math.max(
    0,
    Math.min(100, num(row.cashier_max_discount_percent, 20)),
  );

  const rawOwner =
    row.owner && typeof row.owner === 'object' ? { ...row.owner } : {};
  if (
    !rawOwner.roleId ||
    String(rawOwner.roleId).trim().toLowerCase() === 'owner gerai'
  ) {
    rawOwner.roleId = 'Pemilik Toko';
  }

  return {
    id: row.id ?? 1,
    monthlyRevenueTarget,
    dailyRevenueTarget,
    netMarginTarget,
    bookClosingDay,
    lowStockThreshold,
    shuConfig: {
      reservePct: shuReservePct,
      distributionPct: shuDistributionPct,
    },
    profile: mergedProfile,
    operatingHours: row.operating_hours || {},
    pos: {
      ...rawPos,
      drawers,
      qrisImageUrl,
    },
    receipt: {
      ...(row.receipt || {}),
      headerNote: '',
      showLogo: true,
      showAddressAndPhone: true,
      showCashierName: true,
      showSocialHandle: true,
    },
    taxEnabled,
    taxRate,
    bookkeeping: {
      ...rawBookkeeping,
      monthlyRevenueTarget,
      dailyRevenueTarget,
      netMarginTargetPct: netMarginTarget,
      lowStockThresholdPct: lowStockThreshold,
      closingDayOfMonth: bookClosingDay,
      shuReservePct,
      shuDistributionPct,
      taxEnabled,
      taxRate,
    },
    hardware: row.hardware || {},
    notifications: row.notifications || {},
    owner: rawOwner,
    system: {
      ...(row.system_prefs || {}),
      currencyWithSpace: true,
    },
    discountEnabled,
    allowCashierManualDiscount,
    cashierMaxDiscountPercent,
    discount: {
      enabled: discountEnabled,
      discountEnabled,
      defaultType: discountDefaultType,
      defaultValue: 0,
      allowCashierManual: allowCashierManualDiscount,
      allowCashierManualDiscount,
      cashierMaxPercent: cashierMaxDiscountPercent,
      cashierMaxDiscountPercent,
      cashierMaxAmount: 0,
      presets: normalizeDiscountPresets(row.discount_presets),
    },
    updatedBy: row.updated_by || 'System',
    updatedAt: row.updated_at,
  };
}

export function mapStoreSettingsToDb(settings) {
  const bookkeeping = settings.bookkeeping || {};
  const profile = settings.profile || {};
  const pos = settings.pos || {};
  const shuReserve = Math.max(
    0,
    Math.min(
      100,
      Math.round(num(bookkeeping.shuReservePct ?? settings.shuConfig?.reservePct, 30)),
    ),
  );
  const shuDistribution = Math.max(0, 100 - shuReserve);
  const monthlyRevenueTarget = Math.max(
    0,
    Math.round(
      num(
        bookkeeping.monthlyRevenueTarget ??
          bookkeeping.dailyRevenueTarget ??
          settings.monthlyRevenueTarget ??
          settings.dailyRevenueTarget,
        8000000,
      ),
    ),
  );
  const dailyRevenueTarget = monthlyRevenueTarget;
  const netMarginTarget = Math.max(
    0,
    Math.min(100, num(bookkeeping.netMarginTargetPct ?? settings.netMarginTarget, 32)),
  );
  const bookClosingDay = Math.max(
    1,
    Math.min(
      28,
      Math.round(num(bookkeeping.closingDayOfMonth ?? settings.bookClosingDay, 28)),
    ),
  );
  const lowStockThreshold = Math.max(
    1,
    Math.min(
      100,
      Math.round(num(bookkeeping.lowStockThresholdPct ?? settings.lowStockThreshold, 10)),
    ),
  );

  const drawers =
    Array.isArray(pos.drawers) && pos.drawers.length > 0
      ? pos.drawers
      : ['Laci #01', 'Laci #02'];
  const discount = settings.discount || {};
  const discountEnabled =
    discount.enabled !== undefined
      ? discount.enabled !== false
      : discount.discountEnabled !== undefined
        ? discount.discountEnabled !== false
        : settings.discountEnabled !== false;
  const discountDefaultType = 'percent';
  const allowCashierManualDiscount =
    discount.allowCashierManual !== undefined
      ? discount.allowCashierManual !== false
      : discount.allowCashierManualDiscount !== undefined
        ? discount.allowCashierManualDiscount !== false
        : settings.allowCashierManualDiscount !== false;
  const discountMaxPercent = Math.max(
    0,
    Math.min(
      100,
      num(
        discount.cashierMaxPercent ??
          discount.cashierMaxDiscountPercent ??
          settings.cashierMaxDiscountPercent,
        20,
      ),
    ),
  );
  const discountMaxAmount = 0;
  const discountPresets = [];

  const storeName = String(
    profile.name || profile.displayName || 'PumpkinutFood Khas Cepu',
  ).trim();
  const normalizedProfilePayload = {
    ...profile,
    code: String(profile.code ?? '').trim(),
    name: storeName,
    displayName: storeName,
    shortName: String(profile.shortName || storeName || 'Khas Cepu').trim(),
    address: String(profile.address || '').trim(),
    phone: String(profile.phone || '').trim(),
    instagram: String(profile.instagram || '').trim(),
    openingHoursText: String(profile.openingHoursText ?? '').trim(),
    timezone: profile.timezone || 'Asia/Jakarta',
    operationalStatus: 'open',
  };

  return {
    id: 1,
    store_code: normalizedProfilePayload.code,
    store_name: storeName,
    display_name: storeName,
    short_name: normalizedProfilePayload.shortName,
    address: normalizedProfilePayload.address,
    city: String(profile.city || '').trim(),
    postal_code: String(profile.postalCode || '').trim(),
    phone: normalizedProfilePayload.phone || null,
    email: String(profile.email || '').trim() || null,
    instagram: normalizedProfilePayload.instagram || null,
    category: profile.category || 'traditional_snacks',
    operational_status: 'open',
    timezone: normalizedProfilePayload.timezone,
    drawers,
    daily_revenue_target: dailyRevenueTarget,
    net_margin_target: netMarginTarget,
    book_closing_day: bookClosingDay,
    low_stock_threshold: lowStockThreshold,
    shu_config: {
      reservePct: shuReserve,
      distributionPct: shuDistribution,
    },
    profile: normalizedProfilePayload,
    operating_hours: settings.operatingHours || {},
    pos: {
      ...pos,
      drawers,
      discountDefaultValue: 0,
      qrisImageUrl: String(pos.qrisImageUrl || '').trim(),
    },
    receipt: {
      ...(settings.receipt || {}),
      invoicePrefix: 'INV',
      expensePrefix: 'EXP',
      headerNote: '',
      showLogo: true,
      showAddressAndPhone: true,
      showCashierName: true,
      showSocialHandle: true,
    },
    bookkeeping: {
      ...bookkeeping,
      monthlyRevenueTarget,
      dailyRevenueTarget,
      netMarginTargetPct: netMarginTarget,
      lowStockThresholdPct: lowStockThreshold,
      closingDayOfMonth: bookClosingDay,
      shuReservePct: shuReserve,
      shuDistributionPct: shuDistribution,
      taxEnabled: Boolean(bookkeeping.taxEnabled ?? settings.taxEnabled ?? false),
      taxRate: Math.max(
        0,
        Math.min(100, num(bookkeeping.taxRate ?? settings.taxRate, 11)),
      ),
    },
    tax_enabled: Boolean(bookkeeping.taxEnabled ?? settings.taxEnabled ?? false),
    tax_rate: Math.max(
      0,
      Math.min(100, num(bookkeeping.taxRate ?? settings.taxRate, 11)),
    ),
    qris_image_url: String(pos.qrisImageUrl || '').trim() || null,
    hardware: settings.hardware || {},
    notifications: settings.notifications || {},
    owner: settings.owner || {},
    system_prefs: {
      ...(settings.system || {}),
      currencyWithSpace: true,
    },
    discount_enabled: discountEnabled,
    discount_default_type: discountDefaultType,
    allow_cashier_manual_discount: allowCashierManualDiscount,
    cashier_max_discount_percent: discountMaxPercent,
    cashier_max_discount_amount: discountMaxAmount,
    discount_presets: discountPresets,
    updated_by: settings.updatedBy || 'Owner',
  };
}

// ─── RBAC Roles ──────────────────────────────────────────────────────────────
export function mapRoleFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    labelId: row.label_id,
    labelEn: row.label_en,
    descId: row.desc_id || '',
    descEn: row.desc_en || '',
    scopeId: row.scope_id || '',
    scopeEn: row.scope_en || '',
    capabilities: row.capabilities || {},
  };
}

// ─── Customers ───────────────────────────────────────────────────────────────
export const VALID_CUSTOMER_TYPES = ['Reguler', 'Member', 'Reseller'];

export function normalizeCustomerType(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'member') return 'Member';
  if (clean === 'reseller') return 'Reseller';
  return 'Reguler';
}

export function normalizeCustomerEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function mapCustomerFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: String(row.name || '').trim(),
    phone: row.phone ? String(row.phone).trim() : '',
    email: normalizeCustomerEmail(row.email),
    customerType: normalizeCustomerType(row.customer_type),
    address: row.address ? String(row.address).trim() : '',
    notes: row.notes ? String(row.notes).trim() : '',
    isActive: row.is_active !== false,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

export function mapCustomerToDb(customer) {
  const cleanPhone = String(customer.phone || '').trim();
  const cleanEmail = normalizeCustomerEmail(customer.email);
  const cleanAddress = String(customer.address || '').trim();
  const cleanNotes = String(customer.notes || '').trim();
  return {
    name: String(customer.name || '').trim(),
    phone: cleanPhone || null,
    email: cleanEmail || null,
    customer_type: normalizeCustomerType(customer.customerType),
    address: cleanAddress || null,
    notes: cleanNotes || null,
    is_active: customer.isActive !== false,
  };
}

// ─── Products, Inventory, Recipes, Stock Movements ───────────────────────────
export function mapProductFromDb(row) {
  if (!row) return null;
  const resolvedCategory = row.category || row.category_id || '';
  const resolvedStock = Math.max(0, num(row.stock ?? row.stock_qty, 0));
  const rawBuyPrice = num(row.buy_price, 0);
  const rawHpp = num(row.hpp, 0);
  const resolvedBuyPrice = Math.max(0, rawBuyPrice > 0 ? rawBuyPrice : rawHpp);
  return {
    id: row.id,
    name: row.name,
    type: row.type || 'menu',
    category: resolvedCategory,
    categoryId: resolvedCategory,
    description: row.description || '',
    sellingPrice: num(row.selling_price, 0),
    buyPrice: resolvedBuyPrice,
    hpp: resolvedBuyPrice,
    previousHpp: num(row.previous_hpp, 0),
    salesType: row.sales_type || 'ready',
    stock: resolvedStock,
    stockQty: resolvedStock,
    minStock: Math.max(0, num(row.min_stock, 10)),
    unit: row.unit || 'pcs',
    trackStock: row.track_stock !== false,
    isActive: row.is_active !== false,
    isNewThisMonth: Boolean(row.is_new_this_month),
    monthlySold: num(row.monthly_sold, 0),
    catalogOrder: num(row.catalog_order, 999),
    imageUrl: row.image_url ? String(row.image_url).trim() : null,
    recipeId: row.recipe_id || null,
    history: Array.isArray(row.history) ? row.history : [],
    createdBy: row.created_by || null,
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProductToDb(prd) {
  const resolvedCategory = String(
    prd.category || prd.categoryId || 'Penjualan Brownies',
  ).trim();
  const resolvedStock = Math.max(
    0,
    Math.round(num(prd.stock ?? prd.stockQty, 0)),
  );
  const resolvedBuyPrice = Math.max(
    0,
    Math.round(num(prd.buyPrice ?? prd.buy_price ?? prd.hpp, 0)),
  );
  return stripUndefined({
    id: prd.id || 'AUTO',
    name: prd.name,
    type: prd.type || 'menu',
    category: resolvedCategory,
    category_id: resolvedCategory,
    description: prd.description || null,
    selling_price: Math.max(0, Math.round(num(prd.sellingPrice, 0))),
    buy_price: resolvedBuyPrice,
    hpp: resolvedBuyPrice,
    previous_hpp: Math.max(0, Math.round(num(prd.previousHpp, 0))),
    sales_type: prd.salesType || 'ready',
    stock: resolvedStock,
    stock_qty: resolvedStock,
    min_stock: Math.max(0, Math.round(num(prd.minStock, 10))),
    unit: String(prd.unit || 'pcs').trim() || 'pcs',
    track_stock: prd.trackStock !== false,
    is_active: prd.isActive !== false,
    is_new_this_month: Boolean(prd.isNewThisMonth),
    monthly_sold: Math.max(0, Math.round(num(prd.monthlySold, 0))),
    catalog_order: Math.round(num(prd.catalogOrder, 999)),
    image_url: prd.imageUrl ? String(prd.imageUrl).trim() : null,
    recipe_id: prd.recipeId || null,
    history: Array.isArray(prd.history) ? prd.history : [],
    created_by: prd.createdBy || null,
    updated_by: prd.updatedBy || null,
  });
}

export function mapInventoryItemFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    type: row.type || 'raw_material',
    categoryId: row.category_id,
    quantity: num(row.quantity, 0),
    unit: row.unit,
    minStock: num(row.min_stock, 0),
    maxStock: num(row.max_stock, 0),
    costPerUnit: num(row.cost_per_unit, 0),
    packMassGrams: nullableNum(row.pack_mass_grams),
    receivedDate: row.received_date || '',
    expiryDate: row.expiry_date || '',
    storageLocation: row.storage_location || '',
    notes: row.notes || '',
    isActive: row.is_active !== false,
    catalogOrder: num(row.catalog_order, 999),
    iconKey: row.icon_key || 'ingredient',
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapInventoryItemToDb(item) {
  return {
    id: item.id || 'AUTO',
    name: item.name,
    type: item.type === 'packaging' ? 'packaging' : 'raw_material',
    category_id: item.categoryId || 'bahan_baku_inti',
    quantity: Math.max(0, num(item.quantity, 0)),
    unit: item.unit || 'kg',
    min_stock: Math.max(0, num(item.minStock, 0)),
    max_stock: Math.max(0, num(item.maxStock, 0)),
    cost_per_unit: Math.max(0, Math.round(num(item.costPerUnit, 0))),
    pack_mass_grams: nullableNum(item.packMassGrams),
    received_date: item.receivedDate || null,
    expiry_date: item.expiryDate || null,
    storage_location: item.storageLocation || null,
    notes: item.notes || null,
    is_active: item.isActive !== false,
    catalog_order: Math.round(num(item.catalogOrder, 999)),
    icon_key: item.iconKey || 'ingredient',
    updated_by: item.updatedBy || null,
  };
}

export function mapRecipeFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    productId: row.product_id,
    name: row.name,
    yieldQuantity: num(row.yield_quantity, 1),
    yieldUnit: row.yield_unit || 'Porsi',
    isActive: row.is_active !== false,
    ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
    revisionHistory: Array.isArray(row.revision_history) ? row.revision_history : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRecipeToDb(recipe) {
  return {
    id: recipe.id,
    product_id: recipe.productId,
    name: recipe.name,
    yield_quantity: num(recipe.yieldQuantity, 1),
    yield_unit: recipe.yieldUnit || 'Porsi',
    is_active: recipe.isActive !== false,
    ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
    revision_history: Array.isArray(recipe.revisionHistory)
      ? recipe.revisionHistory
      : [],
  };
}

export function mapStockMovementFromDb(row) {
  if (!row) return null;
  const stockBefore = num(row.stock_before, 0);
  const stockAfter = num(row.stock_after, 0);
  const changeQty =
    row.change_qty !== undefined && row.change_qty !== null
      ? num(row.change_qty, stockAfter - stockBefore)
      : stockAfter - stockBefore;
  const itemType =
    row.item_type || (row.menu_item_id ? 'menu' : 'ingredient');
  const itemId =
    row.item_id || row.menu_item_id || row.inventory_item_id || null;
  return {
    id: row.id,
    inventoryItemId: row.inventory_item_id || null,
    menuItemId: row.menu_item_id || null,
    itemType,
    itemId,
    itemName: row.item_name,
    type: row.type,
    quantity: num(row.quantity, Math.abs(changeQty)),
    changeQty,
    unit: row.unit,
    stockBefore,
    stockAfter,
    reason: row.reason || '',
    referenceId: row.reference_id || null,
    createdBy: row.created_by || 'System',
    createdAt: row.created_at,
  };
}

export function mapStockMovementToDb(mov) {
  const stockBefore = num(mov.stockBefore, 0);
  const stockAfter = num(mov.stockAfter, 0);
  const changeQty =
    mov.changeQty !== undefined && mov.changeQty !== null
      ? num(mov.changeQty, stockAfter - stockBefore)
      : stockAfter - stockBefore;
  const itemType =
    mov.itemType || (mov.menuItemId ? 'menu' : 'ingredient');
  const itemId =
    mov.itemId || mov.menuItemId || mov.inventoryItemId || null;
  return {
    id: mov.id,
    inventory_item_id: mov.inventoryItemId || null,
    menu_item_id: mov.menuItemId || null,
    item_type: itemType,
    item_id: itemId,
    item_name: mov.itemName,
    type: mov.type,
    quantity: num(mov.quantity, Math.abs(changeQty)),
    change_qty: changeQty,
    unit: mov.unit || 'pcs',
    stock_before: stockBefore,
    stock_after: stockAfter,
    reason: mov.reason || null,
    reference_id: mov.referenceId || null,
    created_by: mov.createdBy || null,
    created_at: mov.createdAt || new Date().toISOString(),
  };
}

function normalizeDbPaymentMethod(raw) {
  const val = String(raw || '').trim();
  const lower = val.toLowerCase();
  if (lower === 'qris') {
    return 'QRIS';
  }
  if (lower === 'tunai' || lower === 'cash' || lower === 'tunai (laci kasir)') {
    return 'Tunai';
  }
  return 'Transfer';
}

// ─── Transactions ────────────────────────────────────────────────────────────
export function normalizeTransactionDiscount(raw = {}) {
  const rawAmount = Number(raw.amount ?? raw.totalAmount ?? raw.total_amount ?? 0);
  const finalAmount = Number.isFinite(rawAmount)
    ? Math.max(0, Math.round(rawAmount))
    : 0;

  const rawDiscount = Number(raw.discountAmount ?? raw.discount_amount ?? 0);
  const discountAmount = Number.isFinite(rawDiscount)
    ? Math.max(0, Math.round(rawDiscount))
    : 0;

  const rawTax = Number(raw.taxAmount ?? raw.tax_amount ?? 0);
  const taxAmount = Number.isFinite(rawTax) ? Math.max(0, Math.round(rawTax)) : 0;

  const rawSubtotal = Number(raw.subtotal ?? raw.subtotalAmount ?? raw.subtotal_amount ?? 0);
  const hasExplicitSubtotal = Number.isFinite(rawSubtotal) && rawSubtotal > 0;

  const rawLabel = String(raw.discountLabel ?? raw.discount_label ?? '').trim();
  const discountLabel = discountAmount > 0 ? rawLabel || null : null;
  const displayDiscountLabel = discountAmount > 0 ? rawLabel || 'Diskon' : '';
  const subtotal = hasExplicitSubtotal
    ? Math.round(rawSubtotal)
    : Math.max(0, finalAmount - taxAmount + discountAmount);

  return {
    discountAmount,
    discountLabel,
    displayDiscountLabel,
    taxAmount,
    finalAmount,
    subtotal,
  };
}

export function mapTransactionFromDb(row) {
  if (!row) return null;
  const discountInfo = normalizeTransactionDiscount(row);
  const finalAmount = discountInfo.finalAmount;
  const paymentMethod = normalizeDbPaymentMethod(row.payment_method);
  const resolvedChannel = row.sales_channel || row.channel || null;
  const resolvedMenuItems = Array.isArray(row.menu_items)
    ? row.menu_items.map((item) => ({
        ...item,
        itemNote: item?.itemNote ?? item?.item_note ?? '',
      }))
    : [];
  const taxRate = num(row.tax_rate, 0);
  const taxAmount = discountInfo.taxAmount;
  const amountPaid =
    nullableNum(row.amount_paid) !== null
      ? Math.max(0, Math.round(num(row.amount_paid, 0)))
      : row.status === 'draft'
        ? 0
        : finalAmount;
  const changeAmount =
    nullableNum(row.change_amount) !== null
      ? Math.max(0, Math.round(num(row.change_amount, 0)))
      : Math.max(0, amountPaid - finalAmount);
  const resolvedRef = row.payment_ref || row.payment_reference || row.reference_code || null;

  return {
    id: row.id,
    userId: row.user_id || null,
    createdBy: row.created_by || null,
    cashierId: row.cashier_id || '',
    cashierName: row.cashier_name || '',
    type: row.type,
    category: row.category,
    categoryBadgeId: row.category_badge_id || row.category || '',
    categoryBadgeEn: row.category_badge_en || row.category || '',
    menuItemId: row.menu_item_id || null,
    productName: row.product_name || null,
    qty: nullableNum(row.qty),
    unitPrice: nullableNum(row.unit_price),
    unitBuyPrice: Math.max(0, num(row.unit_buy_price, 0)),
    costTotal: Math.max(0, num(row.cost_total, 0)),
    profit:
      nullableNum(row.profit) !== null
        ? num(row.profit, 0)
        : Math.round(finalAmount - Math.max(0, num(row.cost_total, 0))),
    discountAmount: discountInfo.discountAmount,
    discountLabel: discountInfo.discountLabel,
    displayDiscountLabel: discountInfo.displayDiscountLabel,
    taxRate,
    taxAmount,
    subtotal: discountInfo.subtotal,
    finalAmount,
    amount: finalAmount,
    amountPaid,
    changeAmount,
    channel: resolvedChannel,
    salesChannel: resolvedChannel,
    paymentMethod,
    bankAccount: row.bank_account || null,
    paymentAccountId: row.payment_account_id || null,
    paymentChannelId: row.payment_channel_id || null,
    paymentReference: resolvedRef,
    paymentRef: resolvedRef,
    referenceCode: resolvedRef,
    paymentStatus: row.payment_status || 'Lunas',
    settlementStatus: row.settlement_status || null,
    paymentDestinationLabel: row.payment_destination_label || null,
    paymentLabel:
      row.payment_label ||
      (paymentMethod === 'QRIS'
        ? 'QRIS'
        : paymentMethod === 'Tunai'
          ? 'Tunai'
          : 'Transfer Bank'),
    transactionDate: row.transaction_date,
    description: row.description,
    receiptNumber:
      row.receipt_number || row.invoice_number || row.transaction_code || row.id,
    transactionCode:
      row.transaction_code || row.invoice_number || row.receipt_number || row.id,
    invoiceNumber:
      row.invoice_number || row.transaction_code || row.receipt_number || row.id,
    customerId: row.customer_id || null,
    customerName: row.customer_name || '',
    notes: row.notes || '',
    menuItems: resolvedMenuItems,
    status: row.status || 'completed',
    voidReason: row.void_reason || null,
    voidedBy: row.voided_by || null,
    voidedAt: row.voided_at || null,
    auditTrail: Array.isArray(row.audit_trail) ? row.audit_trail : [],
    inventoryConsumed: row.inventory_consumed || null,
    isDemoSeed: Boolean(row.is_demo_seed),
    isHistoricalImport: Boolean(row.is_historical_import),
    subtotalAmount: discountInfo.subtotal,
    totalAmount: finalAmount,
    tahun: nullableNum(row.tahun),
    bulan: nullableNum(row.bulan),
    periode: row.periode || null,
    namaHari: row.nama_hari || null,
    isAkhirPekan: row.is_akhir_pekan,
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTransactionToDb(trx) {
  const finalAmount = Math.max(0, Math.round(num(trx.totalAmount ?? trx.amount, 0)));
  const discountAmount = Math.max(0, Math.round(num(trx.discountAmount, 0)));
  const taxRate = Math.max(0, num(trx.taxRate, 0));
  const taxAmount = Math.max(0, Math.round(num(trx.taxAmount, 0)));
  const subtotalAmount = Math.max(
    0,
    Math.round(
      num(trx.subtotal ?? trx.subtotalAmount, finalAmount - taxAmount + discountAmount),
    ),
  );
  const amountPaid = Math.max(
    0,
    Math.round(num(trx.amountPaid, trx.status === 'draft' ? 0 : finalAmount)),
  );
  const changeAmount = Math.max(
    0,
    Math.round(num(trx.changeAmount, Math.max(0, amountPaid - finalAmount))),
  );
  const paymentMethod = normalizeDbPaymentMethod(trx.paymentMethod);
  const bankAccount =
    paymentMethod === 'Transfer'
      ? trx.bankAccount ||
        (trx.paymentAccountId === 'ACC-MDR-4410'
          ? 'Mandiri'
          : trx.paymentAccountId === 'ACC-BCA-8821'
            ? 'BCA'
            : null)
      : null;
  const resolvedChannel =
    trx.type === 'income' ? trx.salesChannel || trx.channel || null : null;
  const resolvedRef = trx.paymentRef || trx.paymentReference || trx.referenceCode || null;
  const qtyNum = nullableNum(trx.qty);
  const effectiveQty = qtyNum !== null && qtyNum > 0 ? qtyNum : 1;
  const unitBuyPrice = Math.max(0, Math.round(num(trx.unitBuyPrice ?? trx.unit_buy_price, 0)));
  const rawCostTotal = num(trx.costTotal ?? trx.cost_total, -1);
  const costTotal =
    rawCostTotal >= 0
      ? Math.round(rawCostTotal)
      : Math.round(unitBuyPrice * effectiveQty);
  const rawProfit = nullableNum(trx.profit);
  const profit =
    rawProfit !== null ? Math.round(rawProfit) : Math.round(finalAmount - costTotal);

  return stripUndefined({
    id: trx.id || 'AUTO',
    user_id: nullableUuid(trx.userId),
    created_by: nullableUuid(trx.createdBy),
    cashier_id: trx.cashierId || null,
    cashier_name: trx.cashierName || null,
    type: trx.type === 'expense' ? 'expense' : 'income',
    category: String(trx.category || 'Penjualan Produk').trim(),
    category_badge_id: trx.categoryBadgeId || trx.category || null,
    category_badge_en: trx.categoryBadgeEn || trx.category || null,
    menu_item_id: trx.menuItemId ? String(trx.menuItemId).trim() : null,
    product_name: trx.productName ? String(trx.productName).trim() : null,
    qty: qtyNum,
    unit_price: nullableNum(trx.unitPrice),
    unit_buy_price: unitBuyPrice,
    cost_total: costTotal,
    profit,
    discount_amount: discountAmount,
    discount_label:
      discountAmount > 0 && trx.discountLabel
        ? String(trx.discountLabel).trim()
        : null,
    tax_rate: taxRate,
    tax_amount: taxAmount,
    amount: finalAmount,
    channel: resolvedChannel,
    sales_channel: resolvedChannel,
    payment_method: paymentMethod,
    bank_account: bankAccount,
    payment_account_id: paymentMethod === 'Transfer' ? trx.paymentAccountId || null : null,
    payment_channel_id: paymentMethod === 'Tunai' ? null : trx.paymentChannelId || null,
    payment_reference: resolvedRef,
    payment_ref: resolvedRef,
    reference_code: resolvedRef,
    payment_status: trx.paymentStatus || 'Lunas',
    settlement_status: trx.settlementStatus || null,
    payment_destination_label: trx.paymentDestinationLabel || null,
    payment_label: trx.paymentLabel || null,
    transaction_date: trx.transactionDate || new Date().toISOString(),
    description: trx.description || '',
    receipt_number: trx.receiptNumber || null,
    transaction_code: trx.transactionCode || null,
    invoice_number: trx.invoiceNumber || null,
    customer_id: nullableUuid(trx.customerId),
    customer_name:
      trx.customerName ||
      (trx.type === 'income' && !trx.customerId ? 'Pelanggan Umum' : null),
    notes: trx.notes || null,
    menu_items: Array.isArray(trx.menuItems) ? trx.menuItems : [],
    status: trx.status || 'completed',
    void_reason: trx.voidReason || null,
    voided_by: trx.voidedBy || null,
    voided_at: trx.voidedAt || null,
    audit_trail: Array.isArray(trx.auditTrail) ? trx.auditTrail : [],
    inventory_consumed: trx.inventoryConsumed || null,
    is_demo_seed: Boolean(trx.isDemoSeed),
    is_historical_import: Boolean(trx.isHistoricalImport),
    subtotal: subtotalAmount,
    subtotal_amount: subtotalAmount,
    total_amount: finalAmount,
    amount_paid: amountPaid,
    change_amount: changeAmount,
    updated_by: trx.updatedBy || null,
  });
}

// ─── Support Tickets, Notifications, Audit Logs ─────────────────────────────
export function mapSupportTicketFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id || null,
    category: row.category,
    priority: row.priority || 'normal',
    status: row.status || 'open',
    subject: row.subject,
    description: row.description,
    referenceLabel: row.reference_label || '',
    reporterName: row.reporter_name,
    reporterEmail: row.reporter_email,
    source: row.source || 'help_center',
    isDemoSeed: Boolean(row.is_demo_seed),
    diagnosticSummary: row.diagnostic_summary || '',
    messages: Array.isArray(row.messages) ? row.messages : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapSupportTicketToDb(tkt) {
  return {
    id: tkt.id,
    user_id: tkt.userId || null,
    category: tkt.category,
    priority: tkt.priority || 'normal',
    status: tkt.status || 'open',
    subject: tkt.subject,
    description: tkt.description,
    reference_label: tkt.referenceLabel || null,
    reporter_name: tkt.reporterName,
    reporter_email: tkt.reporterEmail,
    source: tkt.source || 'help_center',
    is_demo_seed: Boolean(tkt.isDemoSeed),
    diagnostic_summary: tkt.diagnosticSummary || null,
    messages: Array.isArray(tkt.messages) ? tkt.messages : [],
  };
}

export function mapNotificationFromDb(row) {
  if (!row) return null;
  const cleaned = cleanNotificationCopy({
    title: row.title || row.title_id || 'Notifikasi Toko',
    message: row.message || row.desc_id || '',
  });
  const title = cleaned.title || 'Notifikasi Toko';
  const message = cleaned.message || '';
  const isRead = Boolean(row.is_read ?? row.unread === false);
  return {
    id: row.id,
    title,
    titleId: title,
    titleEn: row.title_en || title,
    message,
    descId: message,
    descEn: row.desc_en || message,
    type: row.type || 'system',
    referenceId: row.reference_id || null,
    targetRoute: row.target_route || null,
    targetRoles: Array.isArray(row.target_roles) ? row.target_roles : null,
    dedupKey: row.dedup_key || null,
    isRead,
    unread: !isRead,
    readAt: row.read_at || null,
    createdAt: row.created_at,
  };
}

export function mapAuditLogFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    module: row.module,
    entityId: row.entity_id || null,
    category: row.category || '',
    action: row.action || '',
    actor: row.actor || 'System',
    target: row.target || '',
    summaryId: row.summary_id,
    summaryEn: row.summary_en || row.summary_id,
    at: row.created_at,
    createdAt: row.created_at,
  };
}
