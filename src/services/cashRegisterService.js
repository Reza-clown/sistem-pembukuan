import {
  INITIAL_SHIFT_BASELINE,
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
} from '../constants/transactionData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import { dbState, emitDataSync } from '../lib/workspaceSync';

export const CASH_REGISTER_API_ENDPOINTS = {
  SUMMARY: '/api/v1/cash-register/summary',
  SHIFT: '/api/v1/cash-register/shift',
};

export function getShiftConfig() {
  const existing = dbState.cashRegisterShift;
  if (existing && typeof existing === 'object') {
    return existing;
  }
  return {
    id: 1,
    shiftId: INITIAL_SHIFT_BASELINE.shiftId,
    openingCashBalance: INITIAL_SHIFT_BASELINE.openingCashBalance,
    includePriorBaseline: true,
    drawerCode: 'Laci #01',
    history: [],
  };
}

export async function fetchCashRegisterData() {
  const client = requireSupabaseClient();
  const shiftRes = await client
    .from('cash_register_shifts')
    .select('*')
    .limit(1)
    .maybeSingle();

  if (shiftRes.error) {
    throw new Error(
      formatSupabaseError(
        shiftRes.error,
        'Gagal memuat data laci kasir dari database.',
        'Failed to load cash drawer data from database.',
      ),
    );
  }

  if (shiftRes.data) {
    const sr = shiftRes.data;
    dbState.cashRegisterShift = {
      id: sr.id ?? 1,
      shiftId: sr.shift_id,
      openingCashBalance: sr.opening_cash_balance != null ? Number(sr.opening_cash_balance) : null,
      includePriorBaseline: sr.include_prior_baseline !== false,
      cashierId: sr.cashier_id || null,
      cashierName: sr.cashier_name || null,
      drawerCode: sr.drawer_code || 'Laci #01',
      openedAt: sr.opened_at || null,
      openingNote: sr.opening_note || '',
      history: Array.isArray(sr.history) ? sr.history : [],
      updatedAt: sr.updated_at,
    };
  }

  emitDataSync('cashRegister');
  return {
    shiftConfig: getShiftConfig(),
  };
}

function persistShiftConfig(updated) {
  dbState.cashRegisterShift = updated;
  emitDataSync('cashRegister');
  if (!supabase || !dbState.activeUserId) return;
  void supabase.from('cash_register_shifts').upsert(
    {
      id: 1,
      shift_id: updated.shiftId || INITIAL_SHIFT_BASELINE.shiftId,
      opening_cash_balance: updated.openingCashBalance,
      include_prior_baseline: updated.includePriorBaseline !== false,
      cashier_id: updated.cashierId || null,
      cashier_name: updated.cashierName || null,
      drawer_code: updated.drawerCode || 'Laci #01',
      opened_at: updated.openedAt || null,
      opening_note: updated.openingNote || null,
      history: Array.isArray(updated.history) ? updated.history : [],
    },
    { onConflict: 'id' },
  );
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
  persistShiftConfig(updated);
  return updated;
}

export function updateShiftDefaults({ openingCashBalance } = {}) {
  const current = getShiftConfig();
  const next = { ...current };

  if (openingCashBalance !== undefined && openingCashBalance !== null) {
    next.openingCashBalance = Math.max(0, Math.round(Number(openingCashBalance) || 0));
  }

  persistShiftConfig(next);
  return next;
}

export function getCashRegisterSummary(
  transactions = [],
  shiftConfig = getShiftConfig(),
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

    const isCash = trx.paymentMethod === 'Tunai' || trx.paymentMethod === 'cash';
    if (isCash) {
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

  const drawerStatus = isShiftOpened ? 'active' : 'unopened';

  return {
    shiftId: shiftConfig.shiftId || OUTLET_CASHIER_SESSION.shiftId || 'KAS-HARIAN',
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
    drawerStatus,
  };
}
