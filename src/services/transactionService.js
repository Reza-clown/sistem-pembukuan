import {
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
} from '../constants/transactionData';
import {
  formatSupabaseError,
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
import { PRODUCTS_UPDATED_EVENT } from './productService';
import { formatRupiah } from '../utils/currency';
import {
  formatWibDateOnly,
  formatWibTimeOnly,
  getWibDateKey,
  toWibIsoString,
} from '../utils/transactionValidation';
import { getPeriodBounds, ledgerKpis } from '../utils/transactionFilters';
import {
  consumeInventoryForTransaction,
  reverseInventoryForVoidedTransaction,
} from './recipeService';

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
    if (scope === 'transactions' || scope === 'reset' || scope === 'all') {
      invalidateTransactionPageCache();
    }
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

  if (filters.typeFilter && filters.typeFilter !== 'all') {
    q = q.eq('type', filters.typeFilter);
  }

  if (filters.paymentFilter && filters.paymentFilter !== 'all') {
    if (filters.paymentFilter === 'cash') {
      q = q.in('payment_method', ['Tunai', 'cash', 'Tunai (Laci Kasir)']);
    } else if (filters.paymentFilter === 'shopee') {
      q = q.in('payment_method', ['ShopeePay/Transfer Shopee', 'shopee']);
    } else if (filters.paymentFilter === 'transfer') {
      q = q.not(
        'payment_method',
        'in',
        '("Tunai","cash","Tunai (Laci Kasir)","ShopeePay/Transfer Shopee","shopee")',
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
    avgIncome,
    expenseRatioPct,
    marginPercent,
    // Legacy aliases preserved for compatibility
    totalIncome: incomeTotal,
    totalExpense: expenseTotal,
    netCashFlow: netSurplus,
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

  // 1. Primary path: server-side PostgreSQL RPC aggregating 100% of matching rows
  const { data: rpcData, error: rpcError } = await client.rpc(
    'get_transaction_history_kpis',
    {
      p_period: period,
      p_start_date: period === 'custom' && filters.customStartDate ? filters.customStartDate : null,
      p_end_date: period === 'custom' && filters.customEndDate ? filters.customEndDate : null,
      p_type: filters.typeFilter || 'all',
      p_payment: filters.paymentFilter || 'all',
      p_search: rawSearch || null,
    },
  );

  if (!rpcError && rpcData && typeof rpcData === 'object') {
    const kpis = normalizeHistoryKpis(rpcData);
    summaryKpiCache.set(sig, { kpis, fetchedAt: Date.now() });
    return kpis;
  }

<<<<<<< HEAD
  let totalIncome = 0;
  let totalExpense = 0;
  let completedCount = 0;

  for (const row of data || []) {
    if (row.status === 'cancelled') continue;
    completedCount += 1;
    const amt = Math.max(0, Math.round(Number(row.amount) || 0));
    if (row.type === 'expense') totalExpense += amt;
    else totalIncome += amt;
  }

  // Same counting as calculateTransactionKpis: cancelled rows are not counted.
  const kpis = ledgerKpis(completedCount, totalIncome, totalExpense);
=======
  // 2. Resilient fallback if RPC is not yet deployed: paginate in 1,000-row chunks (no PostgREST truncation)
  const chunkSize = 1000;
  const maxChunks = 25;
  let incomeTotal = 0;
  let expenseTotal = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let activeCount = 0;
  let voidCount = 0;

  for (let chunk = 0; chunk < maxChunks; chunk += 1) {
    const from = chunk * chunkSize;
    const to = from + chunkSize - 1;
    const baseQuery = applyServerTransactionFilters(
      client
        .from('transactions')
        .select('type,amount,total_amount,status')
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
      if (row.status === 'cancelled') {
        voidCount += 1;
        continue;
      }
      activeCount += 1;
      const amt = Math.round(Number(row.total_amount) || Number(row.amount) || 0);
      if (row.type === 'expense') {
        expenseTotal += amt;
        expenseCount += 1;
      } else {
        incomeTotal += amt;
        incomeCount += 1;
      }
    }

    if (batch.length < chunkSize) {
      break;
    }
  }

  const kpis = normalizeHistoryKpis({
    totalRows: activeCount + voidCount,
    activeCount,
    voidCount,
    incomeCount,
    expenseCount,
    incomeTotal,
    expenseTotal,
    netSurplus: incomeTotal - expenseTotal,
  });
>>>>>>> 8325d5e7f79541fdac5b8c2c7fa40c4d62e3b69c

  summaryKpiCache.set(sig, { kpis, fetchedAt: Date.now() });
  return kpis;
}

export async function fetchFilteredTransactionsForExport(filters = {}) {
  const client = requireSupabaseClient();
  let query = applyServerTransactionFilters(
    client.from('transactions').select('*'),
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

  const rows = [];
  const pageSize = 1000;
  for (let from = 0; from < 5000; from += pageSize) {
    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal mengunduh data ekspor transaksi.',
          'Failed to export filtered transactions.',
        ),
      );
    }
    const batch = (data || []).map(mapTransactionFromDb);
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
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

export function getCustomCategories() {
  const list = Array.isArray(dbState.transactionCategories)
    ? dbState.transactionCategories
    : [];
  const baseIncomeIds = new Set(TRANSACTION_CATEGORIES.income.map((c) => c.id.toLowerCase()));
  const baseExpenseIds = new Set(TRANSACTION_CATEGORIES.expense.map((c) => c.id.toLowerCase()));
  return {
    income: list.filter(
      (c) =>
        c.type === 'income' &&
        c.isCustom !== false &&
        !baseIncomeIds.has(String(c.id || '').toLowerCase()),
    ),
    expense: list.filter(
      (c) =>
        c.type === 'expense' &&
        c.isCustom !== false &&
        !baseExpenseIds.has(String(c.id || '').toLowerCase()),
    ),
  };
}

export function getCategoriesForType(type) {
  const base = TRANSACTION_CATEGORIES[type] || [];
  const custom = getCustomCategories()[type] || [];
  return [...base, ...custom];
}

export function addCustomCategory(type, labelId, labelEn = labelId) {
  const cleanIdLabel = String(labelId ?? '').trim();
  const cleanEnLabel = String(labelEn ?? cleanIdLabel).trim();
  if (!cleanIdLabel) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  const slug = cleanIdLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const newId = `custom_${slug || Date.now()}`;
  const existing = getCategoriesForType(type);
  if (
    existing.some(
      (cat) =>
        cat.id === newId ||
        cat.labelId.toLowerCase() === cleanIdLabel.toLowerCase(),
    )
  ) {
    throw new Error('Kategori dengan nama tersebut sudah tersedia.');
  }

  const newCategory = {
    id: newId,
    type,
    labelId: cleanIdLabel,
    labelEn: cleanEnLabel || cleanIdLabel,
    badgeId: cleanIdLabel.split(' ').slice(0, 2).join(' '),
    badgeEn: cleanEnLabel.split(' ').slice(0, 2).join(' '),
    icon: getCategoryIconName(cleanIdLabel, type),
    isCustom: true,
  };

  dbState.transactionCategories = [...(dbState.transactionCategories || []), newCategory];
  emitDataSync('transactionCategories');

  if (supabase) {
    void supabase.from('transaction_categories').upsert({
      id: newCategory.id,
      type,
      label_id: newCategory.labelId,
      label_en: newCategory.labelEn,
      badge_id: newCategory.badgeId,
      badge_en: newCategory.badgeEn,
      icon: newCategory.icon,
      is_custom: true,
    });
  }

  return newCategory;
}

export function getRecentTransactions() {
  const list = Array.isArray(dbState.transactions) ? dbState.transactions : [];
  return sortByNewest(list);
}

function resolvePaymentLabel(paymentMethod, paymentAccountId) {
  if (paymentMethod === 'Tunai' || paymentMethod === 'cash') {
    return 'Tunai (Laci Kasir)';
  }
  if (paymentMethod === 'ShopeePay/Transfer Shopee') {
    return 'ShopeePay / Transfer Shopee';
  }
  const account = NON_CASH_ACCOUNTS.find((acc) => acc.id === paymentAccountId);
  return account ? account.shortLabel : 'Transfer Bank';
}

function normalizePaymentMethodCanonical(rawMethod) {
  const val = String(rawMethod || '').trim().toLowerCase();
  if (val === 'cash' || val === 'tunai' || val === 'tunai (laci kasir)') {
    return 'Tunai';
  }
  if (val === 'shopeepay/transfer shopee' || val === 'shopee') {
    return 'ShopeePay/Transfer Shopee';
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
        'Gagal memuat daftar transaksi dari database Supabase.',
        'Failed to load transactions from Supabase database.',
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

  const allCategories = getCategoriesForType(payload.type);
  const selectedCat = allCategories.find((cat) => cat.id === payload.category);
  const isoTransactionDate = toWibIsoString(payload.transactionDate);
  const nowIso = toWibIsoString();
  const canonicalMethod = normalizePaymentMethodCanonical(payload.paymentMethod);
  const isTransfer = canonicalMethod === 'Transfer';
  const isCash = canonicalMethod === 'Tunai';
  const nonCashMeta = isTransfer
    ? NON_CASH_ACCOUNTS.find((acc) => acc.id === payload.paymentAccountId)
    : null;
  const paymentStatusLabel = !isCash
    ? payload.paymentStatus === 'pending' || payload.paymentStatus === 'Pending'
      ? 'Pending'
      : 'Lunas'
    : 'Lunas';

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
  const liveCashierId =
    dbState.profile?.id || OUTLET_CASHIER_SESSION.cashierId;

  const isIncome = payload.type !== 'expense';
  const discountAmount = Math.max(
    0,
    Math.round(Number(payload.discountAmount) || 0),
  );
  const totalNumericAmount = Math.max(0, Math.round(Number(payload.amount) || 0));
  const qty = isIncome && Number(payload.qty) > 0 ? Math.round(Number(payload.qty)) : null;
  const unitPrice =
    isIncome && Number(payload.unitPrice) > 0 ? Math.round(Number(payload.unitPrice)) : null;
  const subtotalNumeric =
    qty && unitPrice ? qty * unitPrice : totalNumericAmount + discountAmount;
  const cleanRef = String(payload.paymentReference || payload.referenceCode || trimmedReceipt || '').trim() || null;

  const draft = {
    id: 'AUTO',
    userId: dbState.activeUserId || null,
    createdBy: dbState.activeUserId || null,
    cashierId: liveCashierId,
    cashierName: liveCashierName,
    type: payload.type,
    category: payload.category,
    categoryBadgeId: selectedCat?.badgeId || payload.category,
    categoryBadgeEn: selectedCat?.badgeEn || payload.category,
    menuItemId: isIncome ? payload.menuItemId || payload.menuItems?.[0]?.productId || null : null,
    productName: isIncome ? payload.productName || payload.menuItems?.[0]?.productName || null : null,
    qty,
    unitPrice,
    discountAmount,
    discountLabel:
      discountAmount > 0 && payload.discountLabel
        ? String(payload.discountLabel).trim()
        : '',
    amount: totalNumericAmount,
    subtotalAmount: subtotalNumeric,
    totalAmount: totalNumericAmount,
    channel: isIncome ? payload.channel || 'Toko Fisik' : null,
    paymentMethod: canonicalMethod,
    bankAccount: isTransfer ? nonCashMeta?.bankCode || null : null,
    paymentAccountId: isTransfer ? payload.paymentAccountId || null : null,
    paymentChannelId: isTransfer ? nonCashMeta?.paymentChannelId || null : null,
    paymentReference: !isCash ? cleanRef : null,
    referenceCode: !isCash ? cleanRef : null,
    paymentStatus: paymentStatusLabel,
    settlementStatus: !isCash ? (paymentStatusLabel === 'Pending' ? 'pending' : 'settled') : null,
    paymentDestinationLabel: nonCashMeta?.destinationLabel || null,
    paymentLabel: resolvePaymentLabel(
      canonicalMethod,
      payload.paymentAccountId,
    ),
    transactionDate: isoTransactionDate,
    description: String(payload.description ?? '').trim(),
    receiptNumber: trimmedReceipt || null,
    transactionCode: null,
    invoiceNumber: null,
    customerName: String(payload.customerName ?? '').trim(),
    notes: String(payload.notes ?? '').trim(),
    menuItems: Array.isArray(payload.menuItems) ? payload.menuItems : [],
    status: paymentStatusLabel === 'Pending' ? 'pending' : 'completed',
    auditTrail: [
      {
        action: 'created',
        actor: liveCashierName,
        at: nowIso,
        noteId: 'Transaksi baru dicatat dari menu Catat Transaksi.',
        noteEn: 'New transaction recorded from Record Transaction.',
      },
    ],
    isDemoSeed: false,
    isHistoricalImport: false,
  };

  const { data, error } = await client
    .from('transactions')
    .insert(mapTransactionToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan transaksi baru ke database.',
        'Failed to save new transaction to database.',
      ),
    );
  }

  let created = mapTransactionFromDb(data);

  // Otomatis kurangi stok produk pada menu_items jika stok dilacak, serta catat mutasi stok
  let productStockMutation = null;
  const productMutations = [];
  const soldLines =
    created.type === 'income' && created.status !== 'cancelled'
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
      const soldQty = Math.max(0, Math.round(Number(line.quantity) || 0));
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
      const docCode = created.invoiceNumber || created.transactionCode || created.receiptNumber || created.id;
      const saleReason = `Penjualan #${docCode}`;

      // Gunakan RPC SECURITY DEFINER atomik agar aman untuk Owner maupun Kasir
      const rpcRes = await client.rpc('adjust_menu_stock', {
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

      if (!rpcRes.error && rpcRes.data?.menu_item) {
        const updatedProd = mapProductFromDb(rpcRes.data.menu_item);
        const beforeStock = Math.max(0, Number(rpcRes.data.stock_before ?? 0));
        const afterStock = Math.max(0, Number(rpcRes.data.stock_after ?? updatedProd.stock ?? 0));
        safeDeduct = Math.abs(Number(rpcRes.data.change_qty ?? (beforeStock - afterStock)));
        if (rpcRes.data.movement) {
          const mappedMov = mapStockMovementFromDb(rpcRes.data.movement);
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
      } else {
        // Fallback jika RPC belum dijalankan di SQL Editor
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
            productStockMutation = {
              productId: latestProd.id,
              productName: latestProd.name,
              beforeStock,
              afterStock,
              deducted: safeDeduct,
            };
          } catch {
            // Keep product sale committed even if movement log insert fails.
          }
        }

        try {
          const { data: prodRow } = await client
            .from('menu_items')
            .update(updatePatch)
            .eq('id', latestProd.id)
            .select('*')
            .maybeSingle();
          if (prodRow) {
            const updatedProd = mapProductFromDb(prodRow);
            dbState.products = (dbState.products || []).map((p) =>
              p.id === updatedProd.id ? updatedProd : p,
            );
            emitDataSync('products');
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent(PRODUCTS_UPDATED_EVENT, { detail: dbState.products }),
              );
            }
          }
        } catch {
          // Ignore non-fatal menu counter update errors.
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

  let inventoryDeduction = { skipped: true };
  if (
    soldLines.length > 0 &&
    created.status !== 'cancelled' &&
    liveSettings?.pos?.autoDeductRecipeStock !== false
  ) {
    try {
      const txForRecipe =
        Array.isArray(created.menuItems) && created.menuItems.length > 0
          ? created
          : { ...created, menuItems: soldLines };
      inventoryDeduction = await consumeInventoryForTransaction(
        txForRecipe,
        created.cashierName,
      );
    } catch {
      // Preserve saved ledger entry even if optional inventory deduction fails.
    }
  }

  const combinedInventoryConsumed =
    !inventoryDeduction?.skipped && inventoryDeduction?.inventoryConsumed
      ? {
          ...inventoryDeduction.inventoryConsumed,
          productMutations,
        }
      : productMutations.length > 0
        ? {
            consumed: true,
            reversed: false,
            items: [],
            productMutations,
            consumedAt: nowIso,
          }
        : null;

  if (combinedInventoryConsumed) {
    try {
      const { data: updatedRow } = await client
        .from('transactions')
        .update({ inventory_consumed: combinedInventoryConsumed })
        .eq('id', created.id)
        .select('*')
        .single();
      if (updatedRow) {
        created = mapTransactionFromDb(updatedRow);
      }
    } catch {
      // Keep saved transaction even if metadata backfill fails.
    }
  }

  const nextList = sortByNewest([created, ...currentList]);
  dbState.transactions = nextList;
  emitDataSync('transactions');
  emitDataSync('cashRegister');

  // Notifikasi "Transaksi Tercatat" / "Menunggu Verifikasi" dipicu otomatis oleh trigger PostgreSQL store_notifications.

  return {
    transaction: created,
    transactions: nextList,
    inventoryDeduction,
    productStockMutation,
    endpoint: TRANSACTION_API_ENDPOINTS.CREATE_TRANSACTION,
  };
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
    customerName: String(payload.customerName ?? '').trim(),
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

  try {
    await reverseInventoryForVoidedTransaction(trxId, actor);
  } catch {
    // Keep void status committed even if no linked recipe deductions existed.
  }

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
        }
      } catch {
        // Keep void status committed even if product counter reversal fails.
      }
    }
  }

  addSharedNotification({
    id: `notif-void-${trxId}-${Date.now()}`,
    titleId: `Transaksi Dibatalkan (Void): ${trxId}`,
    titleEn: `Transaction Voided: ${trxId}`,
    descId: `${target.description} (${formatRupiah(target.amount, true)}) dibatalkan. Alasan: ${cleanReason}`,
    descEn: `${target.description} (${formatRupiah(target.amount, true)}) voided. Reason: ${cleanReason}`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'warning',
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
        'Nama Pelanggan/Rekanan',
        'Metode Pembayaran',
        'Nominal',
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
        'Customer / Vendor Name',
        'Payment Method',
        'Amount',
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
  let incomeTotal = 0;
  let expenseTotal = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const trx of list) {
    if (trx.isDemoSeed || trx.status === 'cancelled') continue;
    const amount = Math.max(0, Math.round(Number(trx.amount) || 0));
    if (trx.type === 'expense') {
      expenseTotal += amount;
      expenseCount += 1;
    } else {
      incomeTotal += amount;
      incomeCount += 1;
    }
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
