import {
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
} from '../constants/transactionData';
import {
  formatSupabaseError,
  logSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import { getCategoryIconName } from '../utils/categoryIcons';
import {
  mapTransactionFromDb,
  mapTransactionToDb,
} from '../lib/supabaseMappers';
import {
  dbState,
  emitDataSync,
  fetchAllTransactionsFromSupabase,
  persistNotificationToDb,
} from '../lib/workspaceSync';
import {
  mapProductFromDb,
  mapStockMovementFromDb,
  mapStockMovementToDb,
  mapStoreSettingsFromDb,
} from '../lib/supabaseMappers';
import { getProducts, PRODUCTS_UPDATED_EVENT } from './productService';
import { syncProductStockNotificationToDb } from './notificationService';
import { formatRupiah } from '../utils/currency';
import {
  formatWibDateOnly,
  formatWibTimeOnly,
  getWibDateKey,
  toWibIsoString,
} from '../utils/transactionValidation';
import { getPeriodBounds, resolvePaymentMethodInfo } from '../utils/transactionFilters';
import {
  buildProductLookup,
  calculateTransactionProductProfit,
  resolveProductHpp,
} from '../utils/inventoryCalculations';

const PAGINATED_CACHE_TTL_MS = 60_000;
const paginatedPageCache = new Map();
const paginatedBlockCache = new Map();
const summaryKpiCache = new Map();

export function invalidateTransactionPageCache() {
  paginatedPageCache.clear();
  paginatedBlockCache.clear();
  summaryKpiCache.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pumpkinut:data-synced', (event) => {
    const scope = event?.detail?.scope;
    if (
      scope === 'transactions' ||
      scope === 'products' ||
      scope === 'inventory' ||
      scope === 'reset' ||
      scope === 'all'
    ) {
      invalidateTransactionPageCache();
    }
  });
  window.addEventListener(PRODUCTS_UPDATED_EVENT, () => {
    invalidateTransactionPageCache();
  });
}

function buildFilterSignature(filters = {}) {
  return JSON.stringify({
    searchQuery: String(filters.searchQuery || '').trim().toLowerCase(),
    typeFilter: filters.typeFilter || 'all',
    period: filters.period || 'all',
    customStartDate: filters.customStartDate || '',
    customEndDate: filters.customEndDate || '',
    paymentFilter: filters.paymentFilter || 'all',
    sortBy: filters.sortBy || 'newest',
  });
}

function applyServerTransactionFilters(query, filters = {}) {
  let q = query.eq('is_demo_seed', false);
  if (filters.completedOnly) {
    q = q.eq('status', 'completed');
  } else {
    q = q.neq('status', 'draft');
  }

  if (filters.typeFilter && filters.typeFilter !== 'all') {
    q = q.eq('type', filters.typeFilter);
  }

  if (filters.paymentFilter && filters.paymentFilter !== 'all') {
    if (filters.paymentFilter === 'qris') {
      q = q.in('payment_method', ['QRIS', 'qris']);
    } else if (filters.paymentFilter === 'cash') {
      q = q.in('payment_method', ['Tunai', 'cash', 'Tunai (Laci Kasir)']);
    } else if (filters.paymentFilter === 'transfer') {
      q = q.not(
        'payment_method',
        'in',
        '("QRIS","qris","Tunai","cash","Tunai (Laci Kasir)")',
      );
    }
  }

  if (filters.period && filters.period !== 'all') {
    const bounds = getPeriodBounds(
      filters.period,
      filters.customStartDate || '',
      filters.customEndDate || '',
      new Date(),
    );
    if (Number.isFinite(bounds.startMs) && Number.isFinite(bounds.endMs)) {
      q = q
        .gte('transaction_date', new Date(bounds.startMs).toISOString())
        .lte('transaction_date', new Date(bounds.endMs).toISOString());
    }
  }

  const rawSearch = String(filters.searchQuery || '').trim();
  if (rawSearch) {
    const safeSearch = rawSearch.replace(/[%(),]/g, ' ').trim();
    if (safeSearch) {
      q = q.or(
        `description.ilike.%${safeSearch}%,product_name.ilike.%${safeSearch}%,category.ilike.%${safeSearch}%,customer_name.ilike.%${safeSearch}%,invoice_number.ilike.%${safeSearch}%,receipt_number.ilike.%${safeSearch}%,transaction_code.ilike.%${safeSearch}%,cashier_name.ilike.%${safeSearch}%`,
      );
    }
  }

  return q;
}

export function getCachedPaginatedTransactions(filters = {}, page = 1, pageSize = 7) {
  const sig = buildFilterSignature(filters);
  const key = `${sig}::${page}::${pageSize}`;
  const entry = paginatedPageCache.get(key);
  if (!entry) return null;
  const ageMs = Date.now() - entry.fetchedAt;
  return {
    ...entry,
    isFresh: ageMs < PAGINATED_CACHE_TTL_MS,
    isStale: ageMs >= PAGINATED_CACHE_TTL_MS,
  };
}

export async function fetchPaginatedTransactions(
  filters = {},
  { force = false } = {},
) {
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.max(1, Number(filters.pageSize) || 7);
  const sig = buildFilterSignature(filters);
  const pageKey = `${sig}::${page}::${pageSize}`;

  if (!force) {
    const cached = getCachedPaginatedTransactions(filters, page, pageSize);
    if (cached?.isFresh) {
      return cached;
    }
  }

  const client = requireSupabaseClient();
  const startIdx = (page - 1) * pageSize;
  // Fetch server blocks in 25-50 row chunks so page switches stay instant via cache
  const blockSize = Math.max(25, Math.min(50, pageSize));
  const blockIndex = Math.floor(startIdx / blockSize);
  const blockFrom = blockIndex * blockSize;
  const blockTo = blockFrom + blockSize - 1;
  const blockKey = `${sig}::block::${blockFrom}..${blockTo}`;

  const existingBlock = !force ? paginatedBlockCache.get(blockKey) : null;
  if (existingBlock && Date.now() - existingBlock.fetchedAt < PAGINATED_CACHE_TTL_MS) {
    const offset = startIdx - blockFrom;
    const pageRows = existingBlock.rows.slice(offset, offset + pageSize);
    const result = {
      rows: pageRows,
      totalCount: existingBlock.totalCount,
      page,
      pageSize,
      fetchedAt: existingBlock.fetchedAt,
    };
    paginatedPageCache.set(pageKey, result);
    return result;
  }

  let query = applyServerTransactionFilters(
    client.from('transactions').select('*', { count: 'exact' }),
    filters,
  );

  if (filters.sortBy === 'highest') {
    query = query
      .order('amount', { ascending: false })
      .order('transaction_date', { ascending: false });
  } else if (filters.sortBy === 'lowest') {
    query = query
      .order('amount', { ascending: true })
      .order('transaction_date', { ascending: false });
  } else if (filters.sortBy === 'oldest') {
    query = query
      .order('transaction_date', { ascending: true })
      .order('id', { ascending: true });
  } else {
    query = query
      .order('transaction_date', { ascending: false })
      .order('id', { ascending: false });
  }

  const needCategories =
    !Array.isArray(dbState.transactionCategories) ||
    dbState.transactionCategories.length === 0;

  const [trxRes, catRes] = await Promise.all([
    query.range(blockFrom, blockTo),
    needCategories
      ? client
          .from('transaction_categories')
          .select('*')
          .order('created_at', { ascending: true })
      : Promise.resolve(null),
  ]);

  if (trxRes.error) {
    throw new Error(
      formatSupabaseError(
        trxRes.error,
        'Gagal memuat halaman transaksi dari database.',
        'Failed to load paginated transactions from database.',
      ),
    );
  }

  if (catRes && !catRes.error && Array.isArray(catRes.data)) {
    dbState.transactionCategories = catRes.data.map((row) => ({
      id: row.id,
      type: row.type,
      labelId: row.label_id,
      labelEn: row.label_en,
      badgeId: row.badge_id,
      badgeEn: row.badge_en,
      icon: getCategoryIconName(
        { id: row.id, labelId: row.label_id, labelEn: row.label_en, type: row.type },
        row.type,
      ),
      isCustom: row.is_custom !== false,
    }));
  }

  const mappedRows = (trxRes.data || []).map(mapTransactionFromDb);
  const totalCount = Number(trxRes.count ?? mappedRows.length);
  const fetchedAt = Date.now();

  paginatedBlockCache.set(blockKey, {
    rows: mappedRows,
    totalCount,
    fetchedAt,
  });

  // Merge newly fetched page rows into dbState.transactions for instant detail lookup
  if (mappedRows.length > 0) {
    const existingMap = new Map(
      (Array.isArray(dbState.transactions) ? dbState.transactions : []).map((t) => [
        t.id,
        t,
      ]),
    );
    mappedRows.forEach((row) => existingMap.set(row.id, row));
    dbState.transactions = sortByNewest(Array.from(existingMap.values()));
  }

  const offset = startIdx - blockFrom;
  const pageRows = mappedRows.slice(offset, offset + pageSize);
  const result = {
    rows: pageRows,
    totalCount,
    page,
    pageSize,
    fetchedAt,
  };
  paginatedPageCache.set(pageKey, result);
  return result;
}

function normalizeHistoryKpis(raw = {}) {
  const activeCount = Number(raw.active_count ?? raw.activeCount ?? raw.completedCount ?? 0) || 0;
  const voidCount = Number(raw.void_count ?? raw.voidCount ?? 0) || 0;
  const totalRows = Number(raw.total_rows ?? raw.totalRows ?? activeCount + voidCount) || 0;
  const incomeCount = Number(raw.income_count ?? raw.incomeCount ?? 0) || 0;
  const expenseCount = Number(raw.expense_count ?? raw.expenseCount ?? 0) || 0;
  const incomeTotal = Math.round(Number(raw.income_total ?? raw.incomeTotal ?? raw.totalIncome ?? 0) || 0);
  const expenseTotal = Math.round(Number(raw.expense_total ?? raw.expenseTotal ?? raw.totalExpense ?? 0) || 0);
  const netSurplus = Math.round(
    Number(raw.net_surplus ?? raw.netSurplus ?? raw.netCashFlow ?? incomeTotal - expenseTotal) || 0,
  );
  const avgIncome =
    raw.avg_income != null || raw.avgIncome != null
      ? Math.round(Number(raw.avg_income ?? raw.avgIncome) || 0)
      : incomeCount > 0
        ? Math.round(incomeTotal / incomeCount)
        : 0;
  const expenseRatioPct =
    raw.expense_ratio_pct != null || raw.expenseRatioPct != null
      ? Number(raw.expense_ratio_pct ?? raw.expenseRatioPct) || 0
      : incomeTotal > 0
        ? Math.round((expenseTotal / incomeTotal) * 1000) / 10
        : 0;
  const marginPercent =
    raw.margin_percent != null || raw.marginPercent != null
      ? Number(raw.margin_percent ?? raw.marginPercent) || 0
      : incomeTotal > 0
        ? Math.round((netSurplus / incomeTotal) * 1000) / 10
        : 0;

  const productProfit = Math.round(
    Number(raw.product_profit ?? raw.productProfit ?? 0) || 0,
  );
  const hppTotal = Math.round(
    Number(raw.hpp_total ?? raw.hppTotal ?? 0) || 0,
  );
  const productProfitMarginPct =
    raw.product_profit_margin_pct != null || raw.productProfitMarginPct != null
      ? Number(raw.product_profit_margin_pct ?? raw.productProfitMarginPct) || 0
      : incomeTotal > 0
        ? Math.round((productProfit / incomeTotal) * 1000) / 10
        : 0;

  return {
    totalRows,
    activeCount,
    totalCount: activeCount,
    completedCount: activeCount,
    voidCount,
    incomeCount,
    expenseCount,
    incomeTotal,
    expenseTotal,
    netSurplus,
    productProfit,
    hppTotal,
    productProfitMarginPct,
    avgIncome,
    expenseRatioPct,
    marginPercent,
    // Legacy aliases preserved for compatibility
    totalIncome: incomeTotal,
    totalExpense: expenseTotal,
    netCashFlow: netSurplus,
  };
}

async function fetchFilteredProductProfit(client, filters = {}) {
  if (filters.typeFilter === 'expense') {
    return { productProfit: 0, hppTotal: 0 };
  }

  let catalogRows = [];
  const { data: prodRows } = await client
    .from('menu_items')
    .select('id,name,buy_price,hpp');
  if (Array.isArray(prodRows) && prodRows.length > 0) {
    catalogRows = prodRows;
  } else {
    catalogRows = getProducts();
  }
  const productLookup = buildProductLookup(catalogRows);

  const chunkSize = 1000;
  const maxChunks = 25;
  let productProfit = 0;
  let hppTotal = 0;

  const incomeFilters = {
    ...filters,
    typeFilter: 'income',
    completedOnly: true,
  };

  for (let chunk = 0; chunk < maxChunks; chunk += 1) {
    const from = chunk * chunkSize;
    const to = from + chunkSize - 1;
    const query = applyServerTransactionFilters(
      client
        .from('transactions')
        .select('type,status,amount,total_amount,tax_amount,menu_item_id,product_name,qty,unit_buy_price,cost_total,profit,menu_items')
        .order('transaction_date', { ascending: false })
        .order('id', { ascending: false }),
      incomeFilters,
    );
    const { data, error } = await query.range(from, to);
    if (error) {
      return { productProfit: 0, hppTotal: 0 };
    }
    const batch = Array.isArray(data) ? data : [];
    for (const row of batch) {
      const calc = calculateTransactionProductProfit(row, productLookup);
      productProfit += calc.profit;
      hppTotal += calc.hppTotal;
    }
    if (batch.length < chunkSize) {
      break;
    }
  }

  return {
    productProfit: Math.round(productProfit),
    hppTotal: Math.round(hppTotal),
  };
}

export async function fetchFilteredTransactionKpis(filters = {}, { force = false } = {}) {
  const sig = JSON.stringify({
    searchQuery: String(filters.searchQuery || '').trim().toLowerCase(),
    typeFilter: filters.typeFilter || 'all',
    period: filters.period || 'all',
    customStartDate: filters.customStartDate || '',
    customEndDate: filters.customEndDate || '',
    paymentFilter: filters.paymentFilter || 'all',
  });
  const cached = !force ? summaryKpiCache.get(sig) : null;
  if (cached && Date.now() - cached.fetchedAt < PAGINATED_CACHE_TTL_MS) {
    return cached.kpis;
  }

  const client = requireSupabaseClient();
  const period = filters.period || 'all';
  const rawSearch = String(filters.searchQuery || '').trim();

  // 1. Primary path: server-side PostgreSQL RPC (returns buy-price cost & profit directly)
  const rpcRes = await client.rpc('get_transaction_history_kpis', {
    p_period: period,
    p_start_date: period === 'custom' && filters.customStartDate ? filters.customStartDate : null,
    p_end_date: period === 'custom' && filters.customEndDate ? filters.customEndDate : null,
    p_type: filters.typeFilter || 'all',
    p_payment: filters.paymentFilter || 'all',
    p_search: rawSearch || null,
  });

  if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
    const rpcData = rpcRes.data;
    const hasServerCost =
      rpcData.hpp_total !== undefined || rpcData.cost_total !== undefined;
    if (hasServerCost) {
      const serverCost = Math.round(
        Number(rpcData.hpp_total ?? rpcData.cost_total ?? rpcData.expense_total) || 0,
      );
      const serverIncome = Math.round(Number(rpcData.income_total) || 0);
      const serverProfit = Math.round(
        Number(rpcData.product_profit ?? serverIncome - serverCost) || 0,
      );
      const kpis = normalizeHistoryKpis({
        ...rpcData,
        expense_total: serverCost,
        net_surplus: serverProfit,
        hpp_total: serverCost,
        product_profit: serverProfit,
      });
      summaryKpiCache.set(sig, { kpis, fetchedAt: Date.now() });
      return kpis;
    }

    const profitRes = await fetchFilteredProductProfit(client, filters).catch(() => ({
      productProfit: 0,
      hppTotal: 0,
    }));
    const serverIncome = Math.round(Number(rpcData.income_total) || 0);
    const kpis = normalizeHistoryKpis({
      ...rpcData,
      expense_total: profitRes.hppTotal,
      net_surplus: serverIncome - profitRes.hppTotal,
      productProfit: profitRes.productProfit,
      hppTotal: profitRes.hppTotal,
    });
    summaryKpiCache.set(sig, { kpis, fetchedAt: Date.now() });
    return kpis;
  }

  // 2. Resilient fallback if RPC is not yet deployed: paginate in 1,000-row chunks
  const [catalogRes] = await Promise.all([
    client.from('menu_items').select('id,name,buy_price,hpp'),
  ]);
  const productLookup = buildProductLookup(
    Array.isArray(catalogRes?.data) && catalogRes.data.length > 0
      ? catalogRes.data
      : getProducts(),
  );

  const chunkSize = 1000;
  const maxChunks = 25;
  let incomeTotal = 0;
  let costTotal = 0;
  let incomeCount = 0;
  let activeCount = 0;
  let voidCount = 0;

  for (let chunk = 0; chunk < maxChunks; chunk += 1) {
    const from = chunk * chunkSize;
    const to = from + chunkSize - 1;
    const baseQuery = applyServerTransactionFilters(
      client
        .from('transactions')
        .select('type,amount,total_amount,tax_amount,status,menu_item_id,product_name,qty,unit_buy_price,cost_total,profit,menu_items')
        .order('transaction_date', { ascending: false })
        .order('id', { ascending: false }),
      filters,
    );
    const { data, error } = await baseQuery.range(from, to);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menghitung ringkasan transaksi dari database.',
          'Failed to summarize transactions from database.',
        ),
      );
    }

    const batch = Array.isArray(data) ? data : [];
    for (const row of batch) {
      if (row.status === 'draft') continue;
      if (row.status === 'cancelled') {
        voidCount += 1;
        continue;
      }
      if (row.type === 'expense') continue;
      activeCount += 1;
      incomeCount += 1;
      const amt = Math.round(Number(row.total_amount) || Number(row.amount) || 0);
      incomeTotal += amt;
      const calc = calculateTransactionProductProfit(row, productLookup);
      costTotal += calc.costTotal;
    }

    if (batch.length < chunkSize) {
      break;
    }
  }

  const productProfit = Math.round(incomeTotal - costTotal);
  const kpis = normalizeHistoryKpis({
    totalRows: activeCount + voidCount,
    activeCount,
    voidCount,
    incomeCount,
    expenseCount: 0,
    incomeTotal,
    expenseTotal: costTotal,
    netSurplus: productProfit,
    productProfit,
    hppTotal: costTotal,
  });

  summaryKpiCache.set(sig, { kpis, fetchedAt: Date.now() });
  return kpis;
}

export async function fetchFilteredTransactionsForExport(filters = {}) {
  const client = requireSupabaseClient();
  const effectiveFilters = {
    ...filters,
    completedOnly: filters.completedOnly !== false,
  };

  const buildOrderedQuery = () => {
    let query = applyServerTransactionFilters(
      client.from('transactions').select('*'),
      effectiveFilters,
    );
    if (effectiveFilters.sortBy === 'highest') {
      query = query
        .order('amount', { ascending: false })
        .order('transaction_date', { ascending: false });
    } else if (effectiveFilters.sortBy === 'lowest') {
      query = query
        .order('amount', { ascending: true })
        .order('transaction_date', { ascending: false });
    } else if (effectiveFilters.sortBy === 'oldest') {
      query = query
        .order('transaction_date', { ascending: true })
        .order('id', { ascending: true });
    } else {
      query = query
        .order('transaction_date', { ascending: false })
        .order('id', { ascending: false });
    }
    return query;
  };

  const rows = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data, error } = await buildOrderedQuery().range(from, from + pageSize - 1);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal mengunduh data ekspor transaksi.',
          'Failed to export filtered transactions.',
        ),
      );
    }
    const batch = (data || []).filter(Boolean).map(mapTransactionFromDb);
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

export async function fetchCompletedTransactionExportPreview(filters = {}) {
  const client = requireSupabaseClient();
  const effectiveFilters = {
    ...filters,
    typeFilter: filters.typeFilter === 'expense' ? 'expense' : 'all',
    completedOnly: true,
  };

  const { data: catalogData } = await client
    .from('menu_items')
    .select('id,name,buy_price,hpp');
  const productLookup = buildProductLookup(
    Array.isArray(catalogData) && catalogData.length > 0
      ? catalogData
      : getProducts(),
  );

  const pageSize = 1000;
  let from = 0;
  let count = 0;
  let incomeCount = 0;
  const expenseCount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;

  while (true) {
    const query = applyServerTransactionFilters(
      client
        .from('transactions')
        .select(
          'type,status,amount,total_amount,tax_amount,menu_item_id,product_name,qty,unit_buy_price,cost_total,profit,menu_items',
        )
        .order('transaction_date', { ascending: false })
        .order('id', { ascending: false }),
      effectiveFilters,
    );
    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menghitung pratinjau ekspor transaksi.',
          'Failed to summarize transaction export preview.',
        ),
      );
    }
    const batch = Array.isArray(data) ? data : [];
    for (const row of batch) {
      if (!row) continue;
      if (row.status === 'cancelled' || row.status === 'draft') continue;
      if (row.type === 'expense') continue;
      const amt = Math.max(
        0,
        Math.round(Number(row.total_amount) || Number(row.amount) || 0),
      );
      const calc = calculateTransactionProductProfit(row, productLookup);
      const rowCost = Math.max(0, Math.round(calc.costTotal || 0));

      count += 1;
      incomeCount += 1;
      incomeTotal += amt;
      expenseTotal += rowCost;
    }
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  const profitTotal = incomeTotal - expenseTotal;

  return {
    count,
    incomeCount,
    expenseCount,
    incomeTotal,
    expenseTotal,
    profitTotal,
    netAmount: profitTotal,
    displayTotal: incomeTotal,
  };
}

export const TRANSACTION_API_ENDPOINTS = {
  LIST_TRANSACTIONS: '/api/v1/transactions',
  SUMMARY: '/api/v1/transactions/summary',
  DETAIL: '/api/v1/transactions/:id',
  EXPORT: '/api/v1/transactions/export',
  CREATE_TRANSACTION: '/api/v1/transactions',
  UPDATE_TRANSACTION: '/api/v1/transactions/:id',
  VOID_TRANSACTION: '/api/v1/transactions/:id/void',
  RECENT_TRANSACTIONS: '/api/v1/transactions/recent',
};

function sortByNewest(items) {
  return [...items].sort((a, b) => {
    const dateA = new Date(a.transactionDate || a.createdAt || 0).getTime();
    const dateB = new Date(b.transactionDate || b.createdAt || 0).getTime();
    if (dateB !== dateA) return dateB - dateA;
    return String(b.id).localeCompare(String(a.id));
  });
}

export function getAllTransactionCategories(type = null) {
  const stored = Array.isArray(dbState.transactionCategories)
    ? dbState.transactionCategories
    : [];

  const resolveForType = (targetType) => {
    const fromDb = stored.filter((c) => c.type === targetType);
    if (fromDb.length > 0) return fromDb;
    return TRANSACTION_CATEGORIES[targetType] || [];
  };

  if (type === 'income' || type === 'expense') {
    return resolveForType(type);
  }
  return [...resolveForType('income'), ...resolveForType('expense')];
}

export function getCustomCategories() {
  return {
    income: getAllTransactionCategories('income'),
    expense: getAllTransactionCategories('expense'),
  };
}

export function getCategoriesForType(type) {
  return getAllTransactionCategories(type);
}

async function ensureTransactionCategoriesSeededInDb() {
  const current = Array.isArray(dbState.transactionCategories)
    ? dbState.transactionCategories
    : [];
  const hasIncome = current.some((c) => c.type === 'income');
  const hasExpense = current.some((c) => c.type === 'expense');
  if (hasIncome && hasExpense) return current;

  const missingDefaults = [];
  if (!hasIncome) {
    missingDefaults.push(...(TRANSACTION_CATEGORIES.income || []));
  }
  if (!hasExpense) {
    missingDefaults.push(...(TRANSACTION_CATEGORIES.expense || []));
  }
  if (missingDefaults.length === 0) return current;

  const normalized = missingDefaults.map((c) => ({
    ...c,
    type:
      c.type ||
      ((TRANSACTION_CATEGORIES.income || []).some((inc) => inc.id === c.id)
        ? 'income'
        : 'expense'),
    isCustom: true,
  }));

  const next = [...current, ...normalized];
  dbState.transactionCategories = next;
  emitDataSync('transactionCategories');

  if (supabase) {
    const rows = normalized.map((c) => ({
      id: c.id,
      type: c.type,
      label_id: c.labelId,
      label_en: c.labelEn,
      badge_id: c.badgeId || c.labelId,
      badge_en: c.badgeEn || c.labelEn,
      icon: c.icon || 'Tag',
      is_custom: true,
    }));
    const { error } = await supabase
      .from('transaction_categories')
      .upsert(rows, { onConflict: 'id' });
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menyinkronkan kategori transaksi awal ke database.',
          'Failed to sync initial transaction categories to database.',
        ),
      );
    }
  }

  return next;
}

export async function createTransactionCategory(
  type,
  labelId,
  labelEn = labelId,
  icon = null,
) {
  const normalizedType = type === 'income' ? 'income' : 'expense';
  const cleanIdLabel = String(labelId ?? '').trim();
  const cleanEnLabel = String(labelEn ?? cleanIdLabel).trim() || cleanIdLabel;
  if (!cleanIdLabel) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }

  await ensureTransactionCategoriesSeededInDb();

  const existing = getAllTransactionCategories(normalizedType);
  const slug = cleanIdLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  let newId = `custom_${normalizedType}_${slug || Date.now()}`;
  const allIds = new Set(
    (dbState.transactionCategories || []).map((c) => String(c.id).toLowerCase()),
  );
  if (allIds.has(newId.toLowerCase())) {
    newId = `${newId}_${Date.now()}`;
  }

  if (
    existing.some(
      (cat) =>
        cat.id.toLowerCase() === newId.toLowerCase() ||
        String(cat.labelId || '').trim().toLowerCase() ===
          cleanIdLabel.toLowerCase(),
    )
  ) {
    throw new Error('Kategori dengan nama tersebut sudah tersedia.');
  }

  const newCategory = {
    id: newId,
    type: normalizedType,
    labelId: cleanIdLabel,
    labelEn: cleanEnLabel,
    badgeId: cleanIdLabel.split(' ').slice(0, 2).join(' '),
    badgeEn: cleanEnLabel.split(' ').slice(0, 2).join(' '),
    icon: icon || getCategoryIconName(cleanIdLabel, normalizedType),
    isCustom: true,
  };

  if (supabase) {
    const { error } = await supabase.from('transaction_categories').insert({
      id: newCategory.id,
      type: newCategory.type,
      label_id: newCategory.labelId,
      label_en: newCategory.labelEn,
      badge_id: newCategory.badgeId,
      badge_en: newCategory.badgeEn,
      icon: newCategory.icon,
      is_custom: true,
    });
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menambahkan kategori transaksi ke database.',
          'Failed to create transaction category in database.',
        ),
      );
    }
  }

  dbState.transactionCategories = [
    ...(dbState.transactionCategories || []),
    newCategory,
  ];
  emitDataSync('transactionCategories');

  return newCategory;
}

export function addCustomCategory(type, labelId, labelEn = labelId) {
  return createTransactionCategory(type, labelId, labelEn);
}

export async function updateTransactionCategory(id, updates = {}) {
  const targetId = String(id ?? '').trim();
  if (!targetId) {
    throw new Error('ID kategori tidak valid.');
  }

  await ensureTransactionCategoriesSeededInDb();

  const currentList = Array.isArray(dbState.transactionCategories)
    ? dbState.transactionCategories
    : [];
  const existing = currentList.find((c) => c.id === targetId);
  if (!existing) {
    throw new Error('Kategori transaksi tidak ditemukan.');
  }

  const nextType =
    updates.type === 'income' || updates.type === 'expense'
      ? updates.type
      : existing.type;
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
      cat.type === nextType &&
      String(cat.labelId || '').trim().toLowerCase() ===
        nextLabelId.toLowerCase(),
  );
  if (duplicate) {
    throw new Error('Kategori dengan nama tersebut sudah tersedia.');
  }

  const nextBadgeId = nextLabelId.split(' ').slice(0, 2).join(' ');
  const nextBadgeEn = nextLabelEn.split(' ').slice(0, 2).join(' ');
  const nextIcon =
    updates.icon || existing.icon || getCategoryIconName(nextLabelId, nextType);

  if (supabase) {
    const { error } = await supabase
      .from('transaction_categories')
      .update({
        type: nextType,
        label_id: nextLabelId,
        label_en: nextLabelEn,
        badge_id: nextBadgeId,
        badge_en: nextBadgeEn,
        icon: nextIcon,
      })
      .eq('id', targetId);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal memperbarui kategori transaksi di database.',
          'Failed to update transaction category in database.',
        ),
      );
    }
  }

  const updated = {
    ...existing,
    type: nextType,
    labelId: nextLabelId,
    labelEn: nextLabelEn,
    badgeId: nextBadgeId,
    badgeEn: nextBadgeEn,
    icon: nextIcon,
  };

  dbState.transactionCategories = currentList.map((cat) =>
    cat.id === targetId ? updated : cat,
  );
  emitDataSync('transactionCategories');
  return updated;
}

export function getTransactionCategoryUsageCount(id) {
  const targetId = String(id ?? '').trim().toLowerCase();
  if (!targetId) return 0;
  let count = 0;
  for (const trx of dbState.transactions || []) {
    if (String(trx.category || '').trim().toLowerCase() === targetId) {
      count += 1;
    }
  }
  return count;
}

export async function deleteTransactionCategory(id) {
  const targetId = String(id ?? '').trim();
  if (!targetId) {
    throw new Error('ID kategori tidak valid.');
  }

  await ensureTransactionCategoriesSeededInDb();

  const currentList = Array.isArray(dbState.transactionCategories)
    ? dbState.transactionCategories
    : [];
  const existing = currentList.find((c) => c.id === targetId);
  if (!existing) {
    throw new Error('Kategori transaksi tidak ditemukan.');
  }

  const sameTypeCount = currentList.filter((c) => c.type === existing.type).length;
  if (sameTypeCount <= 1) {
    throw new Error(
      'Minimal harus ada 1 kategori aktif untuk jenis transaksi ini.',
    );
  }

  if (supabase) {
    const { error } = await supabase
      .from('transaction_categories')
      .delete()
      .eq('id', targetId);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menghapus kategori transaksi dari database.',
          'Failed to delete transaction category from database.',
        ),
      );
    }
  }

  dbState.transactionCategories = currentList.filter((cat) => cat.id !== targetId);
  emitDataSync('transactionCategories');
  return true;
}

export function getRecentTransactions() {
  const list = Array.isArray(dbState.transactions) ? dbState.transactions : [];
  return sortByNewest(list.filter((trx) => trx.status !== 'draft'));
}

export function getDraftTransactions() {
  const drafts = Array.isArray(dbState.draftTransactions)
    ? dbState.draftTransactions
    : [];
  if (drafts.length > 0) {
    return sortByNewest(drafts.filter((trx) => trx.status === 'draft'));
  }
  const list = Array.isArray(dbState.transactions) ? dbState.transactions : [];
  return sortByNewest(list.filter((trx) => trx.status === 'draft'));
}

function resolvePaymentLabel(paymentMethod, paymentAccountId) {
  if (paymentMethod === 'QRIS' || String(paymentMethod || '').toLowerCase() === 'qris') {
    return 'QRIS';
  }
  if (paymentMethod === 'Tunai' || paymentMethod === 'cash') {
    return 'Tunai';
  }
  const account = NON_CASH_ACCOUNTS.find((acc) => acc.id === paymentAccountId);
  return account ? account.shortLabel : 'Transfer';
}

function normalizePaymentMethodCanonical(rawMethod) {
  const val = String(rawMethod || '').trim().toLowerCase();
  if (val === 'qris') {
    return 'QRIS';
  }
  if (val === 'cash' || val === 'tunai' || val === 'tunai (laci kasir)') {
    return 'Tunai';
  }
  return 'Transfer';
}

export function buildTransactionQueryParams(filters = {}) {
  return {
    search: filters.searchQuery || undefined,
    type: filters.typeFilter && filters.typeFilter !== 'all' ? filters.typeFilter : undefined,
    paymentMethod:
      filters.paymentFilter && filters.paymentFilter !== 'all'
        ? filters.paymentFilter
        : undefined,
    startDate: filters.customStartDate || undefined,
    endDate: filters.customEndDate || undefined,
    period: filters.period || 'month',
    page: filters.page || 1,
    limit: filters.pageSize || 7,
    sortBy: filters.sortBy === 'highest' || filters.sortBy === 'lowest' ? 'amount' : 'transactionDate',
    sortOrder: filters.sortBy === 'oldest' || filters.sortBy === 'lowest' ? 'asc' : 'desc',
  };
}

export async function fetchTransactionLedger(filters = {}) {
  const client = requireSupabaseClient();
  const params = buildTransactionQueryParams(filters);

  const [trxRes, catRes] = await Promise.all([
    fetchAllTransactionsFromSupabase(client),
    client.from('transaction_categories').select('*').order('created_at', { ascending: true }),
  ]);

  const err = trxRes.error || catRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat daftar transaksi toko.',
        'Failed to load store transactions.',
      ),
    );
  }

  dbState.transactions = sortByNewest((trxRes.data || []).map(mapTransactionFromDb));
  dbState.allTransactionsHydrated = true;
  dbState.transactionCategories = (catRes.data || []).map((row) => ({
    id: row.id,
    type: row.type,
    labelId: row.label_id,
    labelEn: row.label_en,
    badgeId: row.badge_id,
    badgeEn: row.badge_en,
    icon: getCategoryIconName(
      { id: row.id, labelId: row.label_id, labelEn: row.label_en, type: row.type },
      row.type,
    ),
    isCustom: row.is_custom !== false,
  }));
  emitDataSync('transactions');

  return {
    sourceMode: 'supabase',
    endpoint: TRANSACTION_API_ENDPOINTS.LIST_TRANSACTIONS,
    params,
    transactions: getRecentTransactions(),
    lastSyncedAt: toWibIsoString(),
  };
}

async function syncTransactionItemsToDb(client, transactionId, menuItems = []) {
  if (!client || !transactionId || !Array.isArray(menuItems) || menuItems.length === 0) {
    return;
  }
  try {
    const catalogProducts = getProducts();
    await client.from('transaction_items').delete().eq('transaction_id', transactionId);
    const rows = menuItems.map((line, idx) => {
      const qty = Math.max(1, Math.round(Number(line.quantity ?? line.qty) || 1));
      const unitPrice = Math.max(0, Math.round(Number(line.unitPrice ?? line.price) || 0));
      const matchedProd = catalogProducts.find(
        (p) =>
          (line.productId && p.id === line.productId) ||
          (line.productName &&
            String(p.name || '').toLowerCase() ===
              String(line.productName || '').toLowerCase()),
      );
      const costPrice = Math.max(
        0,
        Math.round(
          Number(
            line.buyPrice ??
              line.buy_price ??
              line.costPrice ??
              line.cost_price ??
              line.hpp ??
              resolveProductHpp(matchedProd),
          ) || 0,
        ),
      );
      const lineSubtotal = Math.max(
        0,
        Math.round(Number(line.lineSubtotal ?? unitPrice * qty) || 0),
      );
      return {
        id: `${transactionId}-ITM-${idx + 1}`,
        transaction_id: transactionId,
        menu_item_id: matchedProd?.id || null,
        product_name: String(line.productName || matchedProd?.name || 'Produk').trim(),
        qty,
        unit_price: unitPrice,
        cost_price: costPrice,
        line_subtotal: lineSubtotal,
        discount_amount: Math.max(0, Math.round(Number(line.discountAmount) || 0)),
        item_note: String(line.itemNote ?? line.item_note ?? '').trim() || null,
      };
    });
    if (rows.length > 0) {
      const { error: itemsErr } = await client.from('transaction_items').insert(rows);
      if (itemsErr) {
        logSupabaseError('SyncTransactionItems', itemsErr);
      }
    }
  } catch (err) {
    logSupabaseError('SyncTransactionItems', err);
  }
}

async function deductStockForCompletedTransaction(client, created, liveSettings, nowIso) {
  let productStockMutation = null;
  let stockWarning = null;
  const productMutations = [];
  const soldLines =
    created.type === 'income' && created.status !== 'cancelled' && created.status !== 'draft'
      ? Array.isArray(created.menuItems) && created.menuItems.length > 0
        ? created.menuItems
        : created.menuItemId || created.productName
          ? [
              {
                productId: created.menuItemId || null,
                productName: created.productName || null,
                quantity: created.qty || 1,
              },
            ]
          : []
      : [];

  if (soldLines.length > 0) {
    for (const line of soldLines) {
      const targetProd = (dbState.products || []).find(
        (p) =>
          (line.productId && p.id === line.productId) ||
          (line.productName &&
            p.name?.toLowerCase() === String(line.productName).trim().toLowerCase()),
      );
      const soldQty = Math.max(0, Math.round(Number(line.quantity ?? line.qty) || 0));
      if (!targetProd || soldQty <= 0) continue;

      let latestProd = targetProd;
      try {
        const { data: freshProdRow } = await client
          .from('menu_items')
          .select('*')
          .eq('id', targetProd.id)
          .maybeSingle();
        if (freshProdRow) {
          latestProd = mapProductFromDb(freshProdRow);
        }
      } catch {
        // Fallback to cached product snapshot.
      }

      let safeDeduct = 0;
      const docCode =
        created.invoiceNumber || created.transactionCode || created.receiptNumber || created.id;
      const saleReason = `Penjualan #${docCode}`;

      // 1. Primary: SECURITY DEFINER deduct_menu_stock RPC (works for both owner and cashier)
      let rpcData = null;
      let rpcError = null;
      try {
        const primaryRpc = await client.rpc('deduct_menu_stock', {
          p_menu_id: latestProd.id,
          p_qty: soldQty,
          p_ref: created.id,
          p_actor: created.cashierName || 'Kasir',
        });
        if (!primaryRpc.error && primaryRpc.data?.menu_item) {
          rpcData = primaryRpc.data;
        } else {
          rpcError = primaryRpc.error;
        }
      } catch (err) {
        rpcError = err;
      }

      // 2. Fallback RPC: adjust_menu_stock (legacy signature)
      if (!rpcData) {
        try {
          const legacyRpc = await client.rpc('adjust_menu_stock', {
            p_menu_item_id: latestProd.id,
            p_change_qty: -soldQty,
            p_reason: saleReason,
            p_reference_id: created.id,
            p_movement_type: 'sale_out',
            p_actor: created.cashierName || 'Kasir',
            p_is_opname: false,
            p_new_stock: null,
            p_sold_delta: soldQty,
          });
          if (!legacyRpc.error && legacyRpc.data?.menu_item) {
            rpcData = legacyRpc.data;
            rpcError = null;
          } else if (legacyRpc.error) {
            rpcError = legacyRpc.error;
          }
        } catch (err) {
          rpcError = err;
        }
      }

      if (rpcData?.menu_item) {
        const updatedProd = mapProductFromDb(rpcData.menu_item);
        const beforeStock = Math.max(0, Number(rpcData.stock_before ?? 0));
        const afterStock = Math.max(
          0,
          Number(rpcData.stock_after ?? updatedProd.stock ?? 0),
        );
        safeDeduct = Math.abs(Number(rpcData.change_qty ?? beforeStock - afterStock));
        if (rpcData.movement) {
          const mappedMov = mapStockMovementFromDb(rpcData.movement);
          dbState.stockMovements = [mappedMov, ...(dbState.stockMovements || [])];
          emitDataSync('stockMovements');
        }
        if (safeDeduct > 0) {
          productStockMutation = {
            productId: updatedProd.id,
            productName: updatedProd.name,
            beforeStock,
            afterStock,
            deducted: safeDeduct,
          };
        }
        dbState.products = (dbState.products || []).map((p) =>
          p.id === updatedProd.id ? updatedProd : p,
        );
        emitDataSync('products');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: dbState.products }),
          );
        }
        void syncProductStockNotificationToDb(updatedProd, {
          previousStock: beforeStock,
        });
      } else {
        if (rpcError) {
          logSupabaseError('DeductMenuStockRPC', rpcError);
        }
        const hasTrackedStock =
          latestProd.trackStock !== false ||
          (latestProd.stock !== null && latestProd.stock !== undefined) ||
          (latestProd.stockQty !== null && latestProd.stockQty !== undefined);
        const nextMonthlySold = Math.max(0, Number(latestProd.monthlySold || 0) + soldQty);
        const updatePatch = {
          monthly_sold: nextMonthlySold,
          updated_by: created.cashierName || 'Kasir',
        };

        if (hasTrackedStock) {
          const beforeStock = Math.max(0, Number(latestProd.stock ?? latestProd.stockQty ?? 0));
          safeDeduct = Math.min(beforeStock, soldQty);
          const afterStock = Math.max(0, beforeStock - safeDeduct);
          updatePatch.stock = afterStock;
          updatePatch.stock_qty = afterStock;

          try {
            const movPayload = mapStockMovementToDb({
              id: `STK-PRD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
              inventoryItemId: null,
              menuItemId: latestProd.id,
              itemType: 'menu',
              itemId: latestProd.id,
              itemName: latestProd.name,
              type: 'sale_out',
              quantity: safeDeduct,
              changeQty: -safeDeduct,
              unit: latestProd.unit || 'pcs',
              stockBefore: beforeStock,
              stockAfter: afterStock,
              reason: saleReason,
              referenceId: created.id,
              createdBy: created.cashierName || 'Kasir',
              createdAt: nowIso,
            });
            const { data: movRow, error: movErr } = await client
              .from('stock_movements')
              .insert(movPayload)
              .select('*')
              .maybeSingle();
            if (movErr) {
              logSupabaseError('StockMovementFallbackInsert', movErr);
            } else if (movRow) {
              const mappedMov = mapStockMovementFromDb(movRow);
              dbState.stockMovements = [mappedMov, ...(dbState.stockMovements || [])];
              emitDataSync('stockMovements');
            }
          } catch (err) {
            logSupabaseError('StockMovementFallbackInsert', err);
          }
        }

        try {
          const { data: prodRow, error: prodErr } = await client
            .from('menu_items')
            .update(updatePatch)
            .eq('id', latestProd.id)
            .select('*')
            .maybeSingle();
          if (prodErr) {
            logSupabaseError('MenuItemStockFallbackUpdate', prodErr);
            stockWarning =
              'Stok produk belum otomatis terpotong. Periksa kembali sisa stok produk di halaman Menu & Stok.';
          } else if (prodRow) {
            const updatedProd = mapProductFromDb(prodRow);
            productStockMutation = {
              productId: updatedProd.id,
              productName: updatedProd.name,
              beforeStock: Math.max(0, Number(latestProd.stock ?? latestProd.stockQty ?? 0)),
              afterStock: updatedProd.stock,
              deducted: safeDeduct,
            };
            dbState.products = (dbState.products || []).map((p) =>
              p.id === updatedProd.id ? updatedProd : p,
            );
            emitDataSync('products');
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: dbState.products }),
              );
            }
            void syncProductStockNotificationToDb(updatedProd, {
              previousStock: latestProd.stock ?? latestProd.stockQty ?? null,
            });
          }
        } catch (err) {
          logSupabaseError('MenuItemStockFallbackUpdate', err);
          stockWarning = 'Stok produk belum otomatis terpotong.';
        }
      }

      productMutations.push({
        productId: latestProd.id,
        productName: latestProd.name,
        qtySold: soldQty,
        stockDeducted: safeDeduct,
      });
    }
  }

  const combinedInventoryConsumed =
    productMutations.length > 0
      ? {
          consumed: true,
          reversed: false,
          items: [],
          productMutations,
          consumedAt: nowIso,
        }
      : null;

  let nextCreated = created;
  if (combinedInventoryConsumed) {
    try {
      const { data: updatedRow, error: metaErr } = await client
        .from('transactions')
        .update({ inventory_consumed: combinedInventoryConsumed })
        .eq('id', created.id)
        .select('*')
        .maybeSingle();
      if (metaErr) {
        logSupabaseError('TransactionInventoryConsumedUpdate', metaErr);
      } else if (updatedRow) {
        nextCreated = mapTransactionFromDb(updatedRow);
      }
    } catch (err) {
      logSupabaseError('TransactionInventoryConsumedUpdate', err);
    }
  }

  return {
    transaction: nextCreated,
    productStockMutation,
    stockWarning,
  };
}

async function resolveTransactionContext(client) {
  let liveSettings = dbState.storeSettings;
  if (!liveSettings) {
    try {
      const { data: settingsRow } = await client
        .from('store_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (settingsRow) {
        liveSettings = mapStoreSettingsFromDb(settingsRow);
        dbState.storeSettings = liveSettings;
      }
    } catch {
      // Keep default settings fallback if lookup fails.
    }
  }
  if (!Array.isArray(dbState.products) || dbState.products.length === 0) {
    try {
      const { data: prodRows } = await client
        .from('menu_items')
        .select('*')
        .order('catalog_order', { ascending: true });
      if (Array.isArray(prodRows)) {
        dbState.products = prodRows.map(mapProductFromDb);
      }
    } catch {
      // Ignore non-fatal product preload failure.
    }
  }
  const liveCashierName =
    dbState.profile?.full_name ||
    liveSettings?.owner?.name ||
    OUTLET_CASHIER_SESSION.cashierName;
  const liveCashierId = dbState.profile?.id || OUTLET_CASHIER_SESSION.cashierId;

  return { liveSettings, liveCashierName, liveCashierId };
}

function buildTransactionPayload(payload, { liveCashierId, liveCashierName, existing = null }) {
  const isoTransactionDate = toWibIsoString(payload.transactionDate);
  const nowIso = toWibIsoString();
  const isDraft = payload.status === 'draft';
  const canonicalMethod = normalizePaymentMethodCanonical(payload.paymentMethod);
  const isTransfer = canonicalMethod === 'Transfer';
  const isCash = canonicalMethod === 'Tunai';
  const nonCashMeta = isTransfer
    ? NON_CASH_ACCOUNTS.find((acc) => acc.id === payload.paymentAccountId)
    : null;
  const paymentStatusLabel = isDraft
    ? 'Draft'
    : !isCash
      ? payload.paymentStatus === 'pending' || payload.paymentStatus === 'Pending'
        ? 'Pending'
        : 'Lunas'
      : 'Lunas';

  const isIncome = payload.type !== 'expense';
  const discountAmount = Math.max(
    0,
    Math.round(Number(payload.discountAmount) || 0),
  );
  const taxRate = Math.max(0, Number(payload.taxRate) || 0);
  const taxAmount = Math.max(0, Math.round(Number(payload.taxAmount) || 0));
  const totalNumericAmount = Math.max(0, Math.round(Number(payload.amount) || 0));
  const qty = isIncome && Number(payload.qty) > 0 ? Math.round(Number(payload.qty)) : null;
  const unitPrice =
    isIncome && Number(payload.unitPrice) > 0 ? Math.round(Number(payload.unitPrice)) : null;
  const subtotalNumeric =
    Number(payload.subtotalAmount) > 0
      ? Math.round(Number(payload.subtotalAmount))
      : qty && unitPrice
        ? qty * unitPrice
        : Math.max(0, totalNumericAmount - taxAmount + discountAmount);
  const amountPaid = isDraft
    ? 0
    : payload.amountPaid !== undefined && payload.amountPaid !== null
      ? Math.max(0, Math.round(Number(payload.amountPaid) || 0))
      : totalNumericAmount;
  const changeAmount = isDraft
    ? 0
    : payload.changeAmount !== undefined && payload.changeAmount !== null
      ? Math.max(0, Math.round(Number(payload.changeAmount) || 0))
      : Math.max(0, amountPaid - totalNumericAmount);
  const trimmedReceipt = String(payload.receiptNumber ?? '').trim();
  const cleanRef =
    String(
      payload.paymentRef || payload.paymentReference || payload.referenceCode || trimmedReceipt || '',
    ).trim() || null;

  const existingTrail = Array.isArray(existing?.auditTrail) ? existing.auditTrail : [];
  const nextTrailEntry = {
    action: existing ? (isDraft ? 'draft_updated' : 'completed') : isDraft ? 'draft_saved' : 'created',
    actor: liveCashierName,
    at: nowIso,
    noteId: isDraft
      ? 'Draft pesanan disimpan tanpa memotong stok.'
      : existing
        ? 'Draft pesanan dilanjutkan dan diselesaikan.'
        : 'Transaksi baru dicatat dari menu Catat Transaksi.',
    noteEn: isDraft
      ? 'Order draft saved without deducting stock.'
      : existing
        ? 'Order draft resumed and completed.'
        : 'New transaction recorded from Record Transaction.',
  };

  const catalogProducts = isIncome ? getProducts() : [];
  const validMenuIdSet = new Set(catalogProducts.map((p) => p.id));

  const normalizedMenuItems = isIncome && Array.isArray(payload.menuItems)
    ? payload.menuItems.map((line) => {
        const matchedProd = catalogProducts.find(
          (p) =>
            (line.productId && p.id === line.productId) ||
            (line.productName &&
              String(p.name || '').toLowerCase() ===
                String(line.productName || '').toLowerCase()),
        );
        const buyPrice = Math.max(
          0,
          Math.round(
            Number(
              line.buyPrice ??
                line.buy_price ??
                line.costPrice ??
                line.cost_price ??
                line.hpp ??
                resolveProductHpp(matchedProd),
            ) || 0,
          ),
        );
        return {
          ...line,
          productId: matchedProd?.id || (line.productId && validMenuIdSet.has(line.productId) ? line.productId : null),
          buyPrice,
          costPrice: buyPrice,
        };
      })
    : Array.isArray(payload.menuItems)
      ? payload.menuItems
      : [];

  const candidateMenuId = isIncome
    ? payload.menuItemId || (normalizedMenuItems.length === 1 ? normalizedMenuItems[0]?.productId : null)
    : null;
  const matchedSingleProd = isIncome
    ? catalogProducts.find(
        (p) =>
          (candidateMenuId && p.id === candidateMenuId) ||
          (payload.productName &&
            String(p.name || '').toLowerCase() ===
              String(payload.productName || '').toLowerCase()),
      )
    : null;
  const resolvedMenuItemId =
    candidateMenuId && validMenuIdSet.has(candidateMenuId)
      ? candidateMenuId
      : matchedSingleProd?.id || null;

  let resolvedCostTotal = 0;
  let resolvedUnitBuyPrice = 0;
  if (isIncome) {
    if (normalizedMenuItems.length > 0) {
      resolvedCostTotal = normalizedMenuItems.reduce((sum, line) => {
        const lineQty = Math.max(1, Math.round(Number(line.quantity ?? line.qty) || 1));
        const lineBuy = Math.max(0, Math.round(Number(line.buyPrice ?? line.costPrice) || 0));
        return sum + lineBuy * lineQty;
      }, 0);
      const totalLineQty = normalizedMenuItems.reduce(
        (sum, line) => sum + Math.max(1, Math.round(Number(line.quantity ?? line.qty) || 1)),
        0,
      );
      resolvedUnitBuyPrice =
        normalizedMenuItems.length === 1
          ? Math.max(0, Math.round(Number(normalizedMenuItems[0].buyPrice ?? normalizedMenuItems[0].costPrice) || 0))
          : totalLineQty > 0
            ? Math.round(resolvedCostTotal / totalLineQty)
            : 0;
    } else {
      const explicitUnitBuy = Math.max(0, Math.round(Number(payload.unitBuyPrice ?? payload.unit_buy_price) || 0));
      const fallbackUnitBuy = matchedSingleProd ? resolveProductHpp(matchedSingleProd) : 0;
      resolvedUnitBuyPrice = explicitUnitBuy > 0 ? explicitUnitBuy : fallbackUnitBuy;
      const effectiveQty = qty && qty > 0 ? qty : 1;
      const explicitCost = Number(payload.costTotal ?? payload.cost_total);
      resolvedCostTotal =
        Number.isFinite(explicitCost) && explicitCost > 0
          ? Math.round(explicitCost)
          : Math.round(resolvedUnitBuyPrice * effectiveQty);
    }
  }
  const netRevenue = Math.max(0, totalNumericAmount - taxAmount);
  const resolvedProfit = isIncome ? Math.round(netRevenue - resolvedCostTotal) : 0;

  const rawDescription = String(payload.description ?? '').trim();
  const validProfileId = dbState.profile?.id || null;

  return {
    id: existing?.id || 'AUTO',
    userId: existing?.userId || validProfileId || dbState.activeUserId || null,
    createdBy: existing?.createdBy || validProfileId || null,
    cashierId: liveCashierId,
    cashierName: liveCashierName,
    type: isIncome ? 'income' : 'expense',
    category: isIncome ? 'Penjualan Produk' : String(payload.category || 'Modal Produk').trim(),
    categoryBadgeId: isIncome ? 'Penjualan Produk' : 'Modal Produk',
    categoryBadgeEn: isIncome ? 'Product Sales' : 'Product Cost',
    menuItemId: resolvedMenuItemId,
    productName: isIncome ? payload.productName || normalizedMenuItems[0]?.productName || null : null,
    qty,
    unitPrice,
    unitBuyPrice: resolvedUnitBuyPrice,
    costTotal: resolvedCostTotal,
    profit: resolvedProfit,
    discountAmount,
    discountLabel:
      discountAmount > 0 && payload.discountLabel
        ? String(payload.discountLabel).trim()
        : '',
    taxRate,
    taxAmount,
    amount: totalNumericAmount,
    subtotal: subtotalNumeric,
    subtotalAmount: subtotalNumeric,
    totalAmount: totalNumericAmount,
    amountPaid,
    changeAmount,
    channel: isIncome ? payload.salesChannel || payload.channel || 'Toko Fisik' : null,
    salesChannel: isIncome ? payload.salesChannel || payload.channel || 'Toko Fisik' : null,
    paymentMethod: canonicalMethod,
    bankAccount: isTransfer ? nonCashMeta?.bankCode || null : null,
    paymentAccountId: isTransfer ? payload.paymentAccountId || null : null,
    paymentChannelId: isTransfer ? nonCashMeta?.paymentChannelId || null : null,
    paymentReference: !isCash ? cleanRef : null,
    paymentRef: !isCash ? cleanRef : null,
    referenceCode: !isCash ? cleanRef : null,
    paymentStatus: paymentStatusLabel,
    settlementStatus: isDraft
      ? null
      : !isCash
        ? paymentStatusLabel === 'Pending'
          ? 'pending'
          : 'settled'
        : null,
    paymentDestinationLabel: nonCashMeta?.destinationLabel || null,
    paymentLabel: resolvePaymentLabel(canonicalMethod, payload.paymentAccountId),
    transactionDate: isoTransactionDate,
    description: rawDescription,
    receiptNumber: trimmedReceipt || existing?.receiptNumber || null,
    transactionCode: existing?.transactionCode || null,
    invoiceNumber: existing?.invoiceNumber || null,
    customerId: payload.customerId || null,
    customerName:
      String(payload.customerName ?? '').trim() ||
      (isIncome && !payload.customerId ? 'Pelanggan Umum' : ''),
    notes: String(payload.notes ?? '').trim(),
    menuItems: normalizedMenuItems,
    status: isDraft ? 'draft' : paymentStatusLabel === 'Pending' ? 'pending' : 'completed',
    auditTrail: [nextTrailEntry, ...existingTrail],
    isDemoSeed: false,
    isHistoricalImport: false,
    updatedBy: liveCashierName,
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const toNullableUuid = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
};

async function tryRecordPosSaleViaRpc(
  client,
  payload,
  { draftId = null, liveCashierName = 'Kasir' } = {},
) {
  if (
    payload.type === 'expense' ||
    payload.status === 'draft' ||
    payload.status === 'cancelled'
  ) {
    return null;
  }

  const rawItems =
    Array.isArray(payload.menuItems) && payload.menuItems.length > 0
      ? payload.menuItems
      : payload.menuItemId || payload.productName
        ? [
            {
              productId: payload.menuItemId || null,
              productName: payload.productName || 'Produk',
              quantity: Math.max(1, Math.round(Number(payload.qty) || 1)),
              unitPrice: Math.max(0, Math.round(Number(payload.unitPrice) || 0)),
              buyPrice: Math.max(
                0,
                Math.round(Number(payload.unitBuyPrice ?? payload.buyPrice ?? payload.hpp) || 0),
              ),
              unit: payload.unit || 'pcs',
              itemNote: '',
            },
          ]
        : [];

  if (rawItems.length === 0) {
    return null;
  }

  const rpcItems = rawItems.map((line) => ({
    productId: line.productId || line.menuItemId || null,
    productName: String(line.productName || 'Produk').trim(),
    quantity: Math.max(1, Math.round(Number(line.quantity ?? line.qty) || 1)),
    unitPrice: Math.max(0, Math.round(Number(line.unitPrice ?? line.price) || 0)),
    buyPrice: Math.max(
      0,
      Math.round(Number(line.buyPrice ?? line.buy_price ?? line.hpp ?? line.costPrice) || 0),
    ),
    unit: String(line.unit || 'pcs').trim() || 'pcs',
    itemNote: String(line.itemNote ?? line.item_note ?? '').trim(),
  }));

  const canonicalMethod = normalizePaymentMethodCanonical(payload.paymentMethod);
  const isCash = canonicalMethod === 'Tunai';
  const paymentStatusLabel = isCash
    ? 'Lunas'
    : payload.paymentStatus === 'pending' || payload.paymentStatus === 'Pending'
      ? 'Pending'
      : 'Lunas';
  const txStatus = paymentStatusLabel === 'Pending' ? 'pending' : 'completed';
  const cleanRef = !isCash ? String(payload.paymentReference ?? payload.paymentRef ?? '').trim() : '';

  const { data, error } = await client.rpc('record_pos_sale', {
    p_items: rpcItems,
    p_payment_method: canonicalMethod,
    p_channel: payload.salesChannel || payload.channel || 'Toko Fisik',
    p_discount_amount: Math.max(0, Math.round(Number(payload.discountAmount) || 0)),
    p_discount_label: payload.discountLabel ? String(payload.discountLabel).trim() : null,
    p_tax_amount: Math.max(0, Math.round(Number(payload.taxAmount) || 0)),
    p_tax_rate: Math.max(0, Number(payload.taxRate) || 0),
    p_paid_amount: Math.max(0, Math.round(Number(payload.amountPaid) || 0)),
    p_change_amount: Math.max(0, Math.round(Number(payload.changeAmount) || 0)),
    p_customer_name:
      String(payload.customerName ?? '').trim() ||
      (!toNullableUuid(payload.customerId) ? 'Pelanggan Umum' : 'Pelanggan'),
    p_customer_id: toNullableUuid(payload.customerId),
    p_notes: String(payload.notes ?? '').trim() || null,
    p_cashier_name: liveCashierName || null,
    p_receipt_number: String(payload.receiptNumber ?? '').trim() || null,
    p_payment_account_id: canonicalMethod === 'Transfer' ? payload.paymentAccountId || null : null,
    p_payment_reference: cleanRef || null,
    p_payment_status: paymentStatusLabel,
    p_status: txStatus,
    p_transaction_date: toWibIsoString(payload.transactionDate),
    p_draft_id: draftId || null,
  });

  if (error) {
    const msgLower = String(error.message || '').toLowerCase();
    const isMissingRpc =
      error.code === 'PGRST202' ||
      error.status === 404 ||
      msgLower.includes('could not find the function') ||
      msgLower.includes('record_pos_sale');
    if (isMissingRpc) {
      if (import.meta.env?.DEV) {
        console.warn('[RecordPosSaleRPC] Fallback ke insert standar karena fungsi belum tersedia di database.', error);
      }
      return null;
    }

    logSupabaseError('RecordPosSaleRPC', error);
    const wrapped = new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan transaksi penjualan.',
        'Failed to save sales transaction.',
      ),
    );
    wrapped.cause = error;
    throw wrapped;
  }

  if (!data?.ok || !data?.transaction) {
    return null;
  }

  const created = mapTransactionFromDb(data.transaction);
  const mutations = Array.isArray(data.product_mutations) ? data.product_mutations : [];
  let productStockMutation = null;

  if (mutations.length > 0) {
    try {
      const mutationById = new Map(
        mutations
          .filter((m) => m?.productId)
          .map((m) => [String(m.productId), m]),
      );
      dbState.products = (dbState.products || []).map((prod) => {
        const mut = mutationById.get(String(prod.id));
        if (!mut) return prod;
        const nextStock = Math.max(0, Number(mut.afterStock ?? prod.stock ?? 0));
        const nextMonthlySold = Math.max(
          0,
          Number(prod.monthlySold || 0) + Math.max(0, Number(mut.qtySold || 0)),
        );
        const updatedProd = {
          ...prod,
          stock: prod.trackStock !== false ? nextStock : prod.stock,
          stockQty: prod.trackStock !== false ? nextStock : prod.stockQty,
          monthlySold: nextMonthlySold,
        };
        void syncProductStockNotificationToDb(updatedProd, {
          previousStock: Number(mut.beforeStock ?? prod.stock ?? 0),
        }).catch(() => {});
        return updatedProd;
      });

      const firstMut = mutations.find((m) => Number(m?.stockDeducted || 0) > 0);
      if (firstMut) {
        productStockMutation = {
          productId: firstMut.productId,
          productName: firstMut.productName,
          beforeStock: Math.max(0, Number(firstMut.beforeStock ?? 0)),
          afterStock: Math.max(0, Number(firstMut.afterStock ?? 0)),
          deducted: Math.max(0, Number(firstMut.stockDeducted ?? 0)),
        };
      }
      emitDataSync('products');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: dbState.products }),
        );
      }
    } catch (syncErr) {
      if (import.meta.env?.DEV) {
        console.warn('[RecordPosSaleRPC] Non-blocking stock cache sync warning:', syncErr);
      }
    }
  }

  return {
    transaction: created,
    productStockMutation,
    rpcSummary: data,
  };
}

export async function createTransaction(payload, options = {}) {
  const client = requireSupabaseClient();
  const currentList = getRecentTransactions();
  const trimmedReceipt = String(payload.receiptNumber ?? '').trim();

  if (trimmedReceipt && !options.allowBatchReceiptReuse) {
    const duplicate = currentList.some(
      (trx) =>
        trx.receiptNumber &&
        trx.receiptNumber.toLowerCase() === trimmedReceipt.toLowerCase(),
    );
    if (duplicate) {
      throw new Error(
        `Nomor nota "${trimmedReceipt}" sudah tercatat di toko ini.`,
      );
    }
  }

  const nowIso = toWibIsoString();
  const { liveSettings, liveCashierName, liveCashierId } =
    await resolveTransactionContext(client);

  // Primary atomic path: record_pos_sale RPC (handles buy_price, profit, transaction_items, stock deduction & stock_movements atomically)
  const rpcOutcome = await tryRecordPosSaleViaRpc(client, payload, {
    draftId: null,
    liveCashierName,
  });

  if (rpcOutcome?.transaction) {
    const created = rpcOutcome.transaction;
    const nextList = sortByNewest([
      created,
      ...currentList.filter((t) => t.id !== created.id),
    ]);
    dbState.transactions = nextList;
    try {
      emitDataSync('transactions');
      emitDataSync('cashRegister');
    } catch (syncErr) {
      if (import.meta.env?.DEV) {
        console.warn('[CreateTransaction] Non-blocking emitDataSync warning:', syncErr);
      }
    }
    return {
      transaction: created,
      transactions: nextList,
      productStockMutation: rpcOutcome.productStockMutation,
      stockWarning: null,
      endpoint: TRANSACTION_API_ENDPOINTS.CREATE_TRANSACTION,
    };
  }

  // Fallback pre-validation & insert path (if record_pos_sale RPC is not yet deployed)

  // Pre-validate live product stock before creating completed POS sale
  if (
    payload.type !== 'expense' &&
    payload.status !== 'draft' &&
    payload.status !== 'cancelled'
  ) {
    const saleLines =
      Array.isArray(payload.menuItems) && payload.menuItems.length > 0
        ? payload.menuItems
        : payload.menuItemId || payload.productName
          ? [
              {
                productId: payload.menuItemId || null,
                productName: payload.productName || null,
                quantity: payload.qty || 1,
              },
            ]
          : [];
    for (const line of saleLines) {
      const requestedQty = Math.max(0, Math.round(Number(line.quantity ?? line.qty) || 0));
      if (requestedQty <= 0) continue;
      const targetProd = (dbState.products || []).find(
        (p) =>
          (line.productId && p.id === line.productId) ||
          (line.productName &&
            p.name?.toLowerCase() === String(line.productName).trim().toLowerCase()),
      );
      if (!targetProd || targetProd.trackStock === false) continue;

      let availableStock = Math.max(0, Number(targetProd.stock ?? targetProd.stockQty ?? 0));
      try {
        const { data: freshRow } = await client
          .from('menu_items')
          .select('stock, stock_qty, track_stock, name, unit')
          .eq('id', targetProd.id)
          .maybeSingle();
        if (freshRow) {
          if (freshRow.track_stock === false) continue;
          availableStock = Math.max(0, Number(freshRow.stock ?? freshRow.stock_qty ?? 0));
        }
      } catch {
        // Fallback to cached product snapshot
      }
      if (availableStock < requestedQty) {
        throw new Error(
          `Stok ${targetProd.name} tidak mencukupi (tersisa ${availableStock} ${targetProd.unit || 'pcs'}).`,
        );
      }
    }
  }

  const draft = buildTransactionPayload(payload, {
    liveCashierId,
    liveCashierName,
  });

  const dbPayload = mapTransactionToDb(draft);
  const { data, error } = await client
    .from('transactions')
    .insert(dbPayload)
    .select('*')
    .single();

  if (error) {
    logSupabaseError('CreateTransactionInsert', error);
    const wrapped = new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan transaksi baru.',
        'Failed to save new transaction.',
      ),
    );
    wrapped.cause = error;
    throw wrapped;
  }

  let created = mapTransactionFromDb(data);

  // Non-blocking post-save steps: sync line items & deduct stock without failing the saved transaction
  try {
    await syncTransactionItemsToDb(client, created.id, created.menuItems);
  } catch (err) {
    logSupabaseError('CreateTransactionSyncItems', err);
  }

  let productStockMutation = null;
  let stockWarning = null;

  // Transaksi draft TIDAK memotong stok sampai status menjadi completed
  if (created.status !== 'draft' && created.status !== 'cancelled') {
    try {
      const deducted = await deductStockForCompletedTransaction(
        client,
        created,
        liveSettings,
        nowIso,
      );
      created = deducted.transaction;
      productStockMutation = deducted.productStockMutation;
      stockWarning = deducted.stockWarning || null;
    } catch (err) {
      logSupabaseError('CreateTransactionDeductStock', err);
      stockWarning = 'Transaksi tersimpan, namun pembaruan stok perlu dicek kembali.';
    }
  }

  if (created.status === 'draft') {
    const nextDrafts = sortByNewest([created, ...getDraftTransactions()]);
    dbState.draftTransactions = nextDrafts;
    emitDataSync('drafts');
    return {
      transaction: created,
      drafts: nextDrafts,
      transactions: currentList,
      productStockMutation,
      stockWarning,
      endpoint: TRANSACTION_API_ENDPOINTS.CREATE_TRANSACTION,
    };
  }

  const nextList = sortByNewest([created, ...currentList]);
  dbState.transactions = nextList;
  emitDataSync('transactions');
  emitDataSync('cashRegister');

  return {
    transaction: created,
    transactions: nextList,
    productStockMutation,
    stockWarning,
    endpoint: TRANSACTION_API_ENDPOINTS.CREATE_TRANSACTION,
  };
}

export async function fetchDraftTransactions() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('transactions')
    .select('*')
    .eq('status', 'draft')
    .eq('is_demo_seed', false)
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat daftar draft tersimpan.',
        'Failed to load saved order drafts.',
      ),
    );
  }

  const mapped = sortByNewest((data || []).map(mapTransactionFromDb));
  dbState.draftTransactions = mapped;
  emitDataSync('drafts');
  return mapped;
}

export async function savePosDraft(payload, existingDraftId = null) {
  if (!existingDraftId) {
    return createTransaction({ ...payload, status: 'draft' });
  }

  const client = requireSupabaseClient();
  const existing = getDraftTransactions().find((d) => d.id === existingDraftId);
  if (!existing) {
    return createTransaction({ ...payload, status: 'draft' });
  }

  const { liveCashierName, liveCashierId } = await resolveTransactionContext(client);
  const draftModel = buildTransactionPayload(
    { ...payload, status: 'draft' },
    { liveCashierId, liveCashierName, existing },
  );
  const dbRow = mapTransactionToDb(draftModel);
  delete dbRow.id;
  delete dbRow.transaction_code;
  delete dbRow.invoice_number;

  const { data, error } = await client
    .from('transactions')
    .update(dbRow)
    .eq('id', existingDraftId)
    .eq('status', 'draft')
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui draft pesanan di database.',
        'Failed to update order draft in database.',
      ),
    );
  }

  const updated = mapTransactionFromDb(data);
  await syncTransactionItemsToDb(client, updated.id, updated.menuItems);

  const nextDrafts = sortByNewest(
    getDraftTransactions().map((d) => (d.id === updated.id ? updated : d)),
  );
  dbState.draftTransactions = nextDrafts;
  emitDataSync('drafts');

  return {
    transaction: updated,
    drafts: nextDrafts,
    transactions: getRecentTransactions(),
  };
}

export async function completePosDraft(draftId, payload) {
  const client = requireSupabaseClient();
  const existing = getDraftTransactions().find((d) => d.id === draftId);
  if (!existing) {
    return createTransaction({ ...payload, status: 'completed' });
  }

  const nowIso = toWibIsoString();
  const { liveSettings, liveCashierName, liveCashierId } =
    await resolveTransactionContext(client);

  const rpcOutcome = await tryRecordPosSaleViaRpc(
    client,
    { ...payload, status: 'completed' },
    { draftId, liveCashierName },
  );

  if (rpcOutcome?.transaction) {
    const completed = rpcOutcome.transaction;
    dbState.draftTransactions = getDraftTransactions().filter((d) => d.id !== draftId);
    const nextList = sortByNewest([
      completed,
      ...getRecentTransactions().filter((t) => t.id !== completed.id),
    ]);
    dbState.transactions = nextList;
    try {
      emitDataSync('drafts');
      emitDataSync('transactions');
      emitDataSync('cashRegister');
    } catch (syncErr) {
      if (import.meta.env?.DEV) {
        console.warn('[CompletePosDraft] Non-blocking emitDataSync warning:', syncErr);
      }
    }
    return {
      transaction: completed,
      transactions: nextList,
      drafts: dbState.draftTransactions,
      productStockMutation: rpcOutcome.productStockMutation,
      stockWarning: null,
    };
  }

  const completedModel = buildTransactionPayload(
    { ...payload, status: 'completed' },
    { liveCashierId, liveCashierName, existing },
  );
  const dbRow = mapTransactionToDb(completedModel);
  delete dbRow.id;
  delete dbRow.transaction_code;
  delete dbRow.invoice_number;

  const { data, error } = await client
    .from('transactions')
    .update(dbRow)
    .eq('id', draftId)
    .eq('status', 'draft')
    .select('*')
    .single();

  if (error) {
    logSupabaseError('CompletePosDraftUpdate', error);
    const wrapped = new Error(
      formatSupabaseError(
        error,
        'Gagal menyelesaikan pembayaran draft pesanan.',
        'Failed to complete draft order payment.',
      ),
    );
    wrapped.cause = error;
    throw wrapped;
  }

  let completed = mapTransactionFromDb(data);
  try {
    await syncTransactionItemsToDb(client, completed.id, completed.menuItems);
  } catch (err) {
    logSupabaseError('CompletePosDraftSyncItems', err);
  }

  let productStockMutation = null;
  let stockWarning = null;
  if (completed.status !== 'draft' && completed.status !== 'cancelled') {
    try {
      const deducted = await deductStockForCompletedTransaction(
        client,
        completed,
        liveSettings,
        nowIso,
      );
      completed = deducted.transaction;
      productStockMutation = deducted.productStockMutation;
      stockWarning = deducted.stockWarning || null;
    } catch (err) {
      logSupabaseError('CompletePosDraftDeductStock', err);
      stockWarning = 'Transaksi tersimpan, namun pembaruan stok perlu dicek kembali.';
    }
  }

  dbState.draftTransactions = getDraftTransactions().filter((d) => d.id !== draftId);
  const nextList = sortByNewest([
    completed,
    ...getRecentTransactions().filter((t) => t.id !== completed.id),
  ]);
  dbState.transactions = nextList;
  emitDataSync('drafts');
  emitDataSync('transactions');
  emitDataSync('cashRegister');

  return {
    transaction: completed,
    transactions: nextList,
    drafts: dbState.draftTransactions,
    productStockMutation,
    stockWarning,
  };
}

export async function deletePosDraft(draftId) {
  const client = requireSupabaseClient();
  const { error } = await client
    .from('transactions')
    .delete()
    .eq('id', draftId)
    .eq('status', 'draft');

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menghapus draft pesanan.',
        'Failed to delete order draft.',
      ),
    );
  }

  dbState.draftTransactions = getDraftTransactions().filter((d) => d.id !== draftId);
  emitDataSync('drafts');
  return dbState.draftTransactions;
}

export async function updateTransaction(
  trxId,
  payload,
  actor = dbState.profile?.full_name || OUTLET_CASHIER_SESSION.cashierName,
) {
  const client = requireSupabaseClient();
  const currentList = getRecentTransactions();
  const target = currentList.find((item) => item.id === trxId);
  if (!target) {
    throw new Error('Transaksi yang akan diperbarui tidak ditemukan.');
  }
  if (target.status === 'cancelled') {
    throw new Error(
      'Transaksi yang sudah dibatalkan tidak dapat diubah kembali.',
    );
  }

  const trimmedReceipt = String(payload.receiptNumber ?? '').trim();
  if (trimmedReceipt) {
    const duplicate = currentList.some(
      (trx) =>
        trx.id !== trxId &&
        trx.receiptNumber &&
        trx.receiptNumber.toLowerCase() === trimmedReceipt.toLowerCase(),
    );
    if (duplicate) {
      throw new Error(
        `Nomor nota "${trimmedReceipt}" sudah tercatat pada transaksi lain.`,
      );
    }
  }

  const nextType = payload.type || target.type;
  const allCategories = getCategoriesForType(nextType);
  const selectedCat = allCategories.find((cat) => cat.id === payload.category);
  const isoTransactionDate = toWibIsoString(payload.transactionDate);
  const nowIso = toWibIsoString();
  const nextAmount = Math.round(Number(payload.amount));
  const nextPaymentMethod = normalizePaymentMethodCanonical(
    payload.paymentMethod || target.paymentMethod,
  );
  const nextPaymentAccountId =
    nextPaymentMethod === 'Transfer' ? payload.paymentAccountId : null;
  const nextPaymentLabel = resolvePaymentLabel(
    nextPaymentMethod,
    nextPaymentAccountId,
  );

  const changePartsId = [];
  const changePartsEn = [];
  if (target.amount !== nextAmount) {
    changePartsId.push(
      `Nominal ${formatRupiah(target.amount, true)} -> ${formatRupiah(nextAmount, true)}`,
    );
    changePartsEn.push(
      `Amount ${formatRupiah(target.amount, true)} -> ${formatRupiah(nextAmount, true)}`,
    );
  }
  if (target.category !== payload.category) {
    changePartsId.push(
      `Kategori: ${selectedCat?.badgeId || payload.category}`,
    );
    changePartsEn.push(
      `Category: ${selectedCat?.badgeEn || payload.category}`,
    );
  }
  if (
    target.paymentMethod !== nextPaymentMethod ||
    target.paymentAccountId !== nextPaymentAccountId
  ) {
    changePartsId.push(`Metode: ${nextPaymentLabel}`);
    changePartsEn.push(`Method: ${nextPaymentLabel}`);
  }
  if (target.description !== String(payload.description ?? '').trim()) {
    changePartsId.push('Deskripsi diperbarui');
    changePartsEn.push('Description updated');
  }

  const auditEntry = {
    action: 'edited',
    actor,
    at: nowIso,
    noteId:
      changePartsId.length > 0
        ? changePartsId.join(', ')
        : 'Detail catatan transaksi diperbarui.',
    noteEn:
      changePartsEn.length > 0
        ? changePartsEn.join(', ')
        : 'Transaction details updated.',
  };

  const existingTrail = Array.isArray(target.auditTrail)
    ? target.auditTrail
    : [
        {
          action: 'created',
          actor: target.cashierName || OUTLET_CASHIER_SESSION.cashierName,
          at: target.createdAt || target.transactionDate,
          noteId: 'Catatan transaksi awal.',
          noteEn: 'Initial transaction entry.',
        },
      ];

  const draft = {
    ...target,
    type: nextType,
    category: payload.category,
    categoryBadgeId: selectedCat?.badgeId || payload.category,
    categoryBadgeEn: selectedCat?.badgeEn || payload.category,
    amount: nextAmount,
    paymentMethod: nextPaymentMethod,
    paymentAccountId: nextPaymentAccountId,
    paymentLabel: nextPaymentLabel,
    transactionDate: isoTransactionDate,
    description: String(payload.description ?? '').trim(),
    receiptNumber: trimmedReceipt,
    customerId:
      payload.customerId !== undefined ? payload.customerId : target.customerId || null,
    customerName:
      payload.customerName !== undefined
        ? String(payload.customerName ?? '').trim()
        : target.customerName || '',
    notes: String(payload.notes ?? '').trim(),
    updatedBy: actor,
    auditTrail: [auditEntry, ...existingTrail],
  };

  const dbRow = mapTransactionToDb(draft);
  delete dbRow.id;

  const { data, error } = await client
    .from('transactions')
    .update(dbRow)
    .eq('id', trxId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui data transaksi di database.',
        'Failed to update transaction in database.',
      ),
    );
  }

  const updated = mapTransactionFromDb(data);
  const nextList = sortByNewest(
    currentList.map((item) => (item.id === trxId ? updated : item)),
  );
  dbState.transactions = nextList;
  emitDataSync('transactions');

  addSharedNotification({
    id: `notif-edit-${trxId}-${Date.now()}`,
    titleId: `Transaksi Diperbarui: ${trxId}`,
    titleEn: `Transaction Updated: ${trxId}`,
    descId: `${updated.description} (${formatRupiah(updated.amount, true)}) diubah oleh ${actor}.`,
    descEn: `${updated.description} (${formatRupiah(updated.amount, true)}) edited by ${actor}.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    transaction: updated,
    transactions: nextList,
    endpoint: TRANSACTION_API_ENDPOINTS.UPDATE_TRANSACTION,
  };
}

export async function voidTransaction(
  trxId,
  reason,
  actor = dbState.profile?.full_name || OUTLET_CASHIER_SESSION.cashierName,
) {
  const client = requireSupabaseClient();
  const cleanReason = String(reason ?? '').trim();
  if (cleanReason.length < 3) {
    throw new Error('Alasan pembatalan wajib diisi minimal 3 karakter.');
  }

  const currentList = getRecentTransactions();
  const target = currentList.find((item) => item.id === trxId);
  if (!target) {
    throw new Error('Transaksi tidak ditemukan di buku kas.');
  }
  if (target.status === 'cancelled') {
    throw new Error('Transaksi ini sudah berstatus dibatalkan.');
  }

  const nowIso = toWibIsoString();
  const existingTrail = Array.isArray(target.auditTrail)
    ? target.auditTrail
    : [
        {
          action: 'created',
          actor: target.cashierName || OUTLET_CASHIER_SESSION.cashierName,
          at: target.createdAt || target.transactionDate,
          noteId: 'Catatan transaksi awal.',
          noteEn: 'Initial transaction entry.',
        },
      ];

  const auditEntry = {
    action: 'voided',
    actor,
    at: nowIso,
    noteId: `Dibatalkan (Void): ${cleanReason}`,
    noteEn: `Voided: ${cleanReason}`,
  };

  const nextConsumed = target.inventoryConsumed
    ? { ...target.inventoryConsumed, reversed: true, reversedAt: nowIso }
    : target.inventoryConsumed;

  const { data, error } = await client
    .from('transactions')
    .update({
      status: 'cancelled',
      void_reason: cleanReason,
      voided_by: actor,
      voided_at: nowIso,
      updated_by: actor,
      audit_trail: [auditEntry, ...existingTrail],
      inventory_consumed: nextConsumed || null,
    })
    .eq('id', trxId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal membatalkan transaksi (Void) di database.',
        'Failed to void transaction in database.',
      ),
    );
  }

  const updated = mapTransactionFromDb(data);
  const nextList = sortByNewest(
    currentList.map((item) => (item.id === trxId ? updated : item)),
  );
  dbState.transactions = nextList;
  emitDataSync('transactions');

  // Kembalikan stok produk (menu_items.stock_qty) & kurangi monthly_sold jika transaksi penjualan dibatalkan
  if (target.type === 'income') {
    const productMutations = Array.isArray(target.inventoryConsumed?.productMutations)
      ? target.inventoryConsumed.productMutations
      : Array.isArray(target.menuItems) && target.menuItems.length > 0
        ? target.menuItems.map((item) => ({
            productId: item.productId || null,
            productName: item.productName || null,
            qtySold: Math.max(0, Math.round(Number(item.quantity) || 0)),
            stockDeducted: 0,
          }))
        : target.menuItemId || target.productName
          ? [
              {
                productId: target.menuItemId || null,
                productName: target.productName || null,
                qtySold: Math.max(0, Math.round(Number(target.qty) || 1)),
                stockDeducted: 0,
              },
            ]
          : [];

    for (const mut of productMutations) {
      const targetProd = (dbState.products || []).find(
        (p) =>
          (mut.productId && p.id === mut.productId) ||
          (mut.productName &&
            p.name?.toLowerCase() === String(mut.productName).trim().toLowerCase()),
      );
      const prodId = mut.productId || targetProd?.id;
      if (!prodId) continue;

      try {
        const qtySold = Math.max(0, Math.round(Number(mut.qtySold) || 0));
        const stockToRestore = Math.max(0, Math.round(Number(mut.stockDeducted) || 0));
        const docCode = target.invoiceNumber || target.transactionCode || target.receiptNumber || trxId;
        const voidReasonNote = `Pembatalan #${docCode}`;

        const rpcRes = await client.rpc('adjust_menu_stock', {
          p_menu_item_id: prodId,
          p_change_qty: stockToRestore,
          p_reason: voidReasonNote,
          p_reference_id: trxId,
          p_movement_type: 'void_reversal',
          p_actor: actor,
          p_is_opname: false,
          p_new_stock: null,
          p_sold_delta: -qtySold,
        });

        if (!rpcRes.error && rpcRes.data?.menu_item) {
          const mappedProd = mapProductFromDb(rpcRes.data.menu_item);
          if (rpcRes.data.movement) {
            const mappedMov = mapStockMovementFromDb(rpcRes.data.movement);
            dbState.stockMovements = [mappedMov, ...(dbState.stockMovements || [])];
            emitDataSync('stockMovements');
          }
          dbState.products = (dbState.products || []).map((p) =>
            p.id === mappedProd.id ? mappedProd : p,
          );
          emitDataSync('products');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: dbState.products }),
            );
          }
          void syncProductStockNotificationToDb(mappedProd);
          continue;
        }

        const { data: freshProdRow } = await client
          .from('menu_items')
          .select('*')
          .eq('id', prodId)
          .maybeSingle();
        if (!freshProdRow) continue;

        const latestProd = mapProductFromDb(freshProdRow);
        const hasTrackedStock =
          latestProd.trackStock !== false ||
          (latestProd.stock !== null && latestProd.stock !== undefined) ||
          (latestProd.stockQty !== null && latestProd.stockQty !== undefined);

        const updatePatch = {
          monthly_sold: Math.max(0, Number(latestProd.monthlySold || 0) - qtySold),
          updated_by: actor,
        };

        if (hasTrackedStock && stockToRestore > 0) {
          const beforeStock = Math.max(0, Number(latestProd.stock ?? latestProd.stockQty ?? 0));
          const afterStock = beforeStock + stockToRestore;
          updatePatch.stock = afterStock;
          updatePatch.stock_qty = afterStock;

          const movPayload = mapStockMovementToDb({
            id: `STK-PRD-REV-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            inventoryItemId: null,
            menuItemId: latestProd.id,
            itemType: 'menu',
            itemId: latestProd.id,
            itemName: latestProd.name,
            type: 'void_reversal',
            quantity: stockToRestore,
            changeQty: stockToRestore,
            unit: latestProd.unit || 'pcs',
            stockBefore: beforeStock,
            stockAfter: afterStock,
            reason: voidReasonNote,
            referenceId: trxId,
            createdBy: actor,
            createdAt: nowIso,
          });
          const { data: movRow } = await client
            .from('stock_movements')
            .insert(movPayload)
            .select('*')
            .maybeSingle();
          if (movRow) {
            const mappedMov = mapStockMovementFromDb(movRow);
            dbState.stockMovements = [mappedMov, ...(dbState.stockMovements || [])];
            emitDataSync('stockMovements');
          }
        }

        const { data: updatedProdRow } = await client
          .from('menu_items')
          .update(updatePatch)
          .eq('id', latestProd.id)
          .select('*')
          .maybeSingle();

        if (updatedProdRow) {
          const mappedProd = mapProductFromDb(updatedProdRow);
          dbState.products = (dbState.products || []).map((p) =>
            p.id === mappedProd.id ? mappedProd : p,
          );
          emitDataSync('products');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: dbState.products }),
            );
          }
          void syncProductStockNotificationToDb(mappedProd);
        }
      } catch {
        // Keep void status committed even if product counter reversal fails.
      }
    }
  }

  addSharedNotification({
    id: `notif-void-${trxId}-${Date.now()}`,
    dedupKey: `trx-void-${trxId}`,
    referenceId: trxId,
    targetRoute: '/riwayat-transaksi',
    targetRoles: ['owner', 'cashier'],
    titleId: `Transaksi Dibatalkan (Void): ${trxId}`,
    titleEn: `Transaction Voided: ${trxId}`,
    descId: `${target.description} (${formatRupiah(target.amount, true)}) dibatalkan. Alasan: ${cleanReason}`,
    descEn: `${target.description} (${formatRupiah(target.amount, true)}) voided. Reason: ${cleanReason}`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'void',
  });

  return {
    transaction: updated,
    transactions: nextList,
    endpoint: TRANSACTION_API_ENDPOINTS.VOID_TRANSACTION,
  };
}

export async function confirmTransactionPaid(
  trxId,
  actor = dbState.profile?.full_name || OUTLET_CASHIER_SESSION.cashierName,
) {
  const client = requireSupabaseClient();
  const currentList = getRecentTransactions();
  const target = currentList.find((item) => item.id === trxId);
  if (!target) {
    throw new Error('Transaksi tidak ditemukan di buku kas.');
  }

  const nowIso = toWibIsoString();
  const existingTrail = Array.isArray(target.auditTrail) ? target.auditTrail : [];
  const auditEntry = {
    action: 'completed',
    actor,
    at: nowIso,
    noteId: 'Pembayaran dikonfirmasi lunas.',
    noteEn: 'Payment confirmed as paid.',
  };

  const { data, error } = await client
    .from('transactions')
    .update({
      status: 'completed',
      payment_status: 'Lunas',
      settlement_status: target.paymentMethod === 'Tunai' ? null : 'settled',
      updated_by: actor,
      audit_trail: [auditEntry, ...existingTrail],
    })
    .eq('id', trxId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mengonfirmasi pelunasan transaksi di database.',
        'Failed to confirm transaction payment in database.',
      ),
    );
  }

  const updated = mapTransactionFromDb(data);
  const nextList = sortByNewest(
    currentList.map((item) => (item.id === trxId ? updated : item)),
  );
  dbState.transactions = nextList;
  emitDataSync('transactions');
  return {
    transaction: updated,
    transactions: nextList,
  };
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportTransactionsCsv({
  transactions = [],
  categoriesMap = {},
  periodLabel = 'Bulan Ini',
  lang = 'ID',
}) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    throw new Error(
      lang === 'ID'
        ? 'Tidak ada data transaksi yang sesuai filter untuk diekspor.'
        : 'There are no filtered transactions to export.',
    );
  }

  const isId = lang === 'ID';
  const productLookup = buildProductLookup(getProducts());
  const headers = isId
    ? [
        'No. Transaksi',
        'Tanggal Transaksi',
        'Waktu',
        'Toko',
        'Nama Kasir',
        'Jenis Transaksi',
        'Kategori',
        'Deskripsi',
        'Nama Pelanggan',
        'Metode Pembayaran',
        'Nominal',
        'Modal (Harga Beli)',
        'Profit',
        'Status',
        'Catatan',
      ]
    : [
        'Transaction No.',
        'Transaction Date',
        'Time',
        'Store',
        'Cashier Name',
        'Transaction Type',
        'Category',
        'Description',
        'Customer Name',
        'Payment Method',
        'Amount',
        'Cost (Buy Price)',
        'Profit',
        'Status',
        'Notes',
      ];

  const rows = [headers];

  for (const trx of transactions) {
    const catObj = categoriesMap[trx.category];
    const categoryLabel = catObj
      ? isId
        ? catObj.labelId
        : catObj.labelEn
      : isId
        ? trx.categoryBadgeId || trx.category
        : trx.categoryBadgeEn || trx.category;

    const paymentInfo = resolvePaymentMethodInfo(trx);
    const paymentLabel = isId ? paymentInfo.labelId : paymentInfo.labelEn;
    const typeLabel =
      trx.type === 'expense'
        ? isId
          ? 'Pengeluaran'
          : 'Expense'
        : isId
          ? 'Pemasukan'
          : 'Income';

    const statusLabel =
      trx.status === 'cancelled'
        ? isId
          ? 'Dibatalkan'
          : 'Voided'
        : trx.status === 'pending'
          ? isId
            ? 'Menunggu'
            : 'Pending'
          : isId
            ? 'Tercatat'
            : 'Recorded';

    const signedAmount = `${trx.type === 'expense' ? '-' : '+'}${formatRupiah(
      trx.amount,
      false,
    )}`;
    const calc = calculateTransactionProductProfit(trx, productLookup);

    const noteParts = [trx.notes, trx.voidReason ? `Void: ${trx.voidReason}` : '']
      .filter(Boolean)
      .join(' | ');

    const docNumber =
      trx.invoiceNumber || trx.transactionCode || trx.receiptNumber || trx.id;

    rows.push([
      docNumber,
      formatWibDateOnly(trx.transactionDate || trx.createdAt, lang),
      formatWibTimeOnly(trx.transactionDate || trx.createdAt),
      dbState.storeSettings?.profile?.displayName || 'PumpkinutFood Khas Cepu',
      trx.cashierName || '-',
      typeLabel,
      categoryLabel,
      trx.description || '-',
      trx.customerName || '-',
      paymentLabel,
      signedAmount,
      formatRupiah(calc.costTotal, false),
      formatRupiah(calc.profit, false),
      statusLabel,
      noteParts || '-',
    ]);
  }

  const csvContent = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayWib = getWibDateKey(new Date());
  const periodSlug = String(periodLabel || 'rekap')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filename = periodSlug
    ? `PumpkinutFood_Riwayat_Transaksi_${todayWib}_${periodSlug}.csv`
    : `PumpkinutFood_Riwayat_Transaksi_${todayWib}.csv`;

  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    filename,
    exportedCount: transactions.length,
    endpoint: TRANSACTION_API_ENDPOINTS.EXPORT,
  };
}

export function getTransactionLedgerTotals() {
  const list = getRecentTransactions();
  const productLookup = buildProductLookup(getProducts());
  let incomeTotal = 0;
  let expenseTotal = 0;
  let incomeCount = 0;
  const expenseCount = 0;

  for (const trx of list) {
    if (trx.isDemoSeed || trx.status === 'cancelled' || trx.status === 'draft') continue;
    if (trx.type === 'expense') continue;
    const amount = Math.max(0, Math.round(Number(trx.amount) || 0));
    incomeTotal += amount;
    incomeCount += 1;
    const calc = calculateTransactionProductProfit(trx, productLookup);
    expenseTotal += calc.costTotal;
  }

  return {
    incomeTotal,
    expenseTotal,
    incomeCount,
    expenseCount,
  };
}

export function getSharedNotifications() {
  return Array.isArray(dbState.notifications) ? dbState.notifications : [];
}

function inferNotificationRoute(notification = {}) {
  if (notification.targetRoute) return notification.targetRoute;
  const text = `${notification.title || notification.titleId || ''} ${notification.id || ''}`.toLowerCase();
  if (text.includes('trx') || text.includes('transaksi')) {
    return '/riwayat-transaksi';
  }
  if (text.includes('stok') || text.includes('menu')) {
    return '/menu-inventaris';
  }
  if (text.includes('jurnal') || text.includes('keuangan')) {
    return '/laporan-keuangan';
  }
  if (text.includes('tiket') || text.includes('bantuan')) {
    return '/pusat-bantuan';
  }
  return null;
}

export function addSharedNotification(notification) {
  if (!notification) return getSharedNotifications();
  const normalized = {
    ...notification,
    title: notification.title || notification.titleId || 'Notifikasi Toko',
    message: notification.message || notification.descId || '',
    targetRoute: inferNotificationRoute(notification),
    type:
      notification.type === 'warning' || notification.type === 'error'
        ? 'stock'
        : notification.type === 'success'
          ? 'transaction'
          : notification.type || 'system',
    unread: true,
    isRead: false,
    createdAt: notification.createdAt || new Date().toISOString(),
  };
  void persistNotificationToDb(normalized);
  return getSharedNotifications();
}

export function markAllSharedNotificationsRead() {
  const readAt = new Date().toISOString();
  const next = getSharedNotifications().map((item) => ({
    ...item,
    isRead: true,
    unread: false,
    readAt: item.readAt || readAt,
  }));
  dbState.notifications = next;
  emitDataSync('notifications');

  if (supabase && dbState.activeUserId) {
    void supabase
      .from('store_notifications')
      .update({ is_read: true, read_at: readAt })
      .eq('is_read', false);
  }
  return next;
}

export function markSharedNotificationRead(notifId) {
  const readAt = new Date().toISOString();
  const next = getSharedNotifications().map((item) =>
    item.id === notifId ? { ...item, isRead: true, unread: false, readAt } : item,
  );
  dbState.notifications = next;
  emitDataSync('notifications');

  if (supabase && dbState.activeUserId && notifId) {
    void supabase
      .from('store_notifications')
      .update({ is_read: true, read_at: readAt })
      .eq('id', notifId);
  }
  return next;
}
