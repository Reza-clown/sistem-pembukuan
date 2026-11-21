import { FINANCIAL_API_ENDPOINTS } from '../constants/financialData';
import { calculateCashFlowStatement } from '../utils/cashFlowCalculator';
import { getGoodsReceipts } from './purchaseOrderService';
import { getActiveCashierShiftState } from './shiftService';
import { getRecentTransactions } from './transactionService';

export function getCashFlowReport({
  plSummary,
  taxPaidInPeriod = null,
  period = 'month',
  isEmptySimulation = false,
} = {}) {
  const transactions = getRecentTransactions();
  const goodsReceipts = getGoodsReceipts();
  const cashRegisterSummary = getActiveCashierShiftState(transactions);

  const scaleMap = {
    today: 1 / 30,
    '7d': 7 / 30,
    '30d': 1,
    month: 1,
    last_month: 213620000 / 245450000,
    quarter: 3,
    year: 12,
    custom: 1,
  };
  const periodScale = scaleMap[period] ?? 1;

  const statement = calculateCashFlowStatement({
    plSummary,
    transactions,
    goodsReceipts,
    cashRegisterSummary,
    taxPaidInPeriod,
    periodScale,
    isEmptySimulation,
  });

  return {
    endpoint: FINANCIAL_API_ENDPOINTS.CASH_FLOW,
    statement,
    cashRegisterSummary,
  };
}
