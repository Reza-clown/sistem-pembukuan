import {
  DASHBOARD_DATASETS,
  SALES_CHART_SERIES,
  getDefaultChartModeForPeriod,
} from '../constants/dashboardData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import { mapTransactionFromDb } from '../lib/supabaseMappers';
import {
  DATA_SYNC_EVENT,
  dbState,
  fetchRecentTransactionsFromSupabase,
  hydrateWorkspaceData,
} from '../lib/workspaceSync';
import {
  clearDashboardSwrStore,
  readDashboardSwrStore,
  writeDashboardRecentTransactions,
  writeDashboardSwrEntry,
} from '../lib/swrCache';
import { getPeriodBounds, getTransactionTimestampMs } from '../utils/transactionFilters';
import { formatWibTimeOnly, getWibDateKey } from '../utils/transactionValidation';
import {
  buildProductLookup,
  calculateTransactionProductProfit,
  resolveProductHpp,
} from '../utils/inventoryCalculations';
import { getRecentTransactions } from './transactionService';

export const API_ENDPOINTS = {
  SUMMARY: '/api/v1/dashboard/summary',
  SALES: '/api/v1/dashboard/sales',
  TOP_SELLING: '/api/v1/dashboard/top-selling',
  RECENT_TRANSACTIONS: '/api/v1/transactions/recent',
  ANALYTICS_RPC: 'rpc/get_dashboard_analytics',
};

const DASHBOARD_CACHE_TTL_MS = 60_000;
const DASHBOARD_RPC_TIMEOUT_MS = 8_000;
const dashboardAnalyticsCache = new Map();
const inFlightAnalyticsMap = new Map();
let analyticsCacheEpoch = 0;

function hydrateDashboardSwrCacheOnBoot() {
  const swr = readDashboardSwrStore();
  Object.entries(swr.entries || {}).forEach(([key, entry]) => {
    if (entry && entry.data && !dashboardAnalyticsCache.has(key)) {
      dashboardAnalyticsCache.set(key, {
        data: entry.data,
        fetchedAt: Number(entry.fetchedAt) || 0,
      });
    }
  });
  if (
    Array.isArray(swr.recentTransactions) &&
    swr.recentTransactions.length > 0 &&
    (!Array.isArray(dbState.transactions) || dbState.transactions.length === 0)
  ) {
    dbState.transactions = swr.recentTransactions;
  }
}

hydrateDashboardSwrCacheOnBoot();

function withDashboardTimeout(promise, ms = DASHBOARD_RPC_TIMEOUT_MS) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(
        new Error(
          `Timeout memuat analitik dashboard (${Math.round(ms / 1000)} detik).`,
        ),
      );
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== null) clearTimeout(timerId);
  });
}

export function invalidateDashboardAnalyticsCache({ clearStorage = true } = {}) {
  analyticsCacheEpoch += 1;
  dashboardAnalyticsCache.clear();
  inFlightAnalyticsMap.clear();
  if (clearStorage) {
    clearDashboardSwrStore();
  }
}

const CACHE_INVALIDATING_SCOPES = new Set([
  'transactions',
  'inventory',
  'inventoryItems',
  'products',
  'recipes',
  'stockMovements',
  'storeSettings',
  'reset',
]);

if (typeof window !== 'undefined') {
  window.addEventListener(DATA_SYNC_EVENT, (event) => {
    const scope = event?.detail?.scope;
    if (CACHE_INVALIDATING_SCOPES.has(scope)) {
      invalidateDashboardAnalyticsCache();
    }
  });
}

function getAnalyticsCacheKey(
  period,
  chartMode,
  customStartDate = '',
  customEndDate = '',
) {
  const p = period || 'year';
  const m = chartMode || getDefaultChartModeForPeriod(p);
  if (p === 'custom') {
    return `${p}::${m}::${customStartDate || ''}::${customEndDate || ''}`;
  }
  return `${p}::${m}`;
}

export function getCachedDashboardAnalytics(
  period = 'year',
  chartMode = null,
  customStartDate = '',
  customEndDate = '',
) {
  const resolvedPeriod = period || 'year';
  const resolvedMode = chartMode || getDefaultChartModeForPeriod(resolvedPeriod);
  const key = getAnalyticsCacheKey(
    resolvedPeriod,
    resolvedMode,
    customStartDate,
    customEndDate,
  );
  const entry = dashboardAnalyticsCache.get(key);
  if (!entry) return null;

  const ageMs = Date.now() - entry.fetchedAt;
  return {
    data: entry.data,
    fetchedAt: entry.fetchedAt,
    isFresh: ageMs < DASHBOARD_CACHE_TTL_MS,
    isStale: ageMs >= DASHBOARD_CACHE_TTL_MS,
  };
}

function normalizeRpcAnalytics(raw, period, chartMode) {
  const kpiRaw = raw?.kpi || {};
  const prevRaw = kpiRaw.previous || null;
  const rawPoints = Array.isArray(raw?.chart)
    ? raw.chart
    : Array.isArray(raw?.chart?.points)
      ? raw.chart.points
      : [];

  const points = rawPoints.map((pt) => ({
    label: String(pt?.label || pt?.period_key || ''),
    periodKey: String(pt?.period_key || ''),
    sales: Number(pt?.income) || 0,
    expense: Number(pt?.expense) || 0,
    profit: Number(pt?.net_profit) || 0,
  }));

  const fallbackIncome = points.reduce((acc, pt) => acc + pt.sales, 0);
  const fallbackProfit = points.reduce((acc, pt) => acc + pt.profit, 0);

  const rawHighlights = raw?.highlights || null;
  const normalizeHighlightProduct = (item) => {
    if (!item || typeof item !== 'object') return null;
    return {
      id: item.id || null,
      name: String(item.name || '-'),
      price: Number(item.price) || 0,
      hpp: Number(item.hpp) || 0,
      totalQty: Number(item.total_qty) || 0,
      trxCount: Number(item.trx_count) || 0,
      totalRevenue: Number(item.total_revenue) || 0,
    };
  };

  const rawLowStock = rawHighlights?.low_stock || {};
  const rawActivity = rawHighlights?.activity || {};
  const highlights = rawHighlights
    ? {
        topProduct: normalizeHighlightProduct(rawHighlights.top_product),
        lowestProduct: normalizeHighlightProduct(rawHighlights.lowest_product),
        productSales: Array.isArray(rawHighlights.product_sales)
          ? rawHighlights.product_sales.map(normalizeHighlightProduct).filter(Boolean)
          : [],
        lowStock: {
          lowStockCount: Number(rawLowStock.low_stock_count) || 0,
          lowStockItems: Array.isArray(rawLowStock.low_stock_items)
            ? rawLowStock.low_stock_items.map((item) => ({
                name: String(item?.name || ''),
                stock: Number(item?.stock) || 0,
                minStock: Number(item?.min_stock) || 0,
                unit: String(item?.unit || 'unit'),
              }))
            : [],
          activeMenuCount: Number(rawLowStock.active_menu_count) || 0,
        },
        activity: {
          incomeTrxCount:
            Number(rawActivity.income_trx_count ?? kpiRaw.income_trx_count) || 0,
          expenseTrxCount:
            Number(rawActivity.expense_trx_count ?? kpiRaw.expense_trx_count) || 0,
          totalUnitsSold: Number(rawActivity.total_units_sold) || 0,
          pendingCount:
            Number(rawActivity.pending_count ?? kpiRaw.pending_trx_count) || 0,
        },
      }
    : null;

  return {
    sourceMode: 'supabase_rpc',
    period: raw?.period || period,
    chartMode: raw?.chart_mode || chartMode,
    kpi: {
      totalIncome: Number(kpiRaw.total_income) || 0,
      totalExpense: Number(kpiRaw.total_expense) || 0,
      netProfit: Number(kpiRaw.net_profit) || 0,
      marginPercent: Number(kpiRaw.margin_percent) || 0,
      incomeTrxCount: Number(kpiRaw.income_trx_count) || 0,
      expenseTrxCount: Number(kpiRaw.expense_trx_count) || 0,
      pendingTrxCount: Number(kpiRaw.pending_trx_count) || 0,
      totalTrxCount: Number(kpiRaw.total_trx_count) || 0,
      aov: Number(kpiRaw.aov) || 0,
      previous: prevRaw
        ? {
            totalIncome: Number(prevRaw.total_income) || 0,
            totalExpense: Number(prevRaw.total_expense) || 0,
            netProfit: Number(prevRaw.net_profit) || 0,
            incomeTrxCount: Number(prevRaw.income_trx_count) || 0,
            totalTrxCount: Number(prevRaw.total_trx_count) || 0,
            incomeChangePercent:
              prevRaw.income_change_percent != null
                ? Number(prevRaw.income_change_percent)
                : null,
            trxChangePercent:
              prevRaw.trx_change_percent != null
                ? Number(prevRaw.trx_change_percent)
                : null,
          }
        : null,
    },
    chart: {
      mode: raw?.chart_mode || chartMode,
      totalIncome:
        raw?.chart_total_income != null
          ? Number(raw.chart_total_income) || 0
          : fallbackIncome,
      totalProfit:
        raw?.chart_total_profit != null
          ? Number(raw.chart_total_profit) || 0
          : fallbackProfit,
      points,
    },
    highlights,
  };
}

async function computeCustomDashboardAnalytics({
  client,
  chartMode,
  customStartDate = '',
  customEndDate = '',
  signal = null,
}) {
  const bounds = getPeriodBounds('custom', customStartDate, customEndDate, new Date());
  const rangeStartMs =
    Number.isFinite(bounds.prevStartMs) && bounds.prevStartMs !== null
      ? Math.min(bounds.startMs, bounds.prevStartMs)
      : bounds.startMs;

  let menuQuery = client
    .from('menu_items')
    .select('id, name, selling_price, buy_price, hpp, stock, stock_qty, min_stock, unit, track_stock, is_active, sales_type')
    .eq('is_active', true);
  if (signal && typeof menuQuery?.abortSignal === 'function') {
    menuQuery = menuQuery.abortSignal(signal);
  }

  const fetchAllTxBatches = async () => {
    const collected = [];
    const blockSize = 1000;
    for (let from = 0; from < 25000; from += blockSize) {
      let pageQuery = client
        .from('transactions')
        .select('*')
        .eq('status', 'completed')
        .eq('is_demo_seed', false)
        .order('transaction_date', { ascending: true })
        .range(from, from + blockSize - 1);
      if (Number.isFinite(rangeStartMs)) {
        pageQuery = pageQuery.gte('transaction_date', new Date(rangeStartMs).toISOString());
      }
      if (Number.isFinite(bounds.endMs)) {
        pageQuery = pageQuery.lte('transaction_date', new Date(bounds.endMs).toISOString());
      }
      if (signal && typeof pageQuery?.abortSignal === 'function') {
        pageQuery = pageQuery.abortSignal(signal);
      }
      const { data, error } = await pageQuery;
      if (error) {
        return { data: null, error };
      }
      const batch = Array.isArray(data) ? data : [];
      collected.push(...batch);
      if (batch.length < blockSize) break;
    }
    return { data: collected, error: null };
  };

  const [txRes, menuRes] = await withDashboardTimeout(
    Promise.all([fetchAllTxBatches(), menuQuery]),
  );

  if (signal?.aborted) {
    const abortErr = new Error('Permintaan analitik dashboard dibatalkan.');
    abortErr.name = 'AbortError';
    throw abortErr;
  }
  if (txRes.error) {
    throw new Error(
      formatSupabaseError(
        txRes.error,
        'Gagal memuat data transaksi pada rentang tanggal tersebut.',
        'Failed to load transaction data for the selected date range.',
      ),
    );
  }

  const allTrx = Array.isArray(txRes.data)
    ? txRes.data.map(mapTransactionFromDb)
    : [];
  const menus = Array.isArray(menuRes?.data)
    ? menuRes.data
    : Array.isArray(dbState.products)
      ? dbState.products
      : [];

  const productLookup = buildProductLookup(menus);

  let totalIncome = 0;
  let totalExpense = 0;
  let incomeTrxCount = 0;
  const expenseTrxCount = 0;
  let totalUnitsSold = 0;
  let prevIncome = 0;
  let prevExpense = 0;
  let prevIncomeCount = 0;
  let prevTotalCount = 0;

  const dailyBuckets = new Map();
  const productAgg = new Map();

  for (const trx of allTrx) {
    if (trx.status !== 'completed' || trx.isDemoSeed || trx.type === 'expense') continue;
    const ts = getTransactionTimestampMs(trx);
    const amt = Math.max(0, Math.round(Number(trx.totalAmount ?? trx.amount) || 0));
    const trxCost = calculateTransactionProductProfit(trx, productLookup).costTotal;

    if (
      bounds.prevStartMs !== null &&
      bounds.prevEndMs !== null &&
      ts >= bounds.prevStartMs &&
      ts <= bounds.prevEndMs
    ) {
      prevTotalCount += 1;
      prevIncome += amt;
      prevExpense += trxCost;
      prevIncomeCount += 1;
    }

    if (ts < bounds.startMs || ts > bounds.endMs) continue;

    const dateKey = getWibDateKey(new Date(ts));
    if (!dailyBuckets.has(dateKey)) {
      const [, mm, dd] = dateKey.split('-');
      dailyBuckets.set(dateKey, {
        periodKey: dateKey,
        label: `${dd}/${mm}`,
        sales: 0,
        expense: 0,
        profit: 0,
      });
    }
    const bucket = dailyBuckets.get(dateKey);

    totalIncome += amt;
    totalExpense += trxCost;
    incomeTrxCount += 1;
    bucket.sales += amt;
    bucket.expense += trxCost;
    const itemsList =
      Array.isArray(trx.menuItems) && trx.menuItems.length > 0
        ? trx.menuItems
        : [
            {
              productId: trx.menuItemId || null,
              productName: trx.productName || trx.description || 'Produk',
              quantity: Math.max(1, Number(trx.qty) || 1),
              subtotal: amt,
            },
          ];
    for (const item of itemsList) {
      const qty = Math.max(1, Number(item.quantity ?? item.qty) || 1);
      totalUnitsSold += qty;
      const prodKey = String(item.productId || item.productName || 'Produk');
      if (!productAgg.has(prodKey)) {
        const matched = menus.find(
          (m) =>
            (item.productId && m.id === item.productId) ||
            String(m.name || '').trim().toLowerCase() ===
              String(item.productName || '').trim().toLowerCase(),
        );
        productAgg.set(prodKey, {
          id: item.productId || matched?.id || null,
          name: String(item.productName || matched?.name || 'Produk'),
          price: Number(matched?.selling_price ?? matched?.sellingPrice ?? item.unitPrice ?? 0),
          hpp: matched ? resolveProductHpp(matched) : Number(item.buyPrice ?? item.costPrice ?? 0),
          totalQty: 0,
          trxCount: 0,
          totalRevenue: 0,
        });
      }
      const entry = productAgg.get(prodKey);
      entry.totalQty += qty;
      entry.trxCount += 1;
      entry.totalRevenue += Math.max(0, Number(item.subtotal ?? item.lineTotal ?? amt) || 0);
    }
    bucket.profit = bucket.sales - bucket.expense;
  }

  const points = Array.from(dailyBuckets.values()).sort((a, b) =>
    a.periodKey.localeCompare(b.periodKey),
  );
  const netProfit = totalIncome - totalExpense;
  const totalTrxCount = incomeTrxCount + expenseTrxCount;
  const marginPercent =
    totalIncome > 0 ? Number(((netProfit / totalIncome) * 100).toFixed(2)) : 0;
  const aov = incomeTrxCount > 0 ? Math.round(totalIncome / incomeTrxCount) : 0;

  const incomeChangePercent =
    prevIncome > 0
      ? Number((((totalIncome - prevIncome) / prevIncome) * 100).toFixed(1))
      : null;
  const trxChangePercent =
    prevTotalCount > 0
      ? Number((((totalTrxCount - prevTotalCount) / prevTotalCount) * 100).toFixed(1))
      : null;

  const sortedProducts = Array.from(productAgg.values()).sort(
    (a, b) => b.totalQty - a.totalQty || b.totalRevenue - a.totalRevenue,
  );
  const lowStockItems = menus
    .filter((m) => {
      const stockVal = Number(m.stock ?? m.stock_qty ?? 0);
      const minVal = Number(m.min_stock ?? m.minStock ?? 10);
      return m.track_stock !== false && m.trackStock !== false && stockVal <= minVal;
    })
    .slice(0, 6)
    .map((m) => ({
      name: String(m.name || ''),
      stock: Number(m.stock ?? m.stock_qty ?? 0),
      minStock: Number(m.min_stock ?? m.minStock ?? 10),
      unit: String(m.unit || 'pcs'),
    }));

  return {
    sourceMode: 'supabase_custom',
    period: 'custom',
    chartMode: chartMode || 'custom',
    kpi: {
      totalIncome,
      totalExpense,
      netProfit,
      marginPercent,
      incomeTrxCount,
      expenseTrxCount,
      pendingTrxCount: 0,
      totalTrxCount,
      aov,
      previous: {
        totalIncome: prevIncome,
        totalExpense: prevExpense,
        netProfit: prevIncome - prevExpense,
        incomeTrxCount: prevIncomeCount,
        totalTrxCount: prevTotalCount,
        incomeChangePercent,
        trxChangePercent,
      },
    },
    chart: {
      mode: chartMode || 'custom',
      totalIncome,
      totalProfit: netProfit,
      points,
    },
    highlights: {
      topProduct: sortedProducts[0] || null,
      lowestProduct:
        sortedProducts.length > 1
          ? sortedProducts[sortedProducts.length - 1]
          : null,
      productSales: sortedProducts,
      lowStock: {
        lowStockCount: lowStockItems.length,
        lowStockItems,
        activeMenuCount: menus.length,
      },
      activity: {
        incomeTrxCount,
        expenseTrxCount,
        totalUnitsSold,
        pendingCount: 0,
      },
    },
  };
}

export async function fetchDashboardAnalytics({
  period = 'year',
  chartMode = null,
  customStartDate = '',
  customEndDate = '',
  force = false,
  signal = null,
} = {}) {
  const resolvedPeriod = period || 'year';
  const resolvedMode = chartMode || getDefaultChartModeForPeriod(resolvedPeriod);
  const cacheKey = getAnalyticsCacheKey(
    resolvedPeriod,
    resolvedMode,
    customStartDate,
    customEndDate,
  );

  if (!force) {
    const cached = getCachedDashboardAnalytics(
      resolvedPeriod,
      resolvedMode,
      customStartDate,
      customEndDate,
    );
    if (cached?.isFresh) {
      return cached.data;
    }
  }

  const requestEpoch = analyticsCacheEpoch;
  if (!force && !signal && inFlightAnalyticsMap.has(cacheKey)) {
    return inFlightAnalyticsMap.get(cacheKey);
  }

  const client = requireSupabaseClient();
  const promise = (async () => {
    let normalized;
    if (resolvedPeriod === 'custom') {
      normalized = await computeCustomDashboardAnalytics({
        client,
        chartMode: resolvedMode,
        customStartDate,
        customEndDate,
        signal,
      });
    } else {
      let query = client.rpc('get_dashboard_analytics', {
        p_period: resolvedPeriod,
        p_chart_mode: resolvedMode,
      });
      if (signal && typeof query?.abortSignal === 'function') {
        query = query.abortSignal(signal);
      }

      const { data, error } = await withDashboardTimeout(query);
      if (signal?.aborted) {
        const abortErr = new Error('Permintaan analitik dashboard dibatalkan.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      if (error) {
        throw new Error(
          formatSupabaseError(
            error,
            'Gagal memuat ringkasan data toko. Silakan coba beberapa saat lagi.',
            'Failed to load store summary. Please try again in a moment.',
          ),
        );
      }

      normalized = normalizeRpcAnalytics(data, resolvedPeriod, resolvedMode);
    }

    if (requestEpoch === analyticsCacheEpoch) {
      const nowMs = Date.now();
      dashboardAnalyticsCache.set(cacheKey, {
        data: normalized,
        fetchedAt: nowMs,
      });
      writeDashboardSwrEntry(cacheKey, normalized, nowMs);
    }
    return normalized;
  })().finally(() => {
    if (inFlightAnalyticsMap.get(cacheKey) === promise) {
      inFlightAnalyticsMap.delete(cacheKey);
    }
  });

  if (!signal) {
    inFlightAnalyticsMap.set(cacheKey, promise);
  }
  return promise;
}

export async function fetchLatestDashboardTransactions(limit = 10) {
  if (!supabase) return getRecentTransactions().slice(0, limit);
  const { data, error } = await fetchRecentTransactionsFromSupabase(supabase, limit);
  if (error || !Array.isArray(data)) {
    return getRecentTransactions().slice(0, limit);
  }
  const mapped = data.map(mapTransactionFromDb);
  const existingMap = new Map(
    (Array.isArray(dbState.transactions) ? dbState.transactions : []).map((t) => [t.id, t]),
  );
  mapped.forEach((item) => existingMap.set(item.id, item));
  dbState.transactions = Array.from(existingMap.values()).sort((a, b) => {
    const tA = new Date(a.transactionDate || a.createdAt || 0).getTime();
    const tB = new Date(b.transactionDate || b.createdAt || 0).getTime();
    if (tB !== tA) return tB - tA;
    return String(b.id).localeCompare(String(a.id));
  });
  writeDashboardRecentTransactions(mapped);
  return mapped;
}

export function buildKpiCardsForExport(analytics, lang = 'ID') {
  if (!analytics?.kpi) return [];
  const k = analytics.kpi;
  const isId = lang === 'ID';
  const expenseRatio =
    k.totalIncome > 0 ? ((k.totalExpense / k.totalIncome) * 100).toFixed(1) : '0.0';

  return [
    {
      id: 'revenue',
      titleId: 'Total Pendapatan',
      titleEn: 'Total Revenue',
      value: k.totalIncome,
      format: 'currency',
      change: `${k.incomeTrxCount} transaksi`,
      changeEn: `${k.incomeTrxCount} transactions`,
      secondaryId: `Pengeluaran ${formatCompactRupiah(k.totalExpense)}`,
      secondaryEn: `Exp ${formatCompactRupiah(k.totalExpense)}`,
    },
    {
      id: 'expense',
      titleId: 'Pengeluaran',
      titleEn: 'Expenses',
      value: k.totalExpense,
      format: 'currency',
      change: `${isId ? expenseRatio.replace('.', ',') : expenseRatio}%`,
      changeEn: `${expenseRatio}%`,
      secondaryId: isId ? 'dari pendapatan' : 'of revenue',
      secondaryEn: 'of revenue',
    },
    {
      id: 'profit',
      titleId: 'Profit',
      titleEn: 'Profit',
      value: k.netProfit,
      format: 'currency',
      change: `${k.marginPercent.toFixed(1).replace('.', isId ? ',' : '.')}%`,
      changeEn: `${k.marginPercent.toFixed(1)}%`,
      secondaryId: 'Margin Profit',
      secondaryEn: 'Profit Margin',
    },
  ];
}

const integerFormatter = new Intl.NumberFormat('id-ID');
const decimalFormatterId = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const decimalFormatterEn = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatRupiah(value) {
  const numeric = Math.round(Number(value) || 0);
  const absFormatted = integerFormatter.format(Math.abs(numeric));
  const prefix = numeric < 0 ? '-' : '';
  return `${prefix}Rp ${absFormatted}`;
}

export function formatCompactRupiah(value) {
  const numeric = Number(value) || 0;
  if (numeric === 0) return 'Rp 0';
  const abs = Math.abs(numeric);
  const sign = numeric < 0 ? '-' : '';
  if (abs >= 1000000) {
    const millions = abs / 1000000;
    const formatted = Number.isInteger(millions)
      ? millions.toString()
      : millions.toFixed(1).replace('.', ',');
    return `${sign}Rp ${formatted}Jt`;
  }
  if (abs >= 1000) {
    return `${sign}Rp ${Math.round(abs / 1000)}rb`;
  }
  return formatRupiah(numeric);
}

export function formatKpiValue(kpi, lang = 'ID') {
  if (!kpi) return '';
  if (kpi.format === 'currency') {
    return formatRupiah(kpi.value);
  }
  if (kpi.format === 'orders') {
    const unit = lang === 'ID' ? kpi.unitId : kpi.unitEn;
    return `${integerFormatter.format(kpi.value)} ${unit}`;
  }
  if (kpi.format === 'percent') {
    const formatted =
      lang === 'ID'
        ? decimalFormatterId.format(kpi.value)
        : decimalFormatterEn.format(kpi.value);
    return `${formatted}%`;
  }
  return String(kpi.value);
}

/**
 * Returns structured dashboard snapshot for a selected period and chart range,
 * synchronizing live POS income and expense totals recorded in this session.
 */
export function getDashboardSnapshot({ period = 'year', chartRange = '7d' }) {
  const periodDataset = DASHBOARD_DATASETS[period] || DASHBOARD_DATASETS.year;
  const baseSeries = SALES_CHART_SERIES[chartRange] || SALES_CHART_SERIES['7d'];
  const allRecent = getRecentTransactions().filter(
    (trx) => !trx.isDemoSeed && trx.status !== 'cancelled',
  );

  const bounds = getPeriodBounds(period, '', '', new Date());
  const scopedTrx = allRecent.filter((trx) => {
    const ts = getTransactionTimestampMs(trx);
    return ts >= bounds.startMs && ts <= bounds.endMs;
  });

  const productLookup = buildProductLookup(dbState.products || []);
  let incomeTotal = 0;
  let expenseTotal = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  const customerOrderCounts = new Map();

  for (const trx of scopedTrx) {
    if (trx.type === 'expense' || trx.status === 'draft') continue;
    const amt = Math.max(0, Math.round(Number(trx.amount) || 0));
    const costTotal = calculateTransactionProductProfit(trx, productLookup).costTotal;
    incomeTotal += amt;
    expenseTotal += costTotal;
    incomeCount += 1;
    if (costTotal > 0) {
      expenseCount += 1;
    }
    const custKey = String(trx.customerName || '').trim().toLowerCase();
    if (custKey) {
      customerOrderCounts.set(custKey, (customerOrderCounts.get(custKey) || 0) + 1);
    }
  }

  const netProfit = incomeTotal - expenseTotal;
  const aov = incomeCount > 0 ? Math.round(incomeTotal / incomeCount) : 0;
  const netMargin =
    incomeTotal > 0 ? Number(((netProfit / incomeTotal) * 100).toFixed(2)) : 0;
  const uniqueCustomers =
    customerOrderCounts.size > 0 ? customerOrderCounts.size : incomeCount;
  const repeatCustomers = Array.from(customerOrderCounts.values()).filter(
    (c) => c >= 2,
  ).length;
  const repeatOrderRate =
    uniqueCustomers > 0
      ? Number(((repeatCustomers / uniqueCustomers) * 100).toFixed(2))
      : 0;

  const kpis = periodDataset.kpis.map((kpi) => {
    if (kpi.id === 'revenue') {
      return {
        ...kpi,
        value: incomeTotal,
        change: incomeCount > 0 ? `${incomeCount} trx` : '0%',
        changeEn: incomeCount > 0 ? `${incomeCount} trx` : '0%',
        isPositive: incomeTotal >= 0,
        secondaryId: expenseTotal > 0 ? `Pengeluaran ${formatCompactRupiah(expenseTotal)}` : '-',
        secondaryEn: expenseTotal > 0 ? `Exp ${formatCompactRupiah(expenseTotal)}` : '-',
      };
    }
    if (kpi.id === 'new_customers') {
      return {
        ...kpi,
        value: uniqueCustomers,
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: `${incomeCount} nota`,
        secondaryEn: `${incomeCount} orders`,
      };
    }
    if (kpi.id === 'repeat_order') {
      return {
        ...kpi,
        value: repeatOrderRate,
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: `${repeatCustomers} loyal`,
        secondaryEn: `${repeatCustomers} repeat`,
      };
    }
    if (kpi.id === 'aov') {
      return {
        ...kpi,
        value: aov,
        change: '0%',
        changeEn: '0%',
        isPositive: true,
        secondaryId: '-',
        secondaryEn: '-',
      };
    }
    if (kpi.id === 'net_margin') {
      return {
        ...kpi,
        value: netMargin,
        change: '0%',
        changeEn: '0%',
        isPositive: netProfit >= 0,
        secondaryId: netProfit >= 0 ? 'Profit +' : 'Rugi',
        secondaryEn: netProfit >= 0 ? 'Profit +' : 'Loss',
      };
    }
    return { ...kpi, value: 0, change: '0%', changeEn: '0%', secondaryId: '-', secondaryEn: '-' };
  });

  // Build real time-series chart points from actual transactions (default 0 when empty)
  const dailyIncomeMap = new Map();
  const dailyExpenseMap = new Map();
  const monthlyIncomeMap = new Map();
  const monthlyExpenseMap = new Map();

  for (const trx of allRecent) {
    if (trx.type === 'expense' || trx.status === 'draft') continue;
    const dateKey = getWibDateKey(trx.transactionDate || trx.createdAt);
    const monthKey = dateKey.slice(0, 7);
    const amt = Math.max(0, Math.round(Number(trx.amount) || 0));
    const costTotal = calculateTransactionProductProfit(trx, productLookup).costTotal;
    dailyIncomeMap.set(dateKey, (dailyIncomeMap.get(dateKey) || 0) + amt);
    monthlyIncomeMap.set(monthKey, (monthlyIncomeMap.get(monthKey) || 0) + amt);
    dailyExpenseMap.set(dateKey, (dailyExpenseMap.get(dateKey) || 0) + costTotal);
    monthlyExpenseMap.set(monthKey, (monthlyExpenseMap.get(monthKey) || 0) + costTotal);
  }

  let points = [];
  if (chartRange === '12m') {
    const nowParts = getWibDateKey(new Date()).split('-');
    const yearNum =
      period === 'year_2025'
        ? 2025
        : period === 'year_2026'
          ? 2026
          : Number.parseInt(nowParts[0], 10) || 2026;
    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    points = monthLabels.map((lbl, idx) => {
      const mKey = `${yearNum}-${String(idx + 1).padStart(2, '0')}`;
      const inc = monthlyIncomeMap.get(mKey) || 0;
      const exp = monthlyExpenseMap.get(mKey) || 0;
      return { label: lbl, sales: inc, profit: Math.max(0, inc - exp) };
    });
  } else {
    const dayCount = chartRange === '30d' ? 30 : 7;
    const stepDays = chartRange === '30d' ? 4 : 1;
    const nowDate = new Date();
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    for (let offset = dayCount - 1; offset >= 0; offset -= stepDays) {
      const d = new Date(nowDate.getTime() - offset * 24 * 60 * 60 * 1000);
      const key = getWibDateKey(d);
      const [, mm, dd] = key.split('-');
      let bucketInc = 0;
      let bucketExp = 0;
      for (let s = 0; s < stepDays; s += 1) {
        const subD = new Date(d.getTime() - s * 24 * 60 * 60 * 1000);
        const subKey = getWibDateKey(subD);
        bucketInc += dailyIncomeMap.get(subKey) || 0;
        bucketExp += dailyExpenseMap.get(subKey) || 0;
      }
      points.push({
        label: `${dd} ${shortMonths[(Number(mm) || 1) - 1]}`,
        sales: bucketInc,
        profit: Math.max(0, bucketInc - bucketExp),
      });
    }
  }

  const maxPointValue = points.reduce(
    (max, pt) => Math.max(max, pt.sales, pt.profit),
    1000000,
  );
  const adjustedYMax = Math.max(
    1000000,
    Math.ceil(maxPointValue / 1000000) * 1000000,
  );
  const adjustedTicks = [
    0,
    Math.round(adjustedYMax * 0.25),
    Math.round(adjustedYMax * 0.5),
    Math.round(adjustedYMax * 0.75),
    adjustedYMax,
  ];

  const soldCountByProduct = new Map();
  for (const trx of scopedTrx) {
    if (trx.type !== 'income') continue;
    const prodKey = String(
      trx.menuItemId || trx.productName || trx.menuItems?.[0]?.productId || trx.menuItems?.[0]?.productName || '',
    )
      .trim()
      .toLowerCase();
    if (!prodKey) continue;
    const trxQty = Math.max(1, Number(trx.qty || trx.menuItems?.[0]?.quantity || 1));
    soldCountByProduct.set(prodKey, (soldCountByProduct.get(prodKey) || 0) + trxQty);
  }

  const dbProducts = Array.isArray(dbState.products) ? dbState.products : [];
  const topMenus =
    dbProducts.length > 0
      ? [...dbProducts]
          .filter((p) => p.isActive !== false)
          .map((p) => {
            const byId = soldCountByProduct.get(String(p.id || '').toLowerCase()) || 0;
            const byName = soldCountByProduct.get(String(p.name || '').toLowerCase()) || 0;
            const scopedSold = byId || byName;
            return {
              product: p,
              soldQty: scopedSold > 0 ? scopedSold : Number(p.monthlySold) || 0,
            };
          })
          .sort((a, b) => b.soldQty - a.soldQty)
          .slice(0, 6)
          .map(({ product: p, soldQty }, idx) => {
            const productStock = Math.max(0, Number(p.stock ?? p.stockQty ?? 0));
            const minStock = Math.max(0, Number(p.minStock ?? 10));
            const isLow = productStock <= minStock;
            const displaySoldQty = soldQty;
            return {
              id: p.id,
              rank: idx + 1,
              name: p.name,
              soldDisplay: String(displaySoldQty),
              soldCount: displaySoldQty,
              unitId: 'Terjual',
              unitEn: 'Sold',
              price: Number(p.sellingPrice) || 0,
              hpp: Number(p.hpp) || 0,
              stockStatusId: isLow ? 'Stok Menipis' : 'Tersedia',
              stockStatusEn: isLow ? 'Low Stock' : 'In Stock',
              isLowStock: isLow,
              highlightOrange: idx === 0,
              catalogProduct: p,
            };
          })
      : [];

  const dashboardTransactions = allRecent.slice(0, 8).map((trx) => {
    const docNumber =
      trx.invoiceNumber || trx.transactionCode || trx.receiptNumber || trx.id;
    return {
      id: docNumber,
      rawId: trx.id,
      menu: trx.description || 'Transaksi Toko',
      customer: trx.customerName || trx.cashierName || 'Pelanggan Toko',
      time: `${formatWibTimeOnly(trx.transactionDate)} WIB`,
      amount: Number(trx.amount) || 0,
      type: trx.type,
      status: trx.status === 'cancelled' ? 'cancelled' : trx.status || 'completed',
      paymentMethod: trx.paymentLabel || trx.paymentMethod || 'Tunai Kasir',
      cashier: trx.cashierName || 'Kasir Toko',
      channel:
        trx.type === 'expense'
          ? `Pengeluaran (${trx.categoryBadgeId || 'Modal Produk'})`
          : trx.channel || 'Kasir POS',
    };
  });

  return {
    sourceMode: dbState.hydrated ? 'supabase' : 'loading',
    endpoints: API_ENDPOINTS,
    kpis,
    chartSeries: {
      ...baseSeries,
      yMax: adjustedYMax,
      yTicks: adjustedTicks,
      points,
    },
    expenseSummary: {
      totalExpense: expenseTotal,
      expenseCount,
      totalIncome: incomeTotal,
      incomeCount,
    },
    topMenus,
    transactions: dashboardTransactions,
  };
}

export async function fetchDashboardSnapshot({ period = 'year', chartRange = '7d' } = {}) {
  await hydrateWorkspaceData({ force: true });
  return getDashboardSnapshot({ period, chartRange });
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportDashboardCsv({
  periodLabel,
  lang = 'ID',
  kpis = [],
  chartPoints = [],
  topMenus = [],
  transactions = [],
}) {
  const rows = [];
  const generatedAt = new Date().toLocaleString(lang === 'ID' ? 'id-ID' : 'en-US');

  rows.push(['Pumpkinut Finance - Laporan Keuangan Toko']);
  rows.push(['Periode Aktif', periodLabel]);
  rows.push(['Dibuat Pada', generatedAt]);
  rows.push([]);

  rows.push(['RINGKASAN KPI FINANSIAL']);
  rows.push(['Metrik', 'Nilai', 'Perubahan', 'Catatan']);
  kpis.forEach((kpi) => {
    rows.push([
      lang === 'ID' ? kpi.titleId : kpi.titleEn,
      formatKpiValue(kpi, lang),
      lang === 'ID' ? kpi.change : kpi.changeEn,
      lang === 'ID' ? kpi.secondaryId : kpi.secondaryEn,
    ]);
  });
  rows.push([]);

  rows.push(['TREN PENDAPATAN & PROFIT']);
  rows.push(['Periode / Tanggal', 'Total Pendapatan (IDR)', 'Profit (IDR)']);
  chartPoints.forEach((point) => {
    rows.push([point.label, point.sales, point.profit]);
  });
  rows.push([]);

  rows.push(['MENU TERLARIS']);
  rows.push(['Peringkat', 'Nama Menu', 'Terjual', 'Harga Jual (IDR)', 'HPP (IDR)']);
  topMenus.forEach((item) => {
    rows.push([
      item.rank,
      item.name,
      `${item.soldDisplay} ${lang === 'ID' ? item.unitId : item.unitEn}`,
      item.price,
      item.hpp,
    ]);
  });
  rows.push([]);

  rows.push(['TRANSAKSI KASIR TERBARU']);
  rows.push(['No. Transaksi', 'Paket / Menu', 'Kasir / Pelanggan', 'Waktu', 'Nominal (IDR)', 'Status']);
  transactions.forEach((trx) => {
    rows.push([trx.id, trx.menu, trx.customer, trx.time, trx.amount, trx.status]);
  });

  const csvBody = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvBody}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  link.href = url;
  link.setAttribute('download', `Laporan-Pumpkinut-${slug}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
