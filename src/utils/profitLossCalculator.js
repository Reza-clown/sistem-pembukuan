import {
  INITIAL_TAX_CONFIG,
  PERIOD_HISTORICAL_BENCHMARKS,
} from '../constants/financialData';
import {
  getPeriodBounds,
  getTransactionTimestampMs,
} from './transactionFilters';
import { getWibDateParts } from './transactionValidation';
import { calculateRecipeHpp } from './inventoryCalculations';

const MONTHS_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_SHORT_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function pad2(num) {
  return String(num).padStart(2, '0');
}

function toWibDayStartMs(year, month, day) {
  return Date.parse(`${year}-${pad2(month)}-${pad2(day)}T00:00:00.000+07:00`);
}

function toWibDayEndMs(year, month, day) {
  return Date.parse(`${year}-${pad2(month)}-${pad2(day)}T23:59:59.999+07:00`);
}

export function getFinancialPeriodBounds(
  period = 'month',
  customStartDate = '',
  customEndDate = '',
  referenceDate = new Date(),
) {
  if (period === 'quarter') {
    const parts = getWibDateParts(referenceDate);
    const year = Number.parseInt(parts.year, 10);
    const month = Number.parseInt(parts.month, 10);
    const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
    const qEndMonth = qStartMonth + 2;
    const endLastDay = new Date(Date.UTC(year, qEndMonth, 0)).getUTCDate();

    const prevQStartMonth = qStartMonth === 1 ? 10 : qStartMonth - 3;
    const prevQYear = qStartMonth === 1 ? year - 1 : year;
    const prevQEndMonth = prevQStartMonth + 2;
    const prevEndLastDay = new Date(Date.UTC(prevQYear, prevQEndMonth, 0)).getUTCDate();

    return {
      startMs: toWibDayStartMs(year, qStartMonth, 1),
      endMs: toWibDayEndMs(year, qEndMonth, endLastDay),
      prevStartMs: toWibDayStartMs(prevQYear, prevQStartMonth, 1),
      prevEndMs: toWibDayEndMs(prevQYear, prevQEndMonth, prevEndLastDay),
    };
  }
  return getPeriodBounds(period, customStartDate, customEndDate, referenceDate);
}

export function getFinancialPeriodOptions(lang = 'ID', referenceDate = new Date()) {
  const isId = lang === 'ID';
  const parts = getWibDateParts(referenceDate);
  const year = Number.parseInt(parts.year, 10);
  const month = Number.parseInt(parts.month, 10);
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const quarterNum = Math.floor((month - 1) / 3) + 1;
  const monthNames = isId ? MONTHS_SHORT_ID : MONTHS_SHORT_EN;

  const curMonthLabel = `${monthNames[month - 1]} ${year}`;
  const prevMonthLabel = `${monthNames[prevMonth - 1]} ${prevYear}`;

  return [
    {
      id: 'today',
      label: isId ? 'Hari Ini' : 'Today',
      shortLabel: isId ? 'Hari Ini' : 'Today',
      comparisonLabel: isId ? 'vs kemarin' : 'vs yesterday',
      periodCode: `${year}-${pad2(month)}-${parts.day}`,
    },
    {
      id: '7d',
      label: isId ? '7 Hari Terakhir' : 'Last 7 Days',
      shortLabel: isId ? '7 Hari' : '7 Days',
      comparisonLabel: isId ? 'vs 7 hari lalu' : 'vs prior 7d',
      periodCode: `${year}-${pad2(month)}-7D`,
    },
    {
      id: '30d',
      label: isId ? '30 Hari Terakhir' : 'Last 30 Days',
      shortLabel: isId ? '30 Hari' : '30 Days',
      comparisonLabel: isId ? 'vs 30 hari lalu' : 'vs prior 30d',
      periodCode: `${year}-${pad2(month)}-30D`,
    },
    {
      id: 'month',
      label: isId ? `Periode: ${curMonthLabel}` : `Period: ${curMonthLabel}`,
      shortLabel: isId ? 'Bulan Ini' : 'This Month',
      comparisonLabel: isId ? 'vs bln lalu' : 'vs last mo',
      periodCode: `${year}-${pad2(month)}`,
    },
    {
      id: 'last_month',
      label: isId ? `Bulan Lalu (${prevMonthLabel})` : `Last Month (${prevMonthLabel})`,
      shortLabel: prevMonthLabel,
      comparisonLabel: isId ? 'vs 2 bln lalu' : 'vs prior mo',
      periodCode: `${prevYear}-${pad2(prevMonth)}`,
    },
    {
      id: 'quarter',
      label: isId ? `Triwulan Ini (Q${quarterNum} ${year})` : `This Quarter (Q${quarterNum} ${year})`,
      shortLabel: `Q${quarterNum} ${year}`,
      comparisonLabel: isId ? 'vs kuartal lalu' : 'vs last qtr',
      periodCode: `${year}-Q${quarterNum}`,
    },
    {
      id: 'year',
      label: isId ? `Tahun Ini (${year})` : `This Year (${year})`,
      shortLabel: `${year}`,
      comparisonLabel: isId ? `vs ${year - 1}` : `vs ${year - 1}`,
      periodCode: `${year}`,
    },
    {
      id: 'custom',
      label: isId ? 'Rentang Kustom' : 'Custom Range',
      shortLabel: isId ? 'Kustom' : 'Custom',
      comparisonLabel: isId ? 'vs periode lalu' : 'vs prior period',
      periodCode: `${year}-${pad2(month)}-CUSTOM`,
    },
  ];
}

function safePercent(numerator, denominator, decimals = 1) {
  if (!Number.isFinite(denominator) || denominator <= 0) return 0;
  const factor = 10 ** decimals;
  return Math.round((numerator / denominator) * 100 * factor) / factor;
}

function computeDeltaPercent(currentVal, previousVal) {
  if (!Number.isFinite(previousVal) || previousVal <= 0) return null;
  return Math.round(((currentVal - previousVal) / previousVal) * 1000) / 10;
}

function resolveAccountIdForLiveTransaction(trx) {
  if (!trx) return null;
  if (trx.type === 'income') {
    if (trx.category === 'package_sales' || trx.category === 'online_sales') {
      return 'ACC-002';
    }
    return 'ACC-001';
  }
  const map = {
    raw_materials: 'ACC-004',
    packaging: 'ACC-005',
    staff_salary: 'ACC-006',
    utilities: 'ACC-007',
    rent: 'ACC-008',
    transport: 'ACC-009',
    equipment: 'ACC-010',
    outlet_ops: 'ACC-013',
    other_expense: 'ACC-014',
  };
  return map[trx.category] || 'ACC-014';
}

function getScaleForPeriod(period, customStartDate, customEndDate, referenceDate) {
  if (period === 'custom') {
    const bounds = getFinancialPeriodBounds('custom', customStartDate, customEndDate, referenceDate);
    if (Number.isFinite(bounds.startMs) && Number.isFinite(bounds.endMs)) {
      const days = Math.max(1, Math.round((bounds.endMs - bounds.startMs + 1) / (24 * 60 * 60 * 1000)));
      return Math.min(12, Math.max(1 / 30, days / 30));
    }
    return 1;
  }
  return PERIOD_HISTORICAL_BENCHMARKS[period]?.scaleFactor ?? 1;
}

export function calculateProfitLossStatement({
  baseAccounts = [],
  transactions = [],
  adjustments = [],
  accountOverrides = {},
  taxConfig = INITIAL_TAX_CONFIG,
  goodsReceipts = [],
  period = 'month',
  customStartDate = '',
  customEndDate = '',
  referenceDate = new Date(),
  outletId = 'OUTLET-001',
  isEmptySimulation = false,
}) {
  if (isEmptySimulation) {
    return {
      accounts: [],
      summary: {
        grossRevenue: 0,
        discountsAndReturns: 0,
        netRevenue: 0,
        posRevenue: 0,
        onlineRevenue: 0,
        completedOrdersCount: 0,
        voidedTransactionsCount: 0,
        totalCogs: 0,
        inventoryPurchasesTotal: 0,
        unusedStockValue: 0,
        grossProfit: 0,
        grossMarginPct: 0,
        totalOpex: 0,
        opexBreakdown: {
          payroll: 0,
          utilities: 0,
          rent: 0,
          transport: 0,
          maintenance: 0,
          marketing: 0,
          admin: 0,
          supplies: 0,
          other: 0,
        },
        totalCogsAndOpex: 0,
        costToRevenueRatioPct: 0,
        operatingProfitBeforeTax: 0,
        operatingMarginPct: 0,
        taxBaseAmount: 0,
        taxRatePct: Number(taxConfig?.ratePct ?? 10),
        estimatedTaxAmount: 0,
        netProfitAfterTax: 0,
        netProfitMarginPct: 0,
        shuAllocationsTotal: 0,
        revenueDeltaPct: null,
      },
    };
  }

  const bounds = getFinancialPeriodBounds(period, customStartDate, customEndDate, referenceDate);
  const scale = getScaleForPeriod(period, customStartDate, customEndDate, referenceDate);
  const isExactBaseMonth = period === 'month' || period === '30d';

  const scopedTransactions = transactions.filter((trx) => {
    if (outletId !== 'all' && trx.outletId && trx.outletId !== outletId) {
      return false;
    }
    const ts = getTransactionTimestampMs(trx);
    return ts >= bounds.startMs && ts <= bounds.endMs;
  });

  // Track deltas from user-entered transactions (!isDemoSeed) or voided seed transactions.
  const accountAmountDeltas = {};
  const accountCountDeltas = {};
  let voidedCount = 0;
  let voidedAmount = 0;

  for (const trx of scopedTransactions) {
    if (trx.status === 'cancelled') {
      voidedCount += 1;
      voidedAmount += Math.max(0, Math.round(Number(trx.amount) || 0));
      continue;
    }
    // Live entries recorded via Catat Transaksi (!isDemoSeed) add directly to the account balance.
    if (!trx.isDemoSeed) {
      const targetId = resolveAccountIdForLiveTransaction(trx);
      if (targetId) {
        const amt = Math.max(0, Math.round(Number(trx.amount) || 0));
        accountAmountDeltas[targetId] = (accountAmountDeltas[targetId] || 0) + amt;
        accountCountDeltas[targetId] = (accountCountDeltas[targetId] || 0) + 1;
      }
    }
  }

  // Apply auditable adjusting journal entries.
  for (const adj of adjustments) {
    if (adj.outletId && outletId !== 'all' && adj.outletId !== outletId) continue;
    const delta = adj.direction === 'decrease' ? -Math.abs(adj.amount) : Math.abs(adj.amount);
    accountAmountDeltas[adj.accountId] = (accountAmountDeltas[adj.accountId] || 0) + delta;
  }

  // First pass: compute Revenue, COGS, and OPEX amounts for each account.
  const workingAccounts = baseAccounts.map((acc) => {
    const override = accountOverrides[acc.id] || {};
    const baseScaled = isExactBaseMonth ? acc.amount : Math.round(acc.amount * scale);
    const liveDelta = accountAmountDeltas[acc.id] || 0;
    const computedAmount = Math.max(0, baseScaled + liveDelta);
    const baseFreq = isExactBaseMonth
      ? acc.frequencyCount
      : Math.max(1, Math.round(acc.frequencyCount * scale));
    const computedFreq = baseFreq + (accountCountDeltas[acc.id] || 0);

    return {
      ...acc,
      ...override,
      amount: computedAmount,
      frequencyCount: computedFreq,
      hasLiveDelta: liveDelta !== 0,
    };
  });

  // Aggregate totals across revenue, cogs, opex.
  let posRevenue = 0;
  let onlineRevenue = 0;
  let completedOrdersCount = 0;
  let totalCogs = 0;
  let totalOpex = 0;

  const opexBreakdown = {
    payroll: 0,
    utilities: 0,
    rent: 0,
    transport: 0,
    maintenance: 0,
    marketing: 0,
    admin: 0,
    supplies: 0,
    other: 0,
  };

  for (const acc of workingAccounts) {
    if (acc.categoryGroup === 'revenue') {
      if (acc.subType === 'pos_revenue') posRevenue += acc.amount;
      else onlineRevenue += acc.amount;
      completedOrdersCount += acc.frequencyCount;
    } else if (acc.categoryGroup === 'cogs') {
      totalCogs += acc.amount;
    } else if (acc.categoryGroup === 'opex') {
      totalOpex += acc.amount;
      const bucket = acc.opexBucket || 'other';
      opexBreakdown[bucket] = (opexBreakdown[bucket] || 0) + acc.amount;
    }
  }

  const netRevenue = posRevenue + onlineRevenue;
  const grossRevenue = netRevenue + voidedAmount;
  const discountsAndReturns = voidedAmount;
  const grossProfit = netRevenue - totalCogs;
  const grossMarginPct = safePercent(grossProfit, netRevenue, 1);

  const operatingProfitBeforeTax = grossProfit - totalOpex;
  const operatingMarginPct = safePercent(operatingProfitBeforeTax, netRevenue, 2);
  const totalCogsAndOpex = totalCogs + totalOpex;
  const costToRevenueRatioPct = safePercent(totalCogsAndOpex, netRevenue, 1);

  // Tax calculation driven by active Tax Configuration (never hardcoded universally).
  const taxRatePct = Math.max(0, Number(taxConfig?.ratePct ?? 10));
  const taxBaseAmount =
    taxConfig?.taxBaseMode === 'operating_profit'
      ? Math.max(0, operatingProfitBeforeTax)
      : netRevenue;
  const estimatedTaxAmount = Math.round((taxBaseAmount * taxRatePct) / 100);

  const netProfitAfterTax = operatingProfitBeforeTax - estimatedTaxAmount;
  const netProfitMarginPct = safePercent(netProfitAfterTax, netRevenue, 2);

  // Recompute tax & SHU accounts dynamically so everything reconciles to the exact Rupiah.
  const posShare = netRevenue > 0 ? posRevenue / netRevenue : 0.685;
  const taxPosAmount = Math.round(estimatedTaxAmount * posShare);
  const taxOnlineAmount = Math.max(0, estimatedTaxAmount - taxPosAmount);
  const shuReserveAmount = Math.max(0, Math.round(netProfitAfterTax * 0.3));
  const shuDistributionAmount = Math.max(0, Math.max(0, netProfitAfterTax) - shuReserveAmount);

  const finalAccounts = workingAccounts.map((acc) => {
    let finalAmount = acc.amount;
    let ratioPct = acc.ratioPct;
    let ratioSuffixId = acc.ratioSuffixId;
    let ratioSuffixEn = acc.ratioSuffixEn;
    let freqId = acc.frequencyLabelId;
    let freqEn = acc.frequencyLabelEn;

    if (acc.id === 'ACC-001') {
      ratioPct = safePercent(finalAmount, netRevenue, 1);
      ratioSuffixId = `${ratioPct.toFixed(1).replace('.', ',')}%`;
      ratioSuffixEn = `${ratioPct.toFixed(1)}%`;
      freqId = `${acc.frequencyCount} Transaksi`;
      freqEn = `${acc.frequencyCount} Transactions`;
    } else if (acc.id === 'ACC-002') {
      ratioPct = safePercent(finalAmount, netRevenue, 1);
      ratioSuffixId = `${ratioPct.toFixed(1).replace('.', ',')}%`;
      ratioSuffixEn = `${ratioPct.toFixed(1)}%`;
      freqId = `${acc.frequencyCount} Pesanan`;
      freqEn = `${acc.frequencyCount} Orders`;
    } else if (acc.categoryGroup === 'cogs') {
      ratioPct = safePercent(finalAmount, totalCogs, 1);
      ratioSuffixId = `${ratioPct.toFixed(1).replace('.', ',')}% dari HPP`;
      ratioSuffixEn = `${ratioPct.toFixed(1)}% of COGS`;
    } else if (acc.categoryGroup === 'opex') {
      ratioPct = safePercent(finalAmount, netRevenue, 1);
      ratioSuffixId = `${ratioPct.toFixed(1).replace('.', ',')}% dr Omzet`;
      ratioSuffixEn = `${ratioPct.toFixed(1)}% of Rev`;
    } else if (acc.id === 'ACC-015') {
      finalAmount = taxPosAmount + (accountAmountDeltas['ACC-015'] || 0);
      ratioPct = safePercent(posRevenue, netRevenue, 1);
      ratioSuffixId = `Tarif ${taxRatePct.toString().replace('.', ',')}% DPP`;
      ratioSuffixEn = `${taxRatePct}% Tax Rate`;
      freqId = `DPP Rp${Math.round(posRevenue / 100000) / 10}jt`;
      freqEn = `Base Rp${(posRevenue / 1000000).toFixed(1)}M`;
    } else if (acc.id === 'ACC-016') {
      finalAmount = taxOnlineAmount + (accountAmountDeltas['ACC-016'] || 0);
      ratioPct = safePercent(onlineRevenue, netRevenue, 1);
      ratioSuffixId = `Tarif ${taxRatePct.toString().replace('.', ',')}% DPP`;
      ratioSuffixEn = `${taxRatePct}% Tax Rate`;
      freqId = `DPP Rp${Math.round(onlineRevenue / 100000) / 10}jt`;
      freqEn = `Base Rp${(onlineRevenue / 1000000).toFixed(2)}M`;
    } else if (acc.id === 'ACC-017') {
      finalAmount = shuReserveAmount + (accountAmountDeltas['ACC-017'] || 0);
      ratioPct = 30.0;
    } else if (acc.id === 'ACC-018') {
      finalAmount = shuDistributionAmount + (accountAmountDeltas['ACC-018'] || 0);
      ratioPct = 70.0;
    }

    const signedDisplayAmount = acc.accountType === 'income' ? finalAmount : -finalAmount;

    return {
      ...acc,
      amount: finalAmount,
      signedAmount: signedDisplayAmount,
      debitAmount: acc.accountType === 'income' ? 0 : finalAmount,
      creditAmount: acc.accountType === 'income' ? finalAmount : 0,
      ratioPct,
      ratioSuffixId,
      ratioSuffixEn,
      frequencyLabelId: freqId,
      frequencyLabelEn: freqEn,
    };
  });

  // Inventory stock purchases vs actual production COGS separation.
  const liveReceiptPurchases = (goodsReceipts || []).reduce((sum, grn) => {
    if (grn.isDemoSeed) return sum;
    if (outletId !== 'all' && grn.outletId && grn.outletId !== outletId) {
      return sum;
    }
    const ts = Date.parse(grn.receivedAt || `${grn.receivedDate}T12:00:00+07:00`);
    if (Number.isFinite(ts) && (ts < bounds.startMs || ts > bounds.endMs)) {
      return sum;
    }
    return sum + Math.max(0, Math.round(Number(grn.totalAmount) || 0));
  }, 0);
  const inventoryPurchasesTotal =
    Math.round(131200000 * scale) + liveReceiptPurchases;
  const unusedStockValue = Math.max(0, inventoryPurchasesTotal - totalCogs);

  const benchmark = PERIOD_HISTORICAL_BENCHMARKS[period] || PERIOD_HISTORICAL_BENCHMARKS.month;
  const revenueDeltaPct = computeDeltaPercent(netRevenue, benchmark.previousRevenue);
  const operatingProfitDeltaPct = computeDeltaPercent(
    operatingProfitBeforeTax,
    benchmark.previousOperatingProfit,
  );

  return {
    accounts: finalAccounts,
    summary: {
      grossRevenue,
      discountsAndReturns,
      netRevenue,
      posRevenue,
      onlineRevenue,
      completedOrdersCount,
      voidedTransactionsCount: voidedCount,
      totalCogs,
      inventoryPurchasesTotal,
      unusedStockValue,
      grossProfit,
      grossMarginPct,
      totalOpex,
      opexBreakdown,
      totalCogsAndOpex,
      costToRevenueRatioPct,
      operatingProfitBeforeTax,
      operatingMarginPct,
      taxBaseAmount,
      taxRatePct,
      estimatedTaxAmount,
      netProfitAfterTax,
      netProfitMarginPct,
      shuAllocationsTotal: shuReserveAmount + shuDistributionAmount,
      shuReserveAmount,
      shuDistributionAmount,
      revenueDeltaPct,
      operatingProfitDeltaPct,
      weeklyTargetPct: benchmark.weeklyTargetPct,
      previousGrossProfit: benchmark.previousGrossProfit,
      previousNetProfit: benchmark.previousNetProfit,
    },
  };
}

export function buildCogsProductBreakdown({
  products = [],
  recipes = [],
  inventoryItems = [],
  periodScale = 1,
}) {
  const invMap = Object.fromEntries(inventoryItems.map((item) => [item.id, item]));
  const recipeByProduct = Object.fromEntries(recipes.map((r) => [r.productId, r]));

  return products
    .filter((p) => p.isActive !== false)
    .slice(0, 12)
    .map((product) => {
      const recipe = recipeByProduct[product.id];
      const unitCogs = recipe ? calculateRecipeHpp(recipe, invMap) : Number(product.hpp) || 0;
      const unitsSold = Math.max(1, Math.round((Number(product.monthlySold) || 0) * periodScale));
      const totalCogs = unitCogs * unitsSold;
      const ingredientNames = recipe?.ingredients?.length
        ? recipe.ingredients.map((i) => i.displayName).join(', ')
        : 'Resep standar dapur';

      return {
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        recipeName: recipe?.name || product.name,
        ingredientsSummary: ingredientNames,
        usageQuantityLabel: `${unitsSold} ${recipe?.yieldUnit || 'Porsi'}`,
        unitCost: unitCogs,
        unitsSold,
        totalCogs,
        sellingPrice: product.sellingPrice,
      };
    });
}
