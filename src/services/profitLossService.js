import { FINANCIAL_API_ENDPOINTS } from '../constants/financialData';
import {
  buildCogsProductBreakdown,
  calculateProfitLossStatement,
} from '../utils/profitLossCalculator';
import {
  getAccountOverrides,
  getAdjustingJournals,
  getBaseFinancialAccounts,
} from './financialService';
import { getInventoryItems, getStockMovements } from './inventoryService';
import { getProducts } from './productService';
import {
  getGoodsReceipts,
  getSupplierPurchaseFinanceSummary,
} from './purchaseOrderService';
import { getRecipes } from './recipeService';
import { getTaxConfig } from './taxService';
import { getRecentTransactions } from './transactionService';

export function getProfitLossReport({
  period = 'month',
  customStartDate = '',
  customEndDate = '',
  outletId = 'OUTLET-001',
  referenceDate = new Date(),
  isEmptySimulation = false,
} = {}) {
  const baseAccounts = getBaseFinancialAccounts();
  const transactions = getRecentTransactions();
  const adjustments = getAdjustingJournals();
  const accountOverrides = getAccountOverrides();
  const taxConfig = getTaxConfig();
  const goodsReceipts = getGoodsReceipts();

  const plResult = calculateProfitLossStatement({
    baseAccounts,
    transactions,
    adjustments,
    accountOverrides,
    taxConfig,
    goodsReceipts,
    period,
    customStartDate,
    customEndDate,
    referenceDate,
    outletId,
    isEmptySimulation,
  });

  const products = getProducts();
  const recipes = getRecipes();
  const inventoryItems = getInventoryItems();
  const stockMovements = getStockMovements();
  const supplierPurchaseSummary = isEmptySimulation
    ? {
        totalSuppliers: 0,
        activeSuppliers: 0,
        totalPoCount: 0,
        activePoCount: 0,
        totalPurchaseValue: 0,
        totalReceivedValue: 0,
        liveReceivedValue: 0,
        receiptCount: 0,
      }
    : getSupplierPurchaseFinanceSummary();

  const periodScale =
    plResult.summary.netRevenue > 0
      ? plResult.summary.netRevenue / 245450000
      : 0;

  const cogsBreakdown = isEmptySimulation
    ? []
    : buildCogsProductBreakdown({
        products,
        recipes,
        inventoryItems,
        periodScale: periodScale || 1,
      });

  return {
    endpoint: FINANCIAL_API_ENDPOINTS.PROFIT_LOSS,
    accounts: plResult.accounts,
    summary: plResult.summary,
    cogsBreakdown,
    stockMovements,
    goodsReceipts,
    supplierPurchaseSummary,
    adjustments,
    transactions,
  };
}

export function getAccountSourceTransactions(
  account,
  allTransactions = [],
  stockMovements = [],
  adjustments = [],
  goodsReceipts = [],
) {
  if (!account) {
    return {
      transactions: [],
      stockMovements: [],
      adjustments: [],
      goodsReceipts: [],
    };
  }

  const mappedCats = new Set(account.mappedCategories || []);
  const matchingTransactions = allTransactions.filter((trx) => {
    if (mappedCats.size > 0 && mappedCats.has(trx.category)) {
      return true;
    }
    if (account.id === 'ACC-001' && trx.type === 'income' && !mappedCats.has(trx.category)) {
      return trx.category !== 'package_sales' && trx.category !== 'online_sales';
    }
    return false;
  });

  const mappedInv = new Set(account.mappedInventoryIds || []);
  const matchingMovements = stockMovements.filter(
    (mov) => mappedInv.has(mov.inventoryItemId) && (mov.type === 'production_out' || mov.type === 'out'),
  );

  const matchingReceipts = (goodsReceipts || []).filter((grn) =>
    (grn.items || []).some((line) => mappedInv.has(line.inventoryItemId)),
  );

  const matchingAdjustments = adjustments.filter((adj) => adj.accountId === account.id);

  return {
    transactions: matchingTransactions,
    stockMovements: matchingMovements,
    goodsReceipts: matchingReceipts,
    adjustments: matchingAdjustments,
  };
}
