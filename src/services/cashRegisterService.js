import {
  INITIAL_SHIFT_BASELINE,
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
} from '../constants/transactionData';
import { toWibIsoString } from '../utils/transactionValidation';

export const CASH_REGISTER_API_ENDPOINTS = {
  SUMMARY: '/api/v1/cash-register/summary',
  SHIFT: '/api/v1/cash-register/shift',
  OPNAME: '/api/v1/cash-register/opname',
};

const SHIFT_CONFIG_STORAGE_KEY = 'pumpkinut_pos_shift_config_v1';
const OPNAME_AUDIT_STORAGE_KEY = 'pumpkinut_pos_opname_audit_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private browsing mode.
  }
}

export function getShiftConfig() {
  const stored = readJsonStorage(SHIFT_CONFIG_STORAGE_KEY, null);
  if (!stored || typeof stored !== 'object') {
    const defaults = {
      shiftId: INITIAL_SHIFT_BASELINE.shiftId,
      openingCashBalance: INITIAL_SHIFT_BASELINE.openingCashBalance,
      includePriorBaseline: true,
      shiftCloseTime: INITIAL_SHIFT_BASELINE.shiftCloseTime,
    };
    writeJsonStorage(SHIFT_CONFIG_STORAGE_KEY, defaults);
    return defaults;
  }
  return stored;
}

export function updateOpeningCashBalance(amountOrNull) {
  const current = getShiftConfig();
  const nextOpening =
    amountOrNull === null || amountOrNull === undefined
      ? null
      : Math.max(0, Math.round(Number(amountOrNull) || 0));

  const updated = {
    ...current,
    openingCashBalance: nextOpening,
  };
  writeJsonStorage(SHIFT_CONFIG_STORAGE_KEY, updated);
  return updated;
}

export function updateShiftDefaults({ openingCashBalance, shiftCloseTime } = {}) {
  const current = getShiftConfig();
  const next = { ...current };

  if (openingCashBalance !== undefined && openingCashBalance !== null) {
    next.openingCashBalance = Math.max(0, Math.round(Number(openingCashBalance) || 0));
  }
  if (typeof shiftCloseTime === 'string' && /^\d{2}:\d{2}$/.test(shiftCloseTime.trim())) {
    next.shiftCloseTime = shiftCloseTime.trim();
  }

  writeJsonStorage(SHIFT_CONFIG_STORAGE_KEY, next);
  return next;
}

export function getLatestOpnameRecord() {
  const list = readJsonStorage(OPNAME_AUDIT_STORAGE_KEY, []);
  if (!Array.isArray(list) || list.length === 0) return null;
  return list[0];
}

export function getCashRegisterSummary(
  transactions = [],
  shiftConfig = getShiftConfig(),
  latestOpname = getLatestOpnameRecord(),
) {
  const useBaseline = shiftConfig.includePriorBaseline !== false;

  let cashIncomeTotal = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorCashIncome
    : 0;
  let cashIncomeCount = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorCashIncomeCount
    : 0;
  let cashExpenseTotal = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorCashExpense
    : 0;
  let cashExpenseCount = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorCashExpenseCount
    : 0;

  let nonCashIncomeTotal = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorNonCashIncome
    : 0;
  let nonCashIncomeCount = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorNonCashIncomeCount
    : 0;
  let nonCashExpenseTotal = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorNonCashExpense
    : 0;
  let nonCashExpenseCount = useBaseline
    ? INITIAL_SHIFT_BASELINE.priorNonCashExpenseCount
    : 0;

  const accountTotals = {};
  for (const acc of NON_CASH_ACCOUNTS) {
    accountTotals[acc.id] = {
      ...acc,
      netTotal: 0,
      incomeTotal: 0,
      expenseTotal: 0,
      count: 0,
    };
  }

  for (const trx of transactions) {
    if (trx.status === 'cancelled' || trx.excludeFromShiftDrawer) continue;
    const amount = Math.max(0, Math.round(Number(trx.amount) || 0));

    // Only physical cash transactions alter the physical cashier drawer balance.
    if (trx.paymentMethod === 'cash') {
      if (trx.type === 'income') {
        cashIncomeTotal += amount;
        cashIncomeCount += 1;
      } else {
        cashExpenseTotal += amount;
        cashExpenseCount += 1;
      }
    } else {
      if (trx.type === 'income') {
        nonCashIncomeTotal += amount;
        nonCashIncomeCount += 1;
      } else {
        nonCashExpenseTotal += amount;
        nonCashExpenseCount += 1;
      }

      if (trx.paymentAccountId && accountTotals[trx.paymentAccountId]) {
        const target = accountTotals[trx.paymentAccountId];
        target.count += 1;
        if (trx.type === 'income') {
          target.incomeTotal += amount;
          target.netTotal += amount;
        } else {
          target.expenseTotal += amount;
          target.netTotal -= amount;
        }
      }
    }
  }

  const isShiftOpened =
    shiftConfig.openingCashBalance !== null &&
    shiftConfig.openingCashBalance !== undefined;
  const openingCashBalance = isShiftOpened
    ? Math.max(0, Math.round(Number(shiftConfig.openingCashBalance) || 0))
    : 0;

  const physicalCashBalance = isShiftOpened
    ? openingCashBalance + cashIncomeTotal - cashExpenseTotal
    : null;

  const totalTransactionCount =
    cashIncomeCount +
    cashExpenseCount +
    nonCashIncomeCount +
    nonCashExpenseCount;

  let shiftStatus = 'balanced';
  if (!isShiftOpened) {
    shiftStatus = 'unopened';
  } else if (latestOpname && latestOpname.difference !== 0) {
    shiftStatus = 'variance';
  }

  return {
    shiftId: shiftConfig.shiftId,
    shiftCloseTime:
      shiftConfig.shiftCloseTime || OUTLET_CASHIER_SESSION.shiftCloseTime,
    isShiftOpened,
    openingCashBalance: isShiftOpened ? openingCashBalance : null,
    physicalCashBalance,
    cashIncomeTotal,
    cashIncomeCount,
    cashExpenseTotal,
    cashExpenseCount,
    nonCashIncomeTotal,
    nonCashIncomeCount,
    nonCashExpenseTotal,
    nonCashExpenseCount,
    totalTransactionCount,
    accountBreakdown: Object.values(accountTotals),
    shiftStatus,
    latestOpname,
  };
}

export async function submitCashOpname({
  countedAmount,
  systemBalance,
  notes = '',
}) {
  await new Promise((resolve) => setTimeout(resolve, 250));

  const physicalCount = Math.max(0, Math.round(Number(countedAmount) || 0));
  const systemCash = Math.round(Number(systemBalance) || 0);
  const difference = physicalCount - systemCash;

  let status = 'matched';
  if (difference > 0) status = 'surplus';
  if (difference < 0) status = 'deficit';

  const record = {
    id: `OPN-${Date.now()}`,
    outletId: OUTLET_CASHIER_SESSION.outletId,
    cashierId: OUTLET_CASHIER_SESSION.cashierId,
    cashierName: OUTLET_CASHIER_SESSION.cashierName,
    systemBalance: systemCash,
    countedAmount: physicalCount,
    difference,
    status,
    notes: String(notes ?? '').trim(),
    recordedAt: toWibIsoString(),
  };

  const existing = readJsonStorage(OPNAME_AUDIT_STORAGE_KEY, []);
  const nextList = [record, ...(Array.isArray(existing) ? existing : [])];
  writeJsonStorage(OPNAME_AUDIT_STORAGE_KEY, nextList);

  return {
    opname: record,
    endpoint: CASH_REGISTER_API_ENDPOINTS.OPNAME,
  };
}
