// Centralized camelCase <-> snake_case row mappers between React UI models and PostgreSQL tables.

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

export const TAX_DISCLAIMER_ID =
  'Kalkulasi pajak bersifat estimasi pembukuan gerai. Validasi akhir pelaporan SPTPD tetap mengacu pada akuntan atau konsultan pajak resmi.';
export const TAX_DISCLAIMER_EN =
  'Tax figures represent outlet bookkeeping estimates. Final SPTPD filing validation should be confirmed by a certified accountant or tax advisor.';

// ─── Outlets & Settings ──────────────────────────────────────────────────────
export function mapOutletFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    displayName: row.display_name || row.name,
    shortName: row.short_name || row.name,
    address: row.address || '',
    city: row.city || '',
    postalCode: row.postal_code || '',
    phone: row.phone || '',
    email: row.email || '',
    instagram: row.instagram || '',
    category: row.category || 'bakery_coffee',
    operationalStatus: row.operational_status || 'open',
    timezone: row.timezone || 'Asia/Jakarta',
    status: row.status || 'active',
    drawers: Array.isArray(row.drawers) ? row.drawers : ['Laci #01', 'Laci #02'],
    isDemoPrepared: false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapOutletToDb(item) {
  return {
    id: item.id,
    code: item.code || item.id,
    name: item.name,
    display_name: item.displayName || item.name || null,
    short_name: item.shortName || item.name || null,
    address: item.address || null,
    city: item.city || null,
    postal_code: item.postalCode || null,
    phone: item.phone || null,
    email: item.email || null,
    instagram: item.instagram || null,
    category: item.category || 'bakery_coffee',
    operational_status: item.operationalStatus || 'open',
    timezone: item.timezone || 'Asia/Jakarta',
    status: item.status || 'active',
    drawers: Array.isArray(item.drawers) ? item.drawers : ['Laci #01', 'Laci #02'],
  };
}

export function mapOutletSettingsFromDb(row) {
  if (!row) return null;
  const rawTaxExtras = row.tax_extras && typeof row.tax_extras === 'object' ? row.tax_extras : {};
  const rawBookkeeping = row.bookkeeping && typeof row.bookkeeping === 'object' ? row.bookkeeping : {};
  const rawShu = row.shu_config && typeof row.shu_config === 'object' ? row.shu_config : {};

  const taxEnabled =
    row.tax_enabled !== undefined
      ? Boolean(row.tax_enabled)
      : rawTaxExtras.taxEnabled !== undefined
        ? Boolean(rawTaxExtras.taxEnabled)
        : row.tax_scheme !== 'NON_PAJAK';
  const taxScheme = row.tax_scheme || rawTaxExtras.taxScheme || 'PBJT';
  const taxLabel = row.tax_label || rawTaxExtras.taxLabel || 'PB1';
  const taxRate =
    row.tax_rate !== undefined && row.tax_rate !== null
      ? num(row.tax_rate, 10)
      : num(rawTaxExtras.taxRate, 10);
  const taxDueDay =
    row.tax_due_day !== undefined && row.tax_due_day !== null
      ? num(row.tax_due_day, 15)
      : num(rawTaxExtras.taxDueDay, 15);
  const npwpd = row.npwpd ?? rawTaxExtras.npwpd ?? '';
  const taxPriceMode = row.tax_price_mode || rawTaxExtras.taxMode || 'exclusive';
  const serviceChargeRate =
    row.service_charge_rate !== undefined && row.service_charge_rate !== null
      ? num(row.service_charge_rate, 0)
      : num(rawTaxExtras.serviceChargePct, 0);

  const dailyRevenueTarget =
    row.daily_revenue_target !== undefined && row.daily_revenue_target !== null
      ? num(row.daily_revenue_target, 8000000)
      : num(rawBookkeeping.dailyRevenueTarget, 8000000);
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
  const shuReservePct = num(rawShu.reservePct ?? rawBookkeeping.shuReservePct, 30);
  const shuDistributionPct = num(
    rawShu.distributionPct ?? rawBookkeeping.shuDistributionPct,
    100 - shuReservePct,
  );

  return {
    outletId: row.outlet_id,
    taxEnabled,
    taxScheme,
    taxLabel,
    taxRate,
    taxDueDay,
    npwpd,
    taxPriceMode,
    serviceChargeRate,
    dailyRevenueTarget,
    netMarginTarget,
    bookClosingDay,
    lowStockThreshold,
    shuConfig: {
      reservePct: shuReservePct,
      distributionPct: shuDistributionPct,
    },
    profile: row.profile || {},
    operatingHours: row.operating_hours || {},
    pos: row.pos || {},
    receipt: row.receipt || {},
    taxExtras: {
      ...rawTaxExtras,
      taxEnabled,
      taxScheme,
      taxLabel,
      taxRate,
      taxDueDay,
      npwpd,
      taxMode: taxPriceMode,
      serviceChargePct: serviceChargeRate,
    },
    bookkeeping: {
      ...rawBookkeeping,
      dailyRevenueTarget,
      netMarginTargetPct: netMarginTarget,
      lowStockThresholdPct: lowStockThreshold,
      closingDayOfMonth: bookClosingDay,
      shuReservePct,
      shuDistributionPct,
    },
    hardware: row.hardware || {},
    notifications: row.notifications || {},
    owner: row.owner || {},
    system: row.system_prefs || {},
    updatedBy: row.updated_by || 'System',
    updatedAt: row.updated_at,
  };
}

export function mapOutletSettingsToDb(settings, outletId = 'OUTLET-001') {
  const taxExtras = settings.taxExtras || {};
  const bookkeeping = settings.bookkeeping || {};
  const shuReserve = Math.max(
    0,
    Math.min(100, Math.round(num(bookkeeping.shuReservePct ?? settings.shuConfig?.reservePct, 30))),
  );
  const shuDistribution = Math.max(0, 100 - shuReserve);
  const taxEnabled =
    settings.taxEnabled !== undefined
      ? Boolean(settings.taxEnabled)
      : taxExtras.taxEnabled !== undefined
        ? Boolean(taxExtras.taxEnabled)
        : true;
  const taxScheme = settings.taxScheme || taxExtras.taxScheme || 'PBJT';
  const taxLabel = settings.taxLabel || taxExtras.taxLabel || 'PB1';
  const taxRate = num(settings.taxRate ?? taxExtras.taxRate, 10);
  const taxDueDay = Math.max(
    1,
    Math.min(28, Math.round(num(settings.taxDueDay ?? taxExtras.taxDueDay, 15))),
  );
  const npwpd = String(settings.npwpd ?? taxExtras.npwpd ?? '').trim() || null;
  const taxPriceMode =
    (settings.taxPriceMode || taxExtras.taxMode) === 'inclusive'
      ? 'inclusive'
      : 'exclusive';
  const serviceChargeRate = Math.max(
    0,
    num(settings.serviceChargeRate ?? taxExtras.serviceChargePct, 0),
  );
  const dailyRevenueTarget = Math.max(
    0,
    Math.round(num(bookkeeping.dailyRevenueTarget ?? settings.dailyRevenueTarget, 8000000)),
  );
  const netMarginTarget = Math.max(
    0,
    Math.min(100, num(bookkeeping.netMarginTargetPct ?? settings.netMarginTarget, 32)),
  );
  const bookClosingDay = Math.max(
    1,
    Math.min(28, Math.round(num(bookkeeping.closingDayOfMonth ?? settings.bookClosingDay, 28))),
  );
  const lowStockThreshold = Math.max(
    1,
    Math.min(100, Math.round(num(bookkeeping.lowStockThresholdPct ?? settings.lowStockThreshold, 10))),
  );

  return {
    outlet_id: settings.outletId || outletId,
    tax_enabled: taxEnabled,
    tax_scheme: taxScheme,
    tax_label: taxLabel,
    tax_rate: taxRate,
    tax_due_day: taxDueDay,
    npwpd,
    tax_price_mode: taxPriceMode,
    service_charge_rate: serviceChargeRate,
    daily_revenue_target: dailyRevenueTarget,
    net_margin_target: netMarginTarget,
    book_closing_day: bookClosingDay,
    low_stock_threshold: lowStockThreshold,
    shu_config: {
      reservePct: shuReserve,
      distributionPct: shuDistribution,
    },
    profile: settings.profile || {},
    operating_hours: settings.operatingHours || {},
    pos: settings.pos || {},
    receipt: settings.receipt || {},
    tax_extras: {
      ...taxExtras,
      taxEnabled,
      taxScheme,
      taxLabel,
      taxRate,
      taxDueDay,
      npwpd: npwpd || '',
      taxMode: taxPriceMode,
      serviceChargePct: serviceChargeRate,
    },
    bookkeeping: {
      ...bookkeeping,
      dailyRevenueTarget,
      netMarginTargetPct: netMarginTarget,
      lowStockThresholdPct: lowStockThreshold,
      closingDayOfMonth: bookClosingDay,
      shuReservePct: shuReserve,
      shuDistributionPct: shuDistribution,
    },
    hardware: settings.hardware || {},
    notifications: settings.notifications || {},
    owner: settings.owner || {},
    system_prefs: settings.system || {},
    updated_by: settings.updatedBy || 'Owner',
  };
}

// ─── Staff & Permissions ─────────────────────────────────────────────────────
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

export function mapStaffFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    profileId: row.profile_id || row.auth_user_id || null,
    authUserId: row.auth_user_id || row.profile_id || null,
    userId: row.user_code || row.id,
    outletId: row.outlet_id,
    assignedOutletIds: Array.isArray(row.assigned_outlet_ids)
      ? row.assigned_outlet_ids
      : [row.outlet_id],
    name: row.name,
    initials: row.initials || row.name?.slice(0, 1)?.toUpperCase() || 'S',
    avatarTone: row.avatar_tone || 'amber',
    phone: row.phone || '',
    email: row.email || '',
    role: row.role || row.permission_role || 'cashier',
    roleId: row.role_id || row.role || 'Staff',
    roleEn: row.role_en || row.role || 'Staff',
    permissionRole: row.permission_role || row.role || 'cashier',
    position: row.position || '',
    responsibilityId: row.responsibility_id || '',
    responsibilityEn: row.responsibility_en || '',
    department: row.department || 'cashier',
    status: row.status || 'active',
    operationalStatus: row.operational_status || 'on_duty',
    statusBadgeId: row.status_badge_id || '',
    statusBadgeEn: row.status_badge_en || '',
    joinedAt: row.joined_at || null,
    defaultShiftId: row.default_shift_id || 'SHIFT-FLEX',
    shiftLabelId: row.shift_label_id || '',
    shiftLabelEn: row.shift_label_en || '',
    workDays: Array.isArray(row.work_days) ? row.work_days : [],
    shiftStartTime: row.shift_start_time || '08:00',
    shiftEndTime: row.shift_end_time || '17:00',
    isFlexibleShift: Boolean(row.is_flexible_shift),
    drawerCode: row.drawer_code || '-',
    hasHistory: Boolean(row.has_history),
    lastLoginAt: row.last_login_at || null,
    metrics: row.metrics || {
      transactionsCount: 0,
      transactionsTarget: 150,
      revenueHandled: 0,
      cashAccuracyPct: 100,
      serviceTimeMin: 0,
      attendanceRate: 100,
      weeklyTargetPct: 100,
    },
    passwordMeta: row.password_meta || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapStaffToDb(staff) {
  return {
    id: staff.id,
    auth_user_id: staff.authUserId || null,
    user_code: staff.userId || null,
    outlet_id: staff.outletId || 'OUTLET-001',
    assigned_outlet_ids: Array.isArray(staff.assignedOutletIds)
      ? staff.assignedOutletIds
      : [staff.outletId || 'OUTLET-001'],
    name: staff.name,
    initials: staff.initials || staff.name?.slice(0, 1)?.toUpperCase() || 'S',
    avatar_tone: staff.avatarTone || 'amber',
    phone: staff.phone || null,
    email: staff.email || null,
    role: staff.role || staff.permissionRole || 'cashier',
    role_id: staff.roleId || null,
    role_en: staff.roleEn || null,
    permission_role: staff.permissionRole || staff.role || 'cashier',
    position: staff.position || null,
    responsibility_id: staff.responsibilityId || null,
    responsibility_en: staff.responsibilityEn || null,
    department: staff.department || 'cashier',
    status: staff.status || 'active',
    operational_status: staff.operationalStatus || 'on_duty',
    status_badge_id: staff.statusBadgeId || null,
    status_badge_en: staff.statusBadgeEn || null,
    joined_at: staff.joinedAt || null,
    default_shift_id: staff.defaultShiftId || null,
    shift_label_id: staff.shiftLabelId || null,
    shift_label_en: staff.shiftLabelEn || null,
    work_days: Array.isArray(staff.workDays) ? staff.workDays : [],
    shift_start_time: staff.shiftStartTime || null,
    shift_end_time: staff.shiftEndTime || null,
    is_flexible_shift: Boolean(staff.isFlexibleShift),
    drawer_code: staff.drawerCode || '-',
    has_history: Boolean(staff.hasHistory),
    last_login_at: staff.lastLoginAt || null,
    metrics: staff.metrics || {},
    password_meta: staff.passwordMeta || {},
  };
}

// ─── Suppliers, Products, Inventory, Recipes, Stock Movements, POs ──────────
export function mapSupplierFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    outletId: row.outlet_id,
    name: row.name,
    category: row.category || 'raw_material',
    specialtyId: row.specialty_id || '',
    specialtyEn: row.specialty_en || '',
    contactPerson: row.contact_person || '',
    phone: row.phone || '',
    email: row.email || '',
    address: row.address || '',
    city: row.city || '',
    province: row.province || '',
    npwp: row.npwp || '',
    bankName: row.bank_name || '',
    bankAccountNumber: row.bank_account_number || '',
    bankAccountHolder: row.bank_account_holder || '',
    notes: row.notes || '',
    status: row.status || 'active',
    leadTimeDays: num(row.lead_time_days, 2),
    createdBy: row.created_by || 'Owner',
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapSupplierToDb(sup) {
  return {
    id: sup.id,
    code: sup.code || sup.id,
    outlet_id: sup.outletId || 'OUTLET-001',
    name: sup.name,
    category: sup.category || 'raw_material',
    specialty_id: sup.specialtyId || null,
    specialty_en: sup.specialtyEn || null,
    contact_person: sup.contactPerson || null,
    phone: sup.phone || null,
    email: sup.email || null,
    address: sup.address || null,
    city: sup.city || null,
    province: sup.province || null,
    npwp: sup.npwp || null,
    bank_name: sup.bankName || null,
    bank_account_number: sup.bankAccountNumber || null,
    bank_account_holder: sup.bankAccountHolder || null,
    notes: sup.notes || null,
    status: sup.status || 'active',
    lead_time_days: num(sup.leadTimeDays, 2),
    created_by: sup.createdBy || null,
    updated_by: sup.updatedBy || null,
  };
}

export function mapProductFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    sku: row.sku,
    name: row.name,
    type: row.type || 'menu',
    categoryId: row.category_id,
    description: row.description || '',
    imageSource: row.image_source || 'none',
    imageId: row.image_id || null,
    imagePath: row.image_path || null,
    imageMeta: row.image_meta || null,
    photoUrl: row.photo_url || null,
    sellingPrice: num(row.selling_price, 0),
    hpp: num(row.hpp, 0),
    previousHpp: num(row.previous_hpp, 0),
    salesType: row.sales_type || 'ready',
    isActive: row.is_active !== false,
    isNewThisMonth: Boolean(row.is_new_this_month),
    monthlySold: num(row.monthly_sold, 0),
    catalogOrder: num(row.catalog_order, 999),
    recipeId: row.recipe_id || null,
    iconKey: row.icon_key || 'pie',
    history: Array.isArray(row.history) ? row.history : [],
    createdBy: row.created_by || null,
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapProductToDb(prd) {
  return {
    id: prd.id,
    outlet_id: prd.outletId || 'OUTLET-001',
    sku: prd.sku,
    name: prd.name,
    type: prd.type || 'menu',
    category_id: prd.categoryId || 'kue_pastry',
    description: prd.description || null,
    image_source: prd.imageSource || 'none',
    image_id: prd.imageId || null,
    image_path: prd.imagePath || null,
    image_meta: prd.imageMeta || null,
    photo_url: prd.photoUrl || null,
    selling_price: Math.max(0, Math.round(num(prd.sellingPrice, 0))),
    hpp: Math.max(0, Math.round(num(prd.hpp, 0))),
    previous_hpp: Math.max(0, Math.round(num(prd.previousHpp, 0))),
    sales_type: prd.salesType || 'ready',
    is_active: prd.isActive !== false,
    is_new_this_month: Boolean(prd.isNewThisMonth),
    monthly_sold: Math.max(0, Math.round(num(prd.monthlySold, 0))),
    catalog_order: Math.round(num(prd.catalogOrder, 999)),
    recipe_id: prd.recipeId || null,
    icon_key: prd.iconKey || 'pie',
    history: Array.isArray(prd.history) ? prd.history : [],
    created_by: prd.createdBy || null,
    updated_by: prd.updatedBy || null,
  };
}

export function mapInventoryItemFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    sku: row.sku,
    name: row.name,
    type: row.type || 'raw_material',
    categoryId: row.category_id,
    quantity: num(row.quantity, 0),
    unit: row.unit,
    minStock: num(row.min_stock, 0),
    maxStock: num(row.max_stock, 0),
    costPerUnit: num(row.cost_per_unit, 0),
    packMassGrams: nullableNum(row.pack_mass_grams),
    supplierId: row.supplier_id || null,
    supplierName: row.supplier_name || '',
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
    id: item.id,
    outlet_id: item.outletId || 'OUTLET-001',
    sku: item.sku,
    name: item.name,
    type: item.type === 'packaging' ? 'packaging' : 'raw_material',
    category_id: item.categoryId || 'bahan_baku_inti',
    quantity: Math.max(0, num(item.quantity, 0)),
    unit: item.unit || 'kg',
    min_stock: Math.max(0, num(item.minStock, 0)),
    max_stock: Math.max(0, num(item.maxStock, 0)),
    cost_per_unit: Math.max(0, Math.round(num(item.costPerUnit, 0))),
    pack_mass_grams: nullableNum(item.packMassGrams),
    supplier_id: item.supplierId || null,
    supplier_name: item.supplierName || null,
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
    outletId: row.outlet_id || 'OUTLET-001',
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
    outlet_id: recipe.outletId || 'OUTLET-001',
    product_id: recipe.productId,
    name: recipe.name,
    yield_quantity: num(recipe.yieldQuantity, 1),
    yield_unit: recipe.yieldUnit || 'Porsi',
    is_active: recipe.isActive !== false,
    ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
    revision_history: Array.isArray(recipe.revisionHistory) ? recipe.revisionHistory : [],
  };
}

export function mapStockMovementFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id || 'OUTLET-001',
    inventoryItemId: row.inventory_item_id,
    itemName: row.item_name,
    itemSku: row.item_sku || '',
    type: row.type,
    quantity: num(row.quantity, 0),
    unit: row.unit,
    stockBefore: num(row.stock_before, 0),
    stockAfter: num(row.stock_after, 0),
    reason: row.reason || '',
    referenceId: row.reference_id || null,
    purchaseOrderId: row.purchase_order_id || null,
    poNumber: row.po_number || null,
    goodsReceiptId: row.goods_receipt_id || null,
    receiptNumber: row.receipt_number || null,
    supplierId: row.supplier_id || null,
    createdBy: row.created_by || 'System',
    createdAt: row.created_at,
  };
}

export function mapStockMovementToDb(mov) {
  return {
    id: mov.id,
    outlet_id: mov.outletId || 'OUTLET-001',
    inventory_item_id: mov.inventoryItemId,
    item_name: mov.itemName,
    item_sku: mov.itemSku || null,
    type: mov.type,
    quantity: num(mov.quantity, 0),
    unit: mov.unit || 'pcs',
    stock_before: num(mov.stockBefore, 0),
    stock_after: num(mov.stockAfter, 0),
    reason: mov.reason || null,
    reference_id: mov.referenceId || null,
    purchase_order_id: mov.purchaseOrderId || null,
    po_number: mov.poNumber || null,
    goods_receipt_id: mov.goodsReceiptId || null,
    receipt_number: mov.receiptNumber || null,
    supplier_id: mov.supplierId || null,
    created_by: mov.createdBy || null,
    created_at: mov.createdAt || new Date().toISOString(),
  };
}

export function mapPurchaseOrderFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    poNumber: row.po_number,
    outletId: row.outlet_id,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    supplierSnapshot: row.supplier_snapshot || {},
    orderDate: row.order_date,
    expectedDate: row.expected_date || null,
    status: row.status || 'ordered',
    notes: row.notes || '',
    items: Array.isArray(row.items) ? row.items : [],
    totalCost: num(row.total_cost, 0),
    receiptHistory: Array.isArray(row.receipt_history) ? row.receipt_history : [],
    createdBy: row.created_by || null,
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapPurchaseOrderToDb(po) {
  return {
    id: po.id,
    po_number: po.poNumber || po.id,
    outlet_id: po.outletId || 'OUTLET-001',
    supplier_id: po.supplierId || null,
    supplier_name: po.supplierName,
    supplier_snapshot: po.supplierSnapshot || {},
    order_date: po.orderDate,
    expected_date: po.expectedDate || null,
    status: po.status || 'ordered',
    notes: po.notes || null,
    items: Array.isArray(po.items) ? po.items : [],
    total_cost: Math.round(num(po.totalCost, 0)),
    receipt_history: Array.isArray(po.receiptHistory) ? po.receiptHistory : [],
    created_by: po.createdBy || null,
    updated_by: po.updatedBy || null,
  };
}

export function mapGoodsReceiptFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    receiptNumber: row.receipt_number,
    idempotencyKey: row.idempotency_key || null,
    purchaseOrderId: row.purchase_order_id,
    poNumber: row.po_number,
    outletId: row.outlet_id,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    supplierSnapshot: row.supplier_snapshot || {},
    receivedDate: row.received_date,
    receivedAt: row.received_at,
    actor: row.actor || null,
    notes: row.notes || '',
    items: Array.isArray(row.items) ? row.items : [],
    totalQuantity: num(row.total_quantity, 0),
    totalAmount: num(row.total_amount, 0),
    isDemoSeed: Boolean(row.is_demo_seed),
    createdAt: row.created_at,
  };
}

export function mapGoodsReceiptToDb(gr) {
  return {
    id: gr.id,
    receipt_number: gr.receiptNumber,
    idempotency_key: gr.idempotencyKey || null,
    purchase_order_id: gr.purchaseOrderId,
    po_number: gr.poNumber,
    outlet_id: gr.outletId || 'OUTLET-001',
    supplier_id: gr.supplierId || null,
    supplier_name: gr.supplierName,
    supplier_snapshot: gr.supplierSnapshot || {},
    received_date: gr.receivedDate,
    received_at: gr.receivedAt || new Date().toISOString(),
    actor: gr.actor || null,
    notes: gr.notes || null,
    items: Array.isArray(gr.items) ? gr.items : [],
    total_quantity: num(gr.totalQuantity, 0),
    total_amount: Math.round(num(gr.totalAmount, 0)),
    is_demo_seed: Boolean(gr.isDemoSeed),
  };
}

// ─── Transactions, Cash Register & Financial ─────────────────────────────────
export function mapTransactionFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    outletName: row.outlet_name || '',
    userId: row.user_id || null,
    cashierId: row.cashier_id || '',
    cashierName: row.cashier_name || '',
    type: row.type,
    category: row.category,
    categoryBadgeId: row.category_badge_id || '',
    categoryBadgeEn: row.category_badge_en || '',
    amount: num(row.amount, 0),
    paymentMethod: row.payment_method,
    paymentAccountId: row.payment_account_id || null,
    paymentChannelId: row.payment_channel_id || null,
    paymentReference: row.payment_reference || null,
    paymentStatus: row.payment_status || 'paid',
    settlementStatus: row.settlement_status || null,
    paymentDestinationLabel: row.payment_destination_label || null,
    paymentLabel: row.payment_label || '',
    transactionDate: row.transaction_date,
    description: row.description,
    receiptNumber: row.receipt_number || '',
    customerName: row.customer_name || '',
    notes: row.notes || '',
    menuItems: Array.isArray(row.menu_items) ? row.menu_items : [],
    status: row.status || 'completed',
    voidReason: row.void_reason || null,
    voidedBy: row.voided_by || null,
    voidedAt: row.voided_at || null,
    auditTrail: Array.isArray(row.audit_trail) ? row.audit_trail : [],
    inventoryConsumed: row.inventory_consumed || null,
    isDemoSeed: Boolean(row.is_demo_seed),
    excludeFromShiftDrawer: Boolean(row.exclude_from_shift_drawer),
    isTaxable: row.is_taxable !== false,
    subtotalAmount: num(row.subtotal_amount, num(row.amount, 0)),
    taxSchemeApplied: row.tax_scheme_applied || null,
    taxRateApplied: num(row.tax_rate_applied, 0),
    taxPriceMode: row.tax_price_mode || 'exclusive',
    taxAmount: num(row.tax_amount, 0),
    serviceChargeAmount: num(row.service_charge_amount, 0),
    totalAmount: num(row.total_amount, num(row.amount, 0)),
    updatedBy: row.updated_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTransactionToDb(trx) {
  const finalAmount = Math.max(0, Math.round(num(trx.totalAmount ?? trx.amount, 0)));
  const subtotalAmount = Math.max(0, Math.round(num(trx.subtotalAmount, finalAmount)));
  return {
    id: trx.id,
    outlet_id: trx.outletId || 'OUTLET-001',
    outlet_name: trx.outletName || null,
    user_id: trx.userId || null,
    cashier_id: trx.cashierId || null,
    cashier_name: trx.cashierName || null,
    type: trx.type,
    category: trx.category,
    category_badge_id: trx.categoryBadgeId || null,
    category_badge_en: trx.categoryBadgeEn || null,
    amount: finalAmount,
    payment_method: trx.paymentMethod === 'non_cash' ? 'non_cash' : 'cash',
    payment_account_id: trx.paymentAccountId || null,
    payment_channel_id: trx.paymentChannelId || null,
    payment_reference: trx.paymentReference || null,
    payment_status: trx.paymentStatus || 'paid',
    settlement_status: trx.settlementStatus || null,
    payment_destination_label: trx.paymentDestinationLabel || null,
    payment_label: trx.paymentLabel || null,
    transaction_date: trx.transactionDate || new Date().toISOString(),
    description: trx.description || '',
    receipt_number: trx.receiptNumber || null,
    customer_name: trx.customerName || null,
    notes: trx.notes || null,
    menu_items: Array.isArray(trx.menuItems) ? trx.menuItems : [],
    status: trx.status || 'completed',
    void_reason: trx.voidReason || null,
    voided_by: trx.voidedBy || null,
    voided_at: trx.voidedAt || null,
    audit_trail: Array.isArray(trx.auditTrail) ? trx.auditTrail : [],
    inventory_consumed: trx.inventoryConsumed || null,
    is_demo_seed: Boolean(trx.isDemoSeed),
    exclude_from_shift_drawer: Boolean(trx.excludeFromShiftDrawer),
    is_taxable: trx.isTaxable !== false,
    subtotal_amount: subtotalAmount,
    tax_scheme_applied: trx.taxSchemeApplied || null,
    tax_rate_applied: num(trx.taxRateApplied, 0),
    tax_price_mode: trx.taxPriceMode || 'exclusive',
    tax_amount: Math.max(0, Math.round(num(trx.taxAmount, 0))),
    service_charge_amount: Math.max(0, Math.round(num(trx.serviceChargeAmount, 0))),
    total_amount: finalAmount,
    updated_by: trx.updatedBy || null,
  };
}

export function mapTaxConfigFromDb(row) {
  if (!row) return null;
  return {
    outletId: row.outlet_id,
    schemeId: row.scheme_id,
    taxNameId: row.tax_name_id,
    taxNameEn: row.tax_name_en,
    shortCode: row.short_code,
    ratePct: num(row.rate_pct, 10),
    taxBaseMode: row.tax_base_mode,
    authorityId: row.authority_id || '',
    authorityEn: row.authority_en || '',
    dueDayOfMonth: num(row.due_day_of_month, 15),
    npwpd: row.npwpd || '',
    taxMode: row.tax_mode || 'exclusive',
    serviceChargePct: num(row.service_charge_pct, 0),
    roundingMode: row.rounding_mode || 'none',
    disclaimerId: TAX_DISCLAIMER_ID,
    disclaimerEn: TAX_DISCLAIMER_EN,
    updatedBy: row.updated_by || null,
    updatedAt: row.updated_at,
  };
}

export function mapTaxConfigToDb(cfg) {
  return {
    outlet_id: cfg.outletId || 'OUTLET-001',
    scheme_id: cfg.schemeId,
    tax_name_id: cfg.taxNameId,
    tax_name_en: cfg.taxNameEn,
    short_code: cfg.shortCode,
    rate_pct: num(cfg.ratePct, 10),
    tax_base_mode: cfg.taxBaseMode || 'gross_sales',
    authority_id: cfg.authorityId || null,
    authority_en: cfg.authorityEn || null,
    due_day_of_month: Math.round(num(cfg.dueDayOfMonth, 15)),
    npwpd: cfg.npwpd || null,
    tax_mode: cfg.taxMode || 'exclusive',
    service_charge_pct: num(cfg.serviceChargePct, 0),
    rounding_mode: cfg.roundingMode || 'none',
    updated_by: cfg.updatedBy || null,
  };
}

export function mapTaxPaymentFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    period: row.period,
    schemeId: row.scheme_id,
    taxTypeId: row.tax_type_id || '',
    taxTypeEn: row.tax_type_en || '',
    taxBaseAmount: num(row.tax_base_amount, 0),
    ratePct: num(row.rate_pct, 10),
    amountPaid: num(row.amount_paid, 0),
    paymentDate: row.payment_date,
    paymentMethodId: row.payment_method_id || '',
    paymentMethodEn: row.payment_method_en || '',
    referenceNumber: row.reference_number,
    reportingRef: row.reporting_ref || '',
    status: row.status || 'verified',
    recordedBy: row.recorded_by || '',
    notesId: row.notes_id || '',
    notesEn: row.notes_en || '',
    createdAt: row.created_at,
  };
}

export function mapTaxPaymentToDb(p) {
  return {
    id: p.id,
    outlet_id: p.outletId || 'OUTLET-001',
    period: p.period,
    scheme_id: p.schemeId,
    tax_type_id: p.taxTypeId || null,
    tax_type_en: p.taxTypeEn || null,
    tax_base_amount: Math.round(num(p.taxBaseAmount, 0)),
    rate_pct: num(p.ratePct, 10),
    amount_paid: Math.round(num(p.amountPaid, 0)),
    payment_date: p.paymentDate || new Date().toISOString(),
    payment_method_id: p.paymentMethodId || null,
    payment_method_en: p.paymentMethodEn || null,
    reference_number: p.referenceNumber,
    reporting_ref: p.reportingRef || null,
    status: p.status || 'verified',
    recorded_by: p.recordedBy || null,
    notes_id: p.notesId || null,
    notes_en: p.notesEn || null,
  };
}

// ─── Shifts, Attendance, Incentives ──────────────────────────────────────────
export function mapShiftTemplateFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    nameId: row.name_id,
    nameEn: row.name_en,
    shiftType: row.shift_type,
    startTime: row.start_time,
    endTime: row.end_time,
    breakMinutes: num(row.break_minutes, 45),
    requiredRoles: Array.isArray(row.required_roles) ? row.required_roles : [],
    minStaff: num(row.min_staff, 1),
    status: row.status || 'active',
    hasHistory: Boolean(row.has_history),
  };
}

export function mapShiftTemplateToDb(tpl) {
  return {
    id: tpl.id,
    outlet_id: tpl.outletId || 'OUTLET-001',
    name_id: tpl.nameId,
    name_en: tpl.nameEn,
    shift_type: tpl.shiftType,
    start_time: tpl.startTime,
    end_time: tpl.endTime,
    break_minutes: Math.round(num(tpl.breakMinutes, 45)),
    required_roles: Array.isArray(tpl.requiredRoles) ? tpl.requiredRoles : [],
    min_staff: Math.round(num(tpl.minStaff, 1)),
    status: tpl.status || 'active',
    has_history: Boolean(tpl.hasHistory),
  };
}

export function mapShiftAssignmentFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    staffId: row.staff_id,
    templateId: row.template_id,
    shiftType: row.shift_type,
    shiftNameId: row.shift_name_id,
    shiftNameEn: row.shift_name_en,
    startTime: row.start_time,
    endTime: row.end_time,
    breakMinutes: num(row.break_minutes, 45),
    workDate: row.work_date,
    status: row.status || 'scheduled',
  };
}

export function mapShiftAssignmentToDb(sa) {
  return {
    id: sa.id,
    outlet_id: sa.outletId || 'OUTLET-001',
    staff_id: sa.staffId,
    template_id: sa.templateId || null,
    shift_type: sa.shiftType || null,
    shift_name_id: sa.shiftNameId || null,
    shift_name_en: sa.shiftNameEn || null,
    start_time: sa.startTime,
    end_time: sa.endTime,
    break_minutes: Math.round(num(sa.breakMinutes, 45)),
    work_date: sa.workDate,
    status: sa.status || 'scheduled',
  };
}

export function mapAttendanceLogFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    outletId: row.outlet_id,
    shiftId: row.shift_id || null,
    workDate: row.work_date,
    checkInAt: row.check_in_at || null,
    breakStartAt: row.break_start_at || null,
    breakEndAt: row.break_end_at || null,
    checkOutAt: row.check_out_at || null,
    lateMinutes: num(row.late_minutes, 0),
    status: row.status || 'present',
    notes: row.notes || '',
    source: row.source || 'Sistem',
  };
}

export function mapAttendanceLogToDb(att) {
  return {
    id: att.id,
    staff_id: att.staffId,
    outlet_id: att.outletId || 'OUTLET-001',
    shift_id: att.shiftId || null,
    work_date: att.workDate,
    check_in_at: att.checkInAt || null,
    break_start_at: att.breakStartAt || null,
    break_end_at: att.breakEndAt || null,
    check_out_at: att.checkOutAt || null,
    late_minutes: Math.round(num(att.lateMinutes, 0)),
    status: att.status || 'present',
    notes: att.notes || null,
    source: att.source || null,
  };
}

export function mapIncentiveSchemeFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id || 'OUTLET-001',
    type: row.type,
    nameId: row.name_id,
    nameEn: row.name_en,
    targetLabelId: row.target_label_id || '',
    targetLabelEn: row.target_label_en || '',
    periodType: row.period_type || 'monthly',
    defaultAmount: num(row.default_amount, 0),
    eligibilityId: row.eligibility_id || '',
    eligibilityEn: row.eligibility_en || '',
    isActive: row.is_active !== false,
  };
}

export function mapIncentiveSchemeToDb(sch) {
  return {
    id: sch.id,
    outlet_id: sch.outletId || 'OUTLET-001',
    type: sch.type,
    name_id: sch.nameId,
    name_en: sch.nameEn,
    target_label_id: sch.targetLabelId || null,
    target_label_en: sch.targetLabelEn || null,
    period_type: sch.periodType || 'monthly',
    default_amount: Math.round(num(sch.defaultAmount, 0)),
    eligibility_id: sch.eligibilityId || null,
    eligibility_en: sch.eligibilityEn || null,
    is_active: sch.isActive !== false,
  };
}

export function mapIncentiveRecordFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    staffId: row.staff_id,
    outletId: row.outlet_id,
    incentiveType: row.incentive_type,
    titleId: row.title_id,
    titleEn: row.title_en,
    period: row.period,
    weekLabelId: row.week_label_id || '',
    weekLabelEn: row.week_label_en || '',
    metricSummaryId: row.metric_summary_id || '',
    metricSummaryEn: row.metric_summary_en || '',
    amount: num(row.amount, 0),
    status: row.status || 'pending',
    isWeeklyHighlight: Boolean(row.is_weekly_highlight),
    weeklyHighlightLabelId: row.weekly_highlight_label_id || '',
    weeklyHighlightLabelEn: row.weekly_highlight_label_en || '',
    approvedBy: row.approved_by || null,
    approvedAt: row.approved_at || null,
    paidBy: row.paid_by || null,
    paidAt: row.paid_at || null,
    rejectedBy: row.rejected_by || null,
    rejectedAt: row.rejected_at || null,
    rejectedReason: row.rejected_reason || null,
    createdAt: row.created_at,
  };
}

export function mapIncentiveRecordToDb(rec) {
  return {
    id: rec.id,
    staff_id: rec.staffId,
    outlet_id: rec.outletId || 'OUTLET-001',
    incentive_type: rec.incentiveType,
    title_id: rec.titleId,
    title_en: rec.titleEn,
    period: rec.period,
    week_label_id: rec.weekLabelId || null,
    week_label_en: rec.weekLabelEn || null,
    metric_summary_id: rec.metricSummaryId || null,
    metric_summary_en: rec.metricSummaryEn || null,
    amount: Math.round(num(rec.amount, 0)),
    status: rec.status || 'pending',
    is_weekly_highlight: Boolean(rec.isWeeklyHighlight),
    weekly_highlight_label_id: rec.weeklyHighlightLabelId || null,
    weekly_highlight_label_en: rec.weeklyHighlightLabelEn || null,
    approved_by: rec.approvedBy || null,
    approved_at: rec.approvedAt || null,
    paid_by: rec.paidBy || null,
    paid_at: rec.paidAt || null,
    rejected_by: rec.rejectedBy || null,
    rejected_at: rec.rejectedAt || null,
    rejected_reason: rec.rejectedReason || null,
  };
}

// ─── Reviews, Integrations, Webhooks, Complaints, Support Tickets ───────────
export function mapReviewFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    platform: row.platform,
    externalReviewId: row.external_review_id || null,
    reviewerName: row.reviewer_name,
    reviewerInitials: row.reviewer_initials || '',
    reviewerType: row.reviewer_type || 'Pelanggan',
    rating: num(row.rating, 5),
    ratingScale: num(row.rating_scale, 5),
    originalRating: nullableNum(row.original_rating),
    originalScale: nullableNum(row.original_scale),
    productId: row.product_id || null,
    productName: row.product_name || '',
    transactionId: row.transaction_id || null,
    receiptNumber: row.receipt_number || '',
    reviewText: row.review_text,
    validationStatus: row.validation_status || 'verified',
    flaggedForInspection: Boolean(row.flagged_for_inspection),
    isArchived: Boolean(row.is_archived),
    isDemoSeed: Boolean(row.is_demo_seed),
    sentiment: row.sentiment || {},
    response: row.response || {},
    sourceCreatedAt: row.source_created_at || row.created_at,
    auditLog: Array.isArray(row.audit_log) ? row.audit_log : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapReviewToDb(rev) {
  return {
    id: rev.id,
    outlet_id: rev.outletId || 'OUTLET-001',
    platform: rev.platform,
    external_review_id: rev.externalReviewId || null,
    reviewer_name: rev.reviewerName,
    reviewer_initials: rev.reviewerInitials || null,
    reviewer_type: rev.reviewerType || null,
    rating: num(rev.rating, 5),
    rating_scale: Math.round(num(rev.ratingScale, 5)),
    original_rating: nullableNum(rev.originalRating),
    original_scale: nullableNum(rev.originalScale),
    product_id: rev.productId || null,
    product_name: rev.productName || null,
    transaction_id: rev.transactionId || null,
    receipt_number: rev.receiptNumber || null,
    review_text: rev.reviewText,
    validation_status: rev.validationStatus || 'verified',
    flagged_for_inspection: Boolean(rev.flaggedForInspection),
    is_archived: Boolean(rev.isArchived),
    is_demo_seed: Boolean(rev.isDemoSeed),
    sentiment: rev.sentiment || {},
    response: rev.response || {},
    source_created_at: rev.sourceCreatedAt || rev.createdAt || new Date().toISOString(),
    audit_log: Array.isArray(rev.auditLog) ? rev.auditLog : [],
  };
}

export function mapReviewIntegrationFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    name: row.name,
    platform: row.platform,
    connectionMode: row.connection_mode,
    webhookUrl: row.webhook_url || '',
    status: row.status,
    authStatus: row.auth_status || '',
    isActive: row.is_active !== false,
    hasSecretConfigured: Boolean(row.has_secret_configured),
    secretLast4: row.secret_last4 || '',
    lastSyncedAt: row.last_synced_at || null,
    receivedCount: num(row.received_count, 0),
    failedCount: num(row.failed_count, 0),
    lastLatencyMs: nullableNum(row.last_latency_ms),
    lastErrorSafe: row.last_error_safe || null,
  };
}

export function mapReviewIntegrationToDb(intg) {
  return {
    id: intg.id,
    outlet_id: intg.outletId || 'OUTLET-001',
    name: intg.name,
    platform: intg.platform,
    connection_mode: intg.connectionMode || 'official_api',
    webhook_url: intg.webhookUrl || null,
    status: intg.status || 'simulated',
    auth_status: intg.authStatus || null,
    is_active: intg.isActive !== false,
    has_secret_configured: Boolean(intg.hasSecretConfigured),
    secret_last4: intg.secretLast4 || null,
    last_synced_at: intg.lastSyncedAt || null,
    received_count: Math.round(num(intg.receivedCount, 0)),
    failed_count: Math.round(num(intg.failedCount, 0)),
    last_latency_ms: nullableNum(intg.lastLatencyMs),
    last_error_safe: intg.lastErrorSafe || null,
  };
}

export function mapWebhookLogFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id || 'OUTLET-001',
    integrationId: row.integration_id || null,
    platform: row.platform,
    eventType: row.event_type,
    externalReviewId: row.external_review_id || null,
    reviewId: row.review_id || null,
    status: row.status,
    isSimulated: Boolean(row.is_simulated),
    httpStatus: nullableNum(row.http_status),
    latencyMs: nullableNum(row.latency_ms),
    messageId: row.message_id || '',
    messageEn: row.message_en || '',
    receivedAt: row.received_at,
  };
}

export function mapWebhookLogToDb(log) {
  return {
    id: log.id,
    outlet_id: log.outletId || 'OUTLET-001',
    integration_id: log.integrationId || null,
    platform: log.platform,
    event_type: log.eventType,
    external_review_id: log.externalReviewId || null,
    review_id: log.reviewId || null,
    status: log.status,
    is_simulated: Boolean(log.isSimulated),
    http_status: nullableNum(log.httpStatus),
    latency_ms: nullableNum(log.latencyMs),
    message_id: log.messageId || null,
    message_en: log.messageEn || null,
    received_at: log.receivedAt || new Date().toISOString(),
  };
}

export function mapComplaintFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    reviewId: row.review_id || null,
    outletId: row.outlet_id,
    category: row.category,
    priority: row.priority || 'medium',
    assignedStaffId: row.assigned_staff_id || null,
    assignedStaffName: row.assigned_staff_name || '',
    status: row.status || 'new',
    summaryId: row.summary_id,
    summaryEn: row.summary_en || '',
    internalNotes: Array.isArray(row.internal_notes) ? row.internal_notes : [],
    createdAt: row.created_at,
    resolvedAt: row.resolved_at || null,
  };
}

export function mapComplaintToDb(cmp) {
  return {
    id: cmp.id,
    review_id: cmp.reviewId || null,
    outlet_id: cmp.outletId || 'OUTLET-001',
    category: cmp.category,
    priority: cmp.priority || 'medium',
    assigned_staff_id: cmp.assignedStaffId || null,
    assigned_staff_name: cmp.assignedStaffName || null,
    status: cmp.status || 'new',
    summary_id: cmp.summaryId,
    summary_en: cmp.summaryEn || null,
    internal_notes: Array.isArray(cmp.internalNotes) ? cmp.internalNotes : [],
    resolved_at: cmp.resolvedAt || null,
  };
}

export function mapSupportTicketFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id,
    outletName: row.outlet_name || '',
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
    outlet_id: tkt.outletId || 'OUTLET-001',
    outlet_name: tkt.outletName || null,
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
  return {
    id: row.id,
    outletId: row.outlet_id || 'OUTLET-001',
    titleId: row.title_id,
    titleEn: row.title_en || row.title_id,
    descId: row.desc_id || '',
    descEn: row.desc_en || row.desc_id || '',
    timeId: row.time_id || 'Baru saja',
    timeEn: row.time_en || 'Just now',
    unread: Boolean(row.unread),
    type: row.type || 'info',
    createdAt: row.created_at,
  };
}

export function mapAuditLogFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    outletId: row.outlet_id || 'OUTLET-001',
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
