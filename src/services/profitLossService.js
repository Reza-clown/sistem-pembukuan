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
import { getRecipes } from './recipeService';
import { getRecentTransactions } from './transactionService';

export function getProfitLossReport({
  period = 'month',
  customStartDate = '',
  customEndDate = '',
  referenceDate = new Date(),
  isEmptySimulation = false,
} = {}) {
  const baseAccounts = getBaseFinancialAccounts();
  const transactions = getRecentTransactions();
  const adjustments = getAdjustingJournals();
  const accountOverrides = getAccountOverrides();

  const plResult = calculateProfitLossStatement({
    baseAccounts,
    transactions,
    adjustments,
    accountOverrides,
    period,
    customStartDate,
    customEndDate,
    referenceDate,
    isEmptySimulation,
  });

  const products = getProducts();
  const recipes = getRecipes();
  const inventoryItems = getInventoryItems();
  const stockMovements = getStockMovements();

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
    adjustments,
    transactions,
  };
}

export function getAccountSourceTransactions(
  account,
  allTransactions = [],
  stockMovements = [],
  adjustments = [],
) {
  if (!account) {
    return {
      transactions: [],
      stockMovements: [],
      adjustments: [],
    };
  }

  const mappedCats = new Set(account.mappedCategories || []);
  const matchingTransactions = allTransactions.filter((trx) => {
    if (account.id === 'ACC-001' && trx.type === 'income') {
      return trx.channel !== 'Shopee' && trx.channel !== 'WhatsApp' && trx.paymentMethod !== 'ShopeePay/Transfer Shopee';
    }
    if (account.id === 'ACC-002' && trx.type === 'income') {
      return trx.channel === 'Shopee' || trx.channel === 'WhatsApp' || trx.paymentMethod === 'ShopeePay/Transfer Shopee' || trx.category === 'package_sales' || trx.category === 'online_sales';
    }
    if (mappedCats.size > 0 && mappedCats.has(trx.category)) {
      return true;
    }
    return false;
  });

  const mappedInv = new Set(account.mappedInventoryIds || []);
  const matchingMovements = stockMovements.filter(
    (mov) => mappedInv.has(mov.inventoryItemId) && (mov.type === 'production_out' || mov.type === 'out'),
  );

  const matchingAdjustments = adjustments.filter((adj) => adj.accountId === account.id);

  return {
    transactions: matchingTransactions,
    stockMovements: matchingMovements,
    adjustments: matchingAdjustments,
  };
}
