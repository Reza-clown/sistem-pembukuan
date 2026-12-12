import { FINANCIAL_API_ENDPOINTS } from '../constants/financialData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import { mapProductFromDb, mapTransactionFromDb } from '../lib/supabaseMappers';
import { getFinancialPeriodBounds } from '../utils/profitLossCalculator';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import { formatWibTime, getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validateAdjustingJournalForm } from '../utils/financialValidation';
import { getActiveActorName } from '../utils/userIdentity';

export function computeInventoryValuationSummary(products = []) {
  let totalStock = 0;
  let totalCostValue = 0;
  let totalSellingValue = 0;
  let activeProductsCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const prod of products || []) {
    if (!prod || prod.isActive === false || prod.salesType === 'inactive') {
      continue;
    }
    activeProductsCount += 1;
    const stock = Math.max(0, Math.round(Number(prod.stock ?? prod.stockQty ?? 0) || 0));
    const hpp = Math.max(0, Math.round(Number(prod.hpp ?? prod.costPrice ?? 0) || 0));
    const sellingPrice = Math.max(
      0,
      Math.round(Number(prod.sellingPrice ?? prod.selling_price ?? 0) || 0),
    );
    const minStock = Math.max(0, Math.round(Number(prod.minStock ?? prod.min_stock ?? 10) || 0));
    const trackStock = prod.trackStock !== false && prod.track_stock !== false;

    totalStock += stock;
    totalCostValue += stock * hpp;
    totalSellingValue += stock * sellingPrice;

    if (trackStock) {
      if (stock <= 0) {
        outOfStockCount += 1;
      } else if (stock <= minStock) {
        lowStockCount += 1;
      }
    }
  }

  return {
    totalStock,
    totalCostValue,
    totalSellingValue,
    activeProductsCount,
    lowStockCount,
    outOfStockCount,
  };
}

export function getAdjustingJournals() {
  return Array.isArray(dbState.financialAdjustments)
    ? dbState.financialAdjustments
    : [];
}

export function getAccountOverrides() {
  return dbState.financialAccountOverrides &&
    typeof dbState.financialAccountOverrides === 'object'
    ? dbState.financialAccountOverrides
    : {};
}

export function getFinancialAuditLogs(accountId = null) {
  const logs = getAuditLogsByModule('financial', 120).map((entry) => ({
    id: entry.id,
    accountId: entry.entityId || 'GLOBAL',
    action: entry.action || 'updated',
    actor: entry.actor || 'Owner',
    noteId: entry.summaryId,
    noteEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));

  if (!accountId) return logs;
  return logs.filter((entry) => entry.accountId === accountId);
}

export function getBaseFinancialAccounts() {
  return [];
}

const FINANCIAL_CACHE_TTL_MS = 60_000;
const financialSummaryCache = new Map();

export function invalidateFinancialOverviewCache() {
  financialSummaryCache.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pumpkinut:data-synced', (event) => {
    const scope = event?.detail?.scope;
    if (
      scope === 'transactions' ||
      scope === 'financial' ||
      scope === 'cashRegister' ||
      scope === 'reset' ||
      scope === 'all'
    ) {
      invalidateFinancialOverviewCache();
    }
  });
}

function buildCacheKey(params = {}) {
  return `${params.period || 'all'}::${params.customStartDate || ''}::${params.customEndDate || ''}`;
}

function makeSlugId(type, categoryName) {
  const clean = String(categoryName || 'lainnya')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `CAT-${type === 'expense' ? 'EXP' : 'INC'}-${clean || 'other'}`;
}

function makeInitials(name) {
  const words = String(name || 'PK')
    .replace(/^penjualan\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0] || 'PK').slice(0, 2).toUpperCase();
}

function formatPctLabel(val, isId = true) {
  const num = Number(val) || 0;
  const formatted = num.toFixed(1);
  return isId ? `${formatted.replace('.', ',')}%` : `${formatted}%`;
}

function formatIntCount(val, isId = true) {
  return new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(
    Math.max(0, Math.round(Number(val) || 0)),
  );
}

function buildDynamicAccountsFromCategories(rawCategories = [], adjustments = []) {
  const adjustmentDeltaByAccId = {};
  for (const adj of adjustments || []) {
    if (!adj?.accountId) continue;
    const delta =
      adj.direction === 'decrease'
        ? -Math.abs(Number(adj.amount) || 0)
        : Math.abs(Number(adj.amount) || 0);
    adjustmentDeltaByAccId[adj.accountId] =
      (adjustmentDeltaByAccId[adj.accountId] || 0) + delta;
  }

  // Satukan seluruh kategori pemasukan ke satu akun 'Penjualan Produk'
  const mergedRows = [];
  let unifiedIncome = null;
  for (const row of rawCategories || []) {
    const isIncome = row?.type !== 'expense';
    if (isIncome) {
      const amt = Math.round(Number(row.total_amount ?? row.totalAmount ?? 0));
      const cnt = Math.round(Number(row.trx_count ?? row.trxCount ?? 0));
      const qty = Math.round(Number(row.total_qty ?? row.totalQty ?? 0));
      const cashAmt = Math.round(Number(row.cash_amount ?? row.cashAmount ?? 0));
      const nonCashAmt = Math.round(Number(row.non_cash_amount ?? row.nonCashAmount ?? 0));
      const chs = Array.isArray(row.channels) ? row.channels.filter(Boolean) : [];
      if (!unifiedIncome) {
        unifiedIncome = {
          type: 'income',
          category: 'Penjualan Produk',
          total_amount: 0,
          trx_count: 0,
          total_qty: 0,
          cash_amount: 0,
          non_cash_amount: 0,
          channelSet: new Set(),
          share_pct: 100,
          revenue_ratio_pct: 100,
        };
      }
      unifiedIncome.total_amount += amt;
      unifiedIncome.trx_count += cnt;
      unifiedIncome.total_qty += qty;
      unifiedIncome.cash_amount += cashAmt;
      unifiedIncome.non_cash_amount += nonCashAmt;
      chs.forEach((c) => unifiedIncome.channelSet.add(c));
    } else {
      mergedRows.push(row);
    }
  }

  if (unifiedIncome) {
    mergedRows.unshift({
      ...unifiedIncome,
      channels: Array.from(unifiedIncome.channelSet),
    });
  }

  return mergedRows.map((row, idx) => {
    const isIncome = row.type !== 'expense';
    const sellerId = !isIncome ? row.seller_id || row.sellerId || null : null;
    const categoryName = isIncome
      ? 'Penjualan Produk'
      : String(row.category || 'Pengeluaran Seller').trim();
    const id = makeSlugId(
      row.type,
      sellerId ? `${categoryName}_${sellerId}` : categoryName,
    );
    const adjDelta = adjustmentDeltaByAccId[id] || 0;
    const amount = Math.max(0, Math.round(Number(row.total_amount ?? row.totalAmount ?? 0)) + adjDelta);
    const trxCount = Math.max(0, Math.round(Number(row.trx_count ?? row.trxCount ?? 0)));
    const totalQty = Math.max(0, Math.round(Number(row.total_qty ?? row.totalQty ?? 0)));
    const sharePct = Number(row.share_pct ?? row.sharePct ?? 0);
    const revRatioPct = Number(row.revenue_ratio_pct ?? row.revenueRatioPct ?? sharePct);
    const channelsList = Array.isArray(row.channels) ? row.channels.filter(Boolean) : [];
    const channelSummaryId = isIncome
      ? channelsList.length > 0
        ? channelsList.join(', ')
        : 'Kasir & Pesanan Toko'
      : 'Pengeluaran Seller';
    const channelSummaryEn = isIncome
      ? channelsList.length > 0
        ? channelsList.join(', ')
        : 'Store POS & Orders'
      : 'Seller Expenses';

    return {
      id,
      sellerId,
      code: isIncome ? `4${String(idx + 1).padStart(3, '0')}` : `5${String(idx + 1).padStart(3, '0')}`,
      displayCode: isIncome ? `INC-${String(idx + 1).padStart(2, '0')}` : `EXP-${String(idx + 1).padStart(2, '0')}`,
      initials: makeInitials(categoryName),
      avatarTone: isIncome ? 'emerald' : 'rose',
      categoryName,
      nameId: categoryName,
      nameEn: isIncome ? 'Product Sales' : categoryName,
      tagId: isIncome ? 'Pemasukan' : 'Pengeluaran Seller',
      tagEn: isIncome ? 'Income' : 'Seller Expenses',
      sourceChannelId: channelSummaryId,
      sourceChannelEn: channelSummaryEn,
      categoryGroup: isIncome ? 'income' : 'expense',
      accountType: isIncome ? 'income' : 'expense',
      subType: isIncome ? 'sales' : 'opex',
      categoryLabelId: isIncome ? 'Pemasukan' : 'Pengeluaran Seller',
      categoryLabelEn: isIncome ? 'Income' : 'Seller Expenses',
      subCategoryLabelId: channelSummaryId,
      subCategoryLabelEn: channelSummaryEn,
      frequencyCount: trxCount,
      totalQty,
      frequencyLabelId: `${formatIntCount(trxCount, true)} transaksi`,
      frequencyLabelEn: `${formatIntCount(trxCount, false)} transactions`,
      ratioPct: sharePct,
      revenueRatioPct: revRatioPct,
      ratioSuffixId: `${formatPctLabel(sharePct, true)} ${isIncome ? 'pendapatan' : 'pengeluaran'}`,
      ratioSuffixEn: `${formatPctLabel(sharePct, false)} of ${isIncome ? 'revenue' : 'expenses'}`,
      amount,
      signedAmount: isIncome ? amount : -amount,
      debitAmount: isIncome ? 0 : amount,
      creditAmount: isIncome ? amount : 0,
      cashAmount: Math.round(Number(row.cash_amount ?? row.cashAmount ?? 0)),
      nonCashAmount: Math.round(Number(row.non_cash_amount ?? row.nonCashAmount ?? 0)),
      status: 'balanced',
      sourceType: 'transaction',
      mappedCategories: [categoryName],
      notesId: isIncome
        ? `Akumulasi ${formatIntCount(trxCount, true)} transaksi penjualan selesai.`
        : `Akumulasi ${formatIntCount(trxCount, true)} transaksi pengeluaran seller ${categoryName}.`,
      notesEn: isIncome
        ? `Accumulated ${formatIntCount(trxCount, false)} completed sales transactions.`
        : `Accumulated ${formatIntCount(trxCount, false)} seller expense entries for ${categoryName}.`,
      hasLiveDelta: adjDelta !== 0,
    };
  });
}

function normalizeFinancialRpcPayload(
  raw,
  period,
  adjustments = [],
  liveProducts = [],
) {
  const kpi = raw?.kpi || {};
  const invRaw = raw?.inventory_valuation || null;
  const accounts = buildDynamicAccountsFromCategories(raw?.categories || [], adjustments);

  const netRevenue = Math.round(Number(kpi.total_income ?? 0));
  const totalExpense = Math.round(Number(kpi.total_expense ?? 0));
  const totalOpex = Math.max(0, Math.round(Number(kpi.total_opex ?? totalExpense)));
  const profit = netRevenue - totalOpex;
  const voidedAmount = Math.round(Number(kpi.voided_amount ?? 0));
  const totalDiscount = Math.round(Number(kpi.total_discount ?? 0));

  const fallbackInventory = computeInventoryValuationSummary(
    liveProducts.length > 0 ? liveProducts : dbState.products || [],
  );
  const inventoryValuation = invRaw
    ? {
        totalStock: Math.max(
          0,
          Math.round(Number(invRaw.total_stock ?? fallbackInventory.totalStock)),
        ),
        totalCostValue: Math.max(
          0,
          Math.round(Number(invRaw.total_cost_value ?? fallbackInventory.totalCostValue)),
        ),
        totalSellingValue: Math.max(
          0,
          Math.round(Number(invRaw.total_selling_value ?? fallbackInventory.totalSellingValue)),
        ),
        activeProductsCount: Math.max(
          0,
          Math.round(
            Number(invRaw.active_products_count ?? fallbackInventory.activeProductsCount),
          ),
        ),
        lowStockCount: Math.max(
          0,
          Math.round(Number(invRaw.low_stock_count ?? fallbackInventory.lowStockCount)),
        ),
        outOfStockCount: Math.max(
          0,
          Math.round(Number(invRaw.out_of_stock_count ?? fallbackInventory.outOfStockCount)),
        ),
      }
    : fallbackInventory;

  const expenseRatioPct =
    netRevenue > 0 ? Math.round((totalOpex / netRevenue) * 1000) / 10 : 0;
  const profitMarginPct =
    netRevenue > 0 ? Math.round((profit / netRevenue) * 1000) / 10 : 0;

  const summary = {
    grossRevenue: netRevenue + totalDiscount + voidedAmount,
    discountsAndReturns: totalDiscount + voidedAmount,
    netRevenue,
    completedOrdersCount: Math.round(Number(kpi.income_count ?? 0)),
    expenseOrdersCount: Math.round(Number(kpi.expense_count ?? 0)),
    totalActiveCount: Math.round(Number(kpi.total_active_count ?? 0)),
    voidedTransactionsCount: Math.round(Number(kpi.voided_count ?? 0)),
    totalOpex,
    costToRevenueRatioPct: expenseRatioPct,
    operatingProfitBeforeTax: profit,
    operatingMarginPct: profitMarginPct,
    netProfitAfterTax: profit,
    netProfitMarginPct: profitMarginPct,
    revenueDeltaPct:
      kpi.revenue_delta_pct !== null && kpi.revenue_delta_pct !== undefined
        ? Number(kpi.revenue_delta_pct)
        : null,
    unusedStockValue: inventoryValuation.totalCostValue,
  };

  return {
    period,
    accounts,
    summary,
    inventoryValuation,
  };
}

async function computeFinancialReportFallback(client, params = {}, liveProductsInput = []) {
  const period = params.period || 'all';
  const bounds = getFinancialPeriodBounds(
    period,
    params.customStartDate || '',
    params.customEndDate || '',
    new Date(),
  );

  let query = client
    .from('transactions')
    .select(
      'id,type,category,seller_id,seller_name,amount,total_amount,discount_amount,qty,menu_item_id,product_name,menu_items,status,payment_method,bank_account,payment_account_id,channel,transaction_date',
    )
    .eq('is_demo_seed', false);

  const sellerById = new Map();
  const { data: sellerRows } = await client.from('sellers').select('id, name');
  for (const s of sellerRows || []) {
    if (s?.id && s?.name) {
      sellerById.set(s.id, String(s.name).trim());
    }
  }

  if (period !== 'all' && Number.isFinite(bounds.startMs) && Number.isFinite(bounds.endMs)) {
    query = query
      .gte('transaction_date', new Date(bounds.startMs).toISOString())
      .lte('transaction_date', new Date(bounds.endMs).toISOString());
  }

  // Loop in 1000-row blocks so ALL rows are aggregated without PostgREST 1000-row truncation
  const allRows = [];
  const blockSize = 1000;
  for (let from = 0; from < 25000; from += blockSize) {
    const { data, error } = await query
      .order('transaction_date', { ascending: false })
      .range(from, from + blockSize - 1);
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal menghitung laporan keuangan dari database.',
          'Failed to aggregate financial report from database.',
        ),
      );
    }
    const batch = data || [];
    allRows.push(...batch);
    if (batch.length < blockSize) break;
  }

  let liveProducts = liveProductsInput;
  if (!Array.isArray(liveProducts) || liveProducts.length === 0) {
    const { data: prodRows } = await client
      .from('menu_items')
      .select('*')
      .order('catalog_order', { ascending: true });
    if (Array.isArray(prodRows)) {
      liveProducts = prodRows.map(mapProductFromDb);
      dbState.products = liveProducts;
    }
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let voidedCount = 0;
  let voidedAmount = 0;
  let totalDiscount = 0;

  const catMap = new Map();

  for (const row of allRows) {
    const amt = Math.max(0, Math.round(Number(row.total_amount || row.amount || 0)));
    if (row.status === 'cancelled') {
      voidedCount += 1;
      voidedAmount += amt;
      continue;
    }
    // Hanya hitung transaksi berstatus 'completed' (abaikan 'draft' dll)
    if (row.status !== 'completed') {
      continue;
    }

    const type = row.type === 'expense' ? 'expense' : 'income';
    const sellerId = type === 'expense' ? row.seller_id || null : null;
    const catName =
      type === 'income'
        ? 'Penjualan Produk'
        : (sellerId && sellerById.get(sellerId)) ||
          String(row.seller_name || '').trim() ||
          'Pengeluaran Seller';
    const pm = String(row.payment_method || '').trim().toLowerCase();
    const isCash = pm === 'tunai' || pm === 'cash' || pm === 'tunai (laci kasir)';

    if (type === 'income') {
      totalIncome += amt;
      incomeCount += 1;
      totalDiscount += Math.max(0, Math.round(Number(row.discount_amount || 0)));
    } else {
      totalExpense += amt;
      expenseCount += 1;
    }

    const mapKey = `${type}::${sellerId || catName}`;
    let bucket = catMap.get(mapKey);
    if (!bucket) {
      bucket = {
        type,
        seller_id: sellerId,
        category: catName,
        total_amount: 0,
        trx_count: 0,
        total_qty: 0,
        cash_amount: 0,
        non_cash_amount: 0,
        channelSet: new Set(),
      };
      catMap.set(mapKey, bucket);
    }
    bucket.total_amount += amt;
    bucket.trx_count += 1;
    bucket.total_qty += Math.max(1, Math.round(Number(row.qty) || 1));
    if (isCash) bucket.cash_amount += amt;
    else bucket.non_cash_amount += amt;
    if (row.channel) bucket.channelSet.add(String(row.channel).trim());
  }

  const totalOpex = Math.max(0, totalExpense);
  const netProfit = totalIncome - totalExpense;
  const invValuation = computeInventoryValuationSummary(liveProducts);
  const categories = Array.from(catMap.values())
    .map((b) => ({
      type: b.type,
      seller_id: b.seller_id || null,
      category: b.category,
      total_amount: b.total_amount,
      trx_count: b.trx_count,
      total_qty: b.total_qty,
      cash_amount: b.cash_amount,
      non_cash_amount: b.non_cash_amount,
      channels: Array.from(b.channelSet),
      share_pct:
        b.type === 'income'
          ? totalIncome > 0
            ? Math.round((b.total_amount / totalIncome) * 1000) / 10
            : 0
          : totalExpense > 0
            ? Math.round((b.total_amount / totalExpense) * 1000) / 10
            : 0,
      revenue_ratio_pct:
        totalIncome > 0
          ? Math.round((b.total_amount / totalIncome) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.total_amount - a.total_amount || b.trx_count - a.trx_count);

  return {
    period,
    kpi: {
      total_income: totalIncome,
      total_expense: totalExpense,
      total_opex: totalOpex,
      net_profit: netProfit,
      net_margin_pct:
        totalIncome > 0 ? Math.round((netProfit / totalIncome) * 1000) / 10 : 0,
      cost_ratio_pct:
        totalIncome > 0 ? Math.round((totalExpense / totalIncome) * 1000) / 10 : 0,
      income_count: incomeCount,
      expense_count: expenseCount,
      total_active_count: incomeCount + expenseCount,
      voided_count: voidedCount,
      voided_amount: voidedAmount,
      total_discount: totalDiscount,
      previous_income: 0,
      revenue_delta_pct: null,
    },
    inventory_valuation: {
      total_stock: invValuation.totalStock,
      total_cost_value: invValuation.totalCostValue,
      total_selling_value: invValuation.totalSellingValue,
      active_products_count: invValuation.activeProductsCount,
      low_stock_count: invValuation.lowStockCount,
      out_of_stock_count: invValuation.outOfStockCount,
    },
    categories,
  };
}

export function getCachedFinancialOverview(params = {}) {
  const key = buildCacheKey(params);
  const entry = financialSummaryCache.get(key);
  if (!entry) return null;
  return {
    ...entry,
    isFresh: Date.now() - entry.fetchedAt < FINANCIAL_CACHE_TTL_MS,
  };
}

export async function fetchFinancialOverview(params = {}, { force = false } = {}) {
  const period = params.period || 'all';
  const customStartDate = params.customStartDate || '';
  const customEndDate = params.customEndDate || '';
  const cacheKey = buildCacheKey({ period, customStartDate, customEndDate });

  if (!force) {
    const cached = financialSummaryCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < FINANCIAL_CACHE_TTL_MS) {
      return cached.result;
    }
  }

  const client = requireSupabaseClient();

  const [rpcRes, adjRes, menuRes] = await Promise.all([
    client.rpc('get_financial_report_summary', {
      p_period: period,
      p_start_date: period === 'custom' ? customStartDate || null : null,
      p_end_date: period === 'custom' ? customEndDate || null : null,
    }),
    client
      .from('financial_adjustments')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150)
      .then((r) => (r.error ? { data: [] } : r)),
    client
      .from('menu_items')
      .select('*')
      .order('catalog_order', { ascending: true })
      .then((r) => (r.error ? { data: null } : r)),
  ]);

  let liveProducts = Array.isArray(dbState.products) ? dbState.products : [];
  if (Array.isArray(menuRes?.data)) {
    liveProducts = menuRes.data.map(mapProductFromDb);
    dbState.products = liveProducts;
  }

  let adjustments = [];
  if (Array.isArray(adjRes?.data)) {
    adjustments = adjRes.data.map((row) => ({
      id: row.id,
      accountId: row.account_id,
      accountCode: row.account_code || '',
      accountNameId: row.account_name_id || '',
      accountNameEn: row.account_name_en || '',
      direction: row.direction,
      amount: Number(row.amount || 0),
      referenceNo: row.reference_no || '',
      reason: row.reason,
      createdBy: row.created_by || 'Owner',
      createdAt: row.created_at,
    }));
    dbState.financialAdjustments = adjustments;
  }

  let rawSummary = null;
  if (!rpcRes.error && rpcRes.data && rpcRes.data.inventory_valuation) {
    rawSummary = rpcRes.data;
  } else {
    rawSummary = await computeFinancialReportFallback(
      client,
      {
        period,
        customStartDate,
        customEndDate,
      },
      liveProducts,
    );
  }

  const normalized = normalizeFinancialRpcPayload(
    rawSummary,
    period,
    adjustments,
    liveProducts,
  );
  const result = {
    sourceMode:
      !rpcRes.error && rpcRes.data && rpcRes.data.inventory_valuation
        ? 'supabase_rpc'
        : 'supabase_full_scan',
    endpoint: FINANCIAL_API_ENDPOINTS.SUMMARY,
    params: { period, customStartDate, customEndDate },
    ...normalized,
    adjustments,
    lastSyncedAt: getCurrentIsoNowWib(),
  };

  financialSummaryCache.set(cacheKey, { result, fetchedAt: Date.now() });
  return result;
}

export async function fetchTransactionsForCategoryAccount(
  account,
  { period = 'all', customStartDate = '', customEndDate = '', limit = 50 } = {},
) {
  if (!account) return [];
  const client = requireSupabaseClient();
  const bounds = getFinancialPeriodBounds(period, customStartDate, customEndDate, new Date());

  let query = client
    .from('transactions')
    .select('*')
    .eq('is_demo_seed', false)
    .eq('status', 'completed')
    .eq('type', account.accountType === 'expense' ? 'expense' : 'income')
    .order('transaction_date', { ascending: false })
    .limit(limit);

  if (account.accountType === 'expense') {
    if (account.sellerId) {
      query = query.eq('seller_id', account.sellerId);
    } else if (
      account.categoryName &&
      account.categoryName !== 'Pengeluaran Seller'
    ) {
      query = query.eq('seller_name', account.categoryName);
    }
  }

  if (period !== 'all' && Number.isFinite(bounds.startMs) && Number.isFinite(bounds.endMs)) {
    query = query
      .gte('transaction_date', new Date(bounds.startMs).toISOString())
      .lte('transaction_date', new Date(bounds.endMs).toISOString());
  }

  const { data, error } = await query;
  if (error) return [];
  return (data || []).map(mapTransactionFromDb);
}

export async function fetchCompletedTransactionsForReport({
  period = 'all',
  customStartDate = '',
  customEndDate = '',
  categoryType = 'all',
  categoryName = '',
  sellerId = null,
  sellerName = '',
  limit = 500,
} = {}) {
  const client = requireSupabaseClient();
  const bounds = getFinancialPeriodBounds(
    period,
    customStartDate,
    customEndDate,
    new Date(),
  );

  let query = client
    .from('transactions')
    .select('*')
    .eq('is_demo_seed', false)
    .eq('status', 'completed')
    .order('transaction_date', { ascending: false })
    .limit(limit);

  if (categoryType === 'income') {
    query = query.eq('type', 'income');
  } else if (categoryType === 'expense') {
    query = query.eq('type', 'expense');
    if (sellerId) {
      query = query.eq('seller_id', sellerId);
    } else {
      const targetSeller = String(sellerName || categoryName || '').trim();
      if (targetSeller && targetSeller !== 'Pengeluaran Seller') {
        query = query.eq('seller_name', targetSeller);
      }
    }
  }

  if (
    period !== 'all' &&
    Number.isFinite(bounds.startMs) &&
    Number.isFinite(bounds.endMs)
  ) {
    query = query
      .gte('transaction_date', new Date(bounds.startMs).toISOString())
      .lte('transaction_date', new Date(bounds.endMs).toISOString());
  }

  const { data, error } = await query;
  if (error) return [];
  return (data || []).map(mapTransactionFromDb);
}

export async function createAdjustingJournalEntry(
  payload,
  actorName = getActiveActorName(),
  availableAccounts = [],
) {
  const client = requireSupabaseClient();
  const validation = validateAdjustingJournalForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data koreksi catatan keuangan belum valid.');
  }

  const targetAcc = availableAccounts.find((a) => a.id === payload.accountId);
  if (!targetAcc) {
    throw new Error('Pos akun keuangan tidak ditemukan.');
  }

  const cleanAmount = Math.round(Number(payload.amount));
  const nowIso = getCurrentIsoNowWib();
  const manualRef = String(payload.referenceNo ?? '').trim();
  const cleanReason = String(payload.reason).trim();

  const { data, error } = await client
    .from('financial_adjustments')
    .insert({
      id: 'AUTO',
      account_id: targetAcc.id,
      account_code: targetAcc.code,
      account_name_id: targetAcc.nameId,
      account_name_en: targetAcc.nameEn,
      direction: payload.direction,
      amount: cleanAmount,
      reference_no: manualRef || 'AUTO',
      reason: cleanReason,
      created_by: actorName,
      created_at: nowIso,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan koreksi catatan keuangan ke database.',
        'Failed to save financial adjustment to database.',
      ),
    );
  }

  const journal = {
    id: data.id,
    accountId: data.account_id,
    accountCode: data.account_code,
    accountNameId: data.account_name_id,
    accountNameEn: data.account_name_en,
    direction: data.direction,
    amount: Number(data.amount || 0),
    referenceNo: data.reference_no || '',
    reason: data.reason,
    createdBy: data.created_by || actorName,
    createdAt: data.created_at,
  };

  const next = [journal, ...getAdjustingJournals()];
  dbState.financialAdjustments = next;
  invalidateFinancialOverviewCache();
  emitDataSync('financial');

  const dirLabelId = payload.direction === 'increase' ? 'Penambahan' : 'Pengurangan';
  const dirLabelEn = payload.direction === 'increase' ? 'Increase' : 'Decrease';

  await appendAuditLog({
    module: 'financial',
    entityId: targetAcc.id,
    action: 'adjusting_journal',
    actor: actorName,
    target: targetAcc.nameId,
    summaryId: `Koreksi ${journal.id} (${dirLabelId} ${formatRupiah(cleanAmount, true)}): ${journal.reason}`,
    summaryEn: `Correction ${journal.id} (${dirLabelEn} ${formatRupiah(cleanAmount, true)}): ${journal.reason}`,
  }).catch(() => {});

  addSharedNotification({
    id: `notif-jrn-${journal.id}`,
    titleId: `Koreksi Keuangan Dicatat: ${targetAcc.nameId}`,
    titleEn: `Financial Correction Logged: ${targetAcc.nameEn}`,
    descId: `${targetAcc.nameId} (${dirLabelId} ${formatRupiah(cleanAmount, true)}) oleh ${actorName}.`,
    descEn: `${targetAcc.nameEn} (${dirLabelEn} ${formatRupiah(cleanAmount, true)}) by ${actorName}.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    journal,
    journals: next,
    endpoint: FINANCIAL_API_ENDPOINTS.ACCOUNTS,
  };
}

export async function updateAccountCategoryMeta(
  accountId,
  patch,
  actorName = getActiveActorName(),
  availableAccounts = [],
) {
  const client = requireSupabaseClient();
  const targetAcc = availableAccounts.find((a) => a.id === accountId);
  if (!targetAcc) {
    throw new Error('Pos akun tidak ditemukan.');
  }

  const overrides = getAccountOverrides();
  const prev = overrides[accountId] || {};
  const nextOverride = {
    ...prev,
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.subCategoryLabelId ? { subCategoryLabelId: String(patch.subCategoryLabelId).trim() } : {}),
    ...(patch.subCategoryLabelEn ? { subCategoryLabelEn: String(patch.subCategoryLabelEn).trim() } : {}),
    ...(patch.notesId !== undefined ? { notesId: String(patch.notesId).trim() } : {}),
  };

  const { error } = await client
    .from('financial_account_overrides')
    .upsert(
      {
        id: `STORE-001_${accountId}`,
        account_id: accountId,
        status: nextOverride.status || null,
        sub_category_label_id: nextOverride.subCategoryLabelId || null,
        sub_category_label_en: nextOverride.subCategoryLabelEn || null,
        notes_id: nextOverride.notesId ?? null,
      },
      { onConflict: 'id' },
    );

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui metadata pos akun keuangan di database.',
        'Failed to update financial account metadata in database.',
      ),
    );
  }

  const nextOverrides = {
    ...overrides,
    [accountId]: nextOverride,
  };
  dbState.financialAccountOverrides = nextOverrides;
  invalidateFinancialOverviewCache();
  emitDataSync('financial');

  await appendAuditLog({
    module: 'financial',
    entityId: accountId,
    action: 'meta_updated',
    actor: actorName,
    target: targetAcc.nameId,
    summaryId: `Catatan pos ${targetAcc.nameId} diperbarui.`,
    summaryEn: `Notes for ${targetAcc.nameEn} updated.`,
  }).catch(() => {});

  return {
    overrides: nextOverrides,
    endpoint: FINANCIAL_API_ENDPOINTS.ACCOUNT_DETAIL,
  };
}
