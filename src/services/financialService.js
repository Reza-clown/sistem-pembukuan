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
import { mapTransactionFromDb } from '../lib/supabaseMappers';
import { getFinancialPeriodBounds } from '../utils/profitLossCalculator';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import { formatWibTime, getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validateAdjustingJournalForm } from '../utils/financialValidation';
import { getActiveActorName } from '../utils/userIdentity';

const COGS_CATEGORY_KEYS = new Set([
  'bahan baku',
  'kemasan',
  'raw_materials',
  'packaging',
]);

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

  return (rawCategories || []).map((row, idx) => {
    const isIncome = row.type !== 'expense';
    const categoryName = String(
      row.category || (isIncome ? 'Pemasukan Lainnya' : 'Lain-lain'),
    ).trim();
    const id = makeSlugId(row.type, categoryName);
    const adjDelta = adjustmentDeltaByAccId[id] || 0;
    const amount = Math.max(0, Math.round(Number(row.total_amount ?? row.totalAmount ?? 0)) + adjDelta);
    const trxCount = Math.max(0, Math.round(Number(row.trx_count ?? row.trxCount ?? 0)));
    const totalQty = Math.max(0, Math.round(Number(row.total_qty ?? row.totalQty ?? 0)));
    const sharePct = Number(row.share_pct ?? row.sharePct ?? 0);
    const revRatioPct = Number(row.revenue_ratio_pct ?? row.revenueRatioPct ?? sharePct);
    const isCogs = !isIncome && COGS_CATEGORY_KEYS.has(categoryName.toLowerCase());
    const channelsList = Array.isArray(row.channels) ? row.channels.filter(Boolean) : [];
    const channelSummaryId = isIncome
      ? channelsList.length > 0
        ? channelsList.join(', ')
        : 'Kasir & Pesanan Toko'
      : isCogs
        ? 'Pembelian Bahan & Kemasan'
        : 'Pengeluaran Operasional Toko';
    const channelSummaryEn = isIncome
      ? channelsList.length > 0
        ? channelsList.join(', ')
        : 'Store POS & Orders'
      : isCogs
        ? 'Raw Materials & Packaging'
        : 'Store Operating Expenses';

    return {
      id,
      code: isIncome ? `4${String(idx + 1).padStart(3, '0')}` : `5${String(idx + 1).padStart(3, '0')}`,
      displayCode: isIncome ? `INC-${String(idx + 1).padStart(2, '0')}` : `EXP-${String(idx + 1).padStart(2, '0')}`,
      initials: makeInitials(categoryName),
      avatarTone: isIncome ? 'emerald' : isCogs ? 'amber' : 'rose',
      categoryName,
      nameId: categoryName,
      nameEn: categoryName,
      tagId: isIncome ? 'Pemasukan' : isCogs ? 'HPP / Bahan' : 'Pengeluaran',
      tagEn: isIncome ? 'Income' : isCogs ? 'COGS' : 'Expense',
      sourceChannelId: channelSummaryId,
      sourceChannelEn: channelSummaryEn,
      categoryGroup: isIncome ? 'income' : 'expense',
      accountType: isIncome ? 'income' : 'expense',
      subType: isIncome ? 'sales' : isCogs ? 'cogs' : 'opex',
      categoryLabelId: isIncome ? 'Pemasukan' : 'Pengeluaran',
      categoryLabelEn: isIncome ? 'Income' : 'Expense',
      subCategoryLabelId: channelSummaryId,
      subCategoryLabelEn: channelSummaryEn,
      frequencyCount: trxCount,
      totalQty,
      frequencyLabelId: `${formatIntCount(trxCount, true)} transaksi`,
      frequencyLabelEn: `${formatIntCount(trxCount, false)} transactions`,
      ratioPct: sharePct,
      revenueRatioPct: revRatioPct,
      ratioSuffixId: `${formatPctLabel(sharePct, true)} ${isIncome ? 'omzet' : 'beban'}`,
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
        ? `Akumulasi ${formatIntCount(trxCount, true)} transaksi aktif pada kategori ${categoryName}.`
        : `Akumulasi ${formatIntCount(trxCount, true)} transaksi pengeluaran pada kategori ${categoryName}.`,
      notesEn: isIncome
        ? `Accumulated ${formatIntCount(trxCount, false)} active transactions for ${categoryName}.`
        : `Accumulated ${formatIntCount(trxCount, false)} expense entries for ${categoryName}.`,
      hasLiveDelta: adjDelta !== 0,
    };
  });
}

function normalizeFinancialRpcPayload(raw, period, adjustments = []) {
  const kpi = raw?.kpi || {};
  const cb = raw?.cash_bank || {};
  const accounts = buildDynamicAccountsFromCategories(raw?.categories || [], adjustments);

  const netRevenue = Math.round(Number(kpi.total_income ?? 0));
  const totalExpense = Math.round(Number(kpi.total_expense ?? 0));
  const totalCogs = Math.round(Number(kpi.total_cogs ?? 0));
  const totalOpex = Math.round(Number(kpi.total_opex ?? Math.max(0, totalExpense - totalCogs)));
  const grossProfit = Math.round(Number(kpi.gross_profit ?? netRevenue - totalCogs));
  const netProfit = Math.round(Number(kpi.net_profit ?? netRevenue - totalExpense));
  const voidedAmount = Math.round(Number(kpi.voided_amount ?? 0));
  const totalDiscount = Math.round(Number(kpi.total_discount ?? 0));

  const openingCash =
    cb.opening_cash_balance !== null && cb.opening_cash_balance !== undefined
      ? Math.round(Number(cb.opening_cash_balance))
      : null;
  const cashIncomeTotal = Math.round(Number(cb.cash_income_total ?? 0));
  const cashExpenseTotal = Math.round(Number(cb.cash_expense_total ?? 0));
  const transferIncomeTotal = Math.round(Number(cb.transfer_income_total ?? 0));
  const transferExpenseTotal = Math.round(Number(cb.transfer_expense_total ?? 0));
  const shopeeIncomeTotal = Math.round(Number(cb.shopee_income_total ?? 0));
  const nonCashIncomeTotal = Math.round(
    Number(cb.non_cash_income_total ?? transferIncomeTotal + shopeeIncomeTotal),
  );
  const nonCashExpenseTotal = Math.round(
    Number(cb.non_cash_expense_total ?? transferExpenseTotal),
  );

  const physicalCashBalance =
    openingCash !== null
      ? Math.max(0, openingCash + cashIncomeTotal - cashExpenseTotal)
      : Math.max(0, cashIncomeTotal - cashExpenseTotal);

  const summary = {
    grossRevenue: netRevenue + totalDiscount + voidedAmount,
    discountsAndReturns: totalDiscount + voidedAmount,
    netRevenue,
    completedOrdersCount: Math.round(Number(kpi.income_count ?? 0)),
    expenseOrdersCount: Math.round(Number(kpi.expense_count ?? 0)),
    totalActiveCount: Math.round(Number(kpi.total_active_count ?? 0)),
    voidedTransactionsCount: Math.round(Number(kpi.voided_count ?? 0)),
    totalCogs,
    totalOpex,
    totalCogsAndOpex: totalExpense,
    grossProfit,
    grossMarginPct: Number(kpi.gross_margin_pct ?? (netRevenue > 0 ? Math.round((grossProfit / netRevenue) * 1000) / 10 : 0)),
    costToRevenueRatioPct: Number(kpi.cost_ratio_pct ?? (netRevenue > 0 ? Math.round((totalExpense / netRevenue) * 1000) / 10 : 0)),
    operatingProfitBeforeTax: netProfit,
    operatingMarginPct: Number(kpi.net_margin_pct ?? (netRevenue > 0 ? Math.round((netProfit / netRevenue) * 10000) / 100 : 0)),
    netProfitAfterTax: netProfit,
    netProfitMarginPct: Number(kpi.net_margin_pct ?? (netRevenue > 0 ? Math.round((netProfit / netRevenue) * 10000) / 100 : 0)),
    revenueDeltaPct:
      kpi.revenue_delta_pct !== null && kpi.revenue_delta_pct !== undefined
        ? Number(kpi.revenue_delta_pct)
        : null,
    unusedStockValue: 0,
  };

  const cashBank = {
    isShiftOpened: Boolean(cb.is_shift_opened),
    openingCashBalance: openingCash,
    cashIncomeTotal,
    cashExpenseTotal,
    cashNetTotal: cashIncomeTotal - cashExpenseTotal,
    physicalCashBalance,
    transferIncomeTotal,
    transferExpenseTotal,
    transferBcaTotal: Math.round(Number(cb.transfer_bca_total ?? 0)),
    transferMandiriTotal: Math.round(Number(cb.transfer_mandiri_total ?? 0)),
    shopeeIncomeTotal,
    nonCashIncomeTotal,
    nonCashExpenseTotal,
    totalTransactionCount: Math.round(
      Number(cb.total_transaction_count ?? kpi.total_active_count ?? 0),
    ),
  };

  const cashFlowStatement = {
    openingCashBalance: openingCash || 0,
    totalCashInflow: netRevenue,
    totalCashOutflow: totalExpense,
    closingCashBalance: (openingCash || 0) + netRevenue - totalExpense,
    operating: {
      salesCashReceived: netRevenue,
      rawMaterialPayments: totalCogs,
      payrollPayments: accounts
        .filter((a) => a.accountType === 'expense' && /upah|gaji/i.test(a.categoryName))
        .reduce((s, a) => s + a.amount, 0),
      opexPayments: Math.max(
        0,
        totalOpex -
          accounts
            .filter((a) => a.accountType === 'expense' && /upah|gaji/i.test(a.categoryName))
            .reduce((s, a) => s + a.amount, 0),
      ),
      netOperatingCashFlow: netRevenue - totalExpense,
    },
    investing: {
      equipmentPurchases: 0,
      outletRenovation: 0,
      netInvestingCashFlow: 0,
    },
    financing: {
      ownerCapitalInjection: 0,
      loanRepayment: 0,
      ownerDrawings: 0,
      netFinancingCashFlow: 0,
    },
    channels: {
      physicalDrawerCash: cashBank.cashNetTotal,
      bankBca: cashBank.transferBcaTotal,
      bankMandiri: cashBank.transferMandiriTotal,
      shopeeBalance: cashBank.shopeeIncomeTotal,
    },
    weeklyTrend: [],
  };

  return {
    period,
    accounts,
    summary,
    cashBank,
    cashFlowStatement,
  };
}

async function computeFinancialReportFallback(client, params = {}) {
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
      'type,category,amount,total_amount,discount_amount,qty,status,payment_method,bank_account,payment_account_id,channel,transaction_date',
    )
    .eq('is_demo_seed', false);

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

  let totalIncome = 0;
  let totalExpense = 0;
  let totalCogs = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let voidedCount = 0;
  let voidedAmount = 0;
  let totalDiscount = 0;
  let cashIncome = 0;
  let cashExpense = 0;
  let cashTrxCount = 0;
  let transferIncome = 0;
  let transferExpense = 0;
  let transferBca = 0;
  let transferMandiri = 0;
  let shopeeIncome = 0;

  const catMap = new Map();

  for (const row of allRows) {
    const amt = Math.max(0, Math.round(Number(row.total_amount || row.amount || 0)));
    if (row.status === 'cancelled') {
      voidedCount += 1;
      voidedAmount += amt;
      continue;
    }

    const type = row.type === 'expense' ? 'expense' : 'income';
    const catName =
      String(row.category || '').trim() ||
      (type === 'income' ? 'Pemasukan Lainnya' : 'Lain-lain');
    const pm = String(row.payment_method || '').trim().toLowerCase();
    const isCash = pm === 'tunai' || pm === 'cash' || pm === 'tunai (laci kasir)';
    const isShopee = pm === 'shopeepay/transfer shopee' || pm === 'shopee';

    if (type === 'income') {
      totalIncome += amt;
      incomeCount += 1;
      totalDiscount += Math.max(0, Math.round(Number(row.discount_amount || 0)));
      if (isCash) {
        cashIncome += amt;
        cashTrxCount += 1;
      } else if (isShopee) {
        shopeeIncome += amt;
      } else {
        transferIncome += amt;
        const bankHint = `${row.bank_account || ''} ${row.payment_account_id || ''}`.toLowerCase();
        if (bankHint.includes('bca')) transferBca += amt;
        else if (bankHint.includes('mandiri') || bankHint.includes('mdr')) transferMandiri += amt;
      }
    } else {
      totalExpense += amt;
      expenseCount += 1;
      if (COGS_CATEGORY_KEYS.has(catName.toLowerCase())) {
        totalCogs += amt;
      }
      if (isCash) {
        cashExpense += amt;
        cashTrxCount += 1;
      } else {
        transferExpense += amt;
      }
    }

    const mapKey = `${type}::${catName}`;
    let bucket = catMap.get(mapKey);
    if (!bucket) {
      bucket = {
        type,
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

  const totalOpex = Math.max(0, totalExpense - totalCogs);
  const grossProfit = totalIncome - totalCogs;
  const netProfit = totalIncome - totalExpense;
  const categories = Array.from(catMap.values())
    .map((b) => ({
      type: b.type,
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

  const { data: shiftRow } = await client
    .from('cash_register_shifts')
    .select('opening_cash_balance')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    period,
    kpi: {
      total_income: totalIncome,
      total_expense: totalExpense,
      total_cogs: totalCogs,
      total_opex: totalOpex,
      gross_profit: grossProfit,
      gross_margin_pct:
        totalIncome > 0 ? Math.round((grossProfit / totalIncome) * 1000) / 10 : 0,
      net_profit: netProfit,
      net_margin_pct:
        totalIncome > 0 ? Math.round((netProfit / totalIncome) * 10000) / 100 : 0,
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
    cash_bank: {
      is_shift_opened:
        shiftRow?.opening_cash_balance !== null &&
        shiftRow?.opening_cash_balance !== undefined,
      opening_cash_balance: shiftRow?.opening_cash_balance ?? null,
      cash_income_total: cashIncome,
      cash_expense_total: cashExpense,
      cash_net_total: cashIncome - cashExpense,
      cash_trx_count: cashTrxCount,
      transfer_income_total: transferIncome,
      transfer_expense_total: transferExpense,
      transfer_bca_total: transferBca,
      transfer_mandiri_total: transferMandiri,
      shopee_income_total: shopeeIncome,
      non_cash_income_total: transferIncome + shopeeIncome,
      non_cash_expense_total: transferExpense,
      total_transaction_count: incomeCount + expenseCount,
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

  const [rpcRes, adjRes] = await Promise.all([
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
  ]);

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
  if (!rpcRes.error && rpcRes.data) {
    rawSummary = rpcRes.data;
  } else {
    rawSummary = await computeFinancialReportFallback(client, {
      period,
      customStartDate,
      customEndDate,
    });
  }

  const normalized = normalizeFinancialRpcPayload(rawSummary, period, adjustments);
  const result = {
    sourceMode: !rpcRes.error && rpcRes.data ? 'supabase_rpc' : 'supabase_full_scan',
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
    .neq('status', 'cancelled')
    .eq('type', account.accountType === 'expense' ? 'expense' : 'income')
    .eq('category', account.categoryName || account.nameId)
    .order('transaction_date', { ascending: false })
    .limit(limit);

  if (period !== 'all' && Number.isFinite(bounds.startMs) && Number.isFinite(bounds.endMs)) {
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
