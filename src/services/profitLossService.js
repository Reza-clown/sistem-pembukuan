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

  const targetCategory = String(account.categoryName || account.nameId || '')
    .trim()
    .toLowerCase();
  const mappedCats = new Set(
    (account.mappedCategories || []).map((c) => String(c || '').trim().toLowerCase()),
  );
  const matchingTransactions = allTransactions.filter((trx) => {
    if (trx.status === 'cancelled') return false;
    if (account.accountType === 'income' && trx.type !== 'income') return false;
    if (account.accountType === 'expense' && trx.type !== 'expense') return false;
    const trxCat = String(trx.category || '').trim().toLowerCase();
    if (targetCategory && trxCat === targetCategory) return true;
    if (mappedCats.size > 0 && mappedCats.has(trxCat)) return true;
    return false;
  });

  const matchingAdjustments = adjustments.filter((adj) => adj.accountId === account.id);

  return {
    transactions: matchingTransactions,
    stockMovements: [],
    adjustments: matchingAdjustments,
  };
}
