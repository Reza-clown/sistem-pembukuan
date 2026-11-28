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
import { toWibIsoString } from '../utils/transactionValidation';

export const CASH_REGISTER_API_ENDPOINTS = {
  SUMMARY: '/api/v1/cash-register/summary',
  SHIFT: '/api/v1/cash-register/shift',
  OPNAME: '/api/v1/cash-register/opname',
};

export function getShiftConfig() {
  const existing = dbState.cashRegisterShift;
  if (existing && typeof existing === 'object') {
    return existing;
  }
  return {
    outletId: dbState.activeOutletId || OUTLET_CASHIER_SESSION.outletId,
    shiftId: INITIAL_SHIFT_BASELINE.shiftId,
    openingCashBalance: INITIAL_SHIFT_BASELINE.openingCashBalance,
    includePriorBaseline: true,
    shiftCloseTime: INITIAL_SHIFT_BASELINE.shiftCloseTime,
    drawerCode: 'Laci #01',
    history: [],
  };
}

export async function fetchCashRegisterData() {
  const client = requireSupabaseClient();
  const outletId = dbState.activeOutletId || OUTLET_CASHIER_SESSION.outletId;
  const [shiftRes, opnameRes] = await Promise.all([
    client.from('cash_register_shifts').select('*').eq('outlet_id', outletId).maybeSingle(),
    client.from('cash_opname_records').select('*').order('recorded_at', { ascending: false }).limit(100),
  ]);

  const err = shiftRes.error || opnameRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat data laci kasir & opname dari database.',
        'Failed to load cash drawer & opname data from database.',
      ),
    );
  }

  if (shiftRes.data) {
    const sr = shiftRes.data;
    dbState.cashRegisterShift = {
      outletId: sr.outlet_id,
      shiftId: sr.shift_id,
      openingCashBalance: sr.opening_cash_balance != null ? Number(sr.opening_cash_balance) : null,
      includePriorBaseline: sr.include_prior_baseline !== false,
      shiftCloseTime: sr.shift_close_time || '21:00',
      cashierId: sr.cashier_id || null,
      cashierName: sr.cashier_name || null,
      drawerCode: sr.drawer_code || 'Laci #01',
      shiftScheduleLabel: sr.shift_schedule_label || null,
      openedAt: sr.opened_at || null,
      openingNote: sr.opening_note || '',
      history: Array.isArray(sr.history) ? sr.history : [],
      updatedAt: sr.updated_at,
    };
  }

  dbState.cashOpnameRecords = (opnameRes.data || []).map((row) => ({
    id: row.id,
    outletId: row.outlet_id,
    cashierId: row.cashier_id,
    cashierName: row.cashier_name,
    systemBalance: Number(row.system_balance || 0),
    countedAmount: Number(row.counted_amount || 0),
    difference: Number(row.difference || 0),
    status: row.status,
    notes: row.notes || '',
    recordedAt: row.recorded_at,
  }));

  emitDataSync('cashRegister');
  return {
    shiftConfig: getShiftConfig(),
    latestOpname: getLatestOpnameRecord(),
  };
}

function persistShiftConfig(updated) {
  dbState.cashRegisterShift = updated;
  emitDataSync('cashRegister');
  if (!supabase || !dbState.activeUserId) return;
  const outletId = updated.outletId || dbState.activeOutletId || OUTLET_CASHIER_SESSION.outletId;
  void supabase.from('cash_register_shifts').upsert(
    {
      outlet_id: outletId,
      shift_id: updated.shiftId || INITIAL_SHIFT_BASELINE.shiftId,
      opening_cash_balance: updated.openingCashBalance,
      include_prior_baseline: updated.includePriorBaseline !== false,
      shift_close_time: updated.shiftCloseTime || '21:00',
      cashier_id: updated.cashierId || null,
      cashier_name: updated.cashierName || null,
      drawer_code: updated.drawerCode || 'Laci #01',
      shift_schedule_label: updated.shiftScheduleLabel || null,
      opened_at: updated.openedAt || null,
      opening_note: updated.openingNote || null,
      history: Array.isArray(updated.history) ? updated.history : [],
    },
    { onConflict: 'outlet_id' },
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

export function updateShiftDefaults({ openingCashBalance, shiftCloseTime } = {}) {
  const current = getShiftConfig();
  const next = { ...current };

  if (openingCashBalance !== undefined && openingCashBalance !== null) {
    next.openingCashBalance = Math.max(0, Math.round(Number(openingCashBalance) || 0));
  }
  if (typeof shiftCloseTime === 'string' && /^\d{2}:\d{2}$/.test(shiftCloseTime.trim())) {
    next.shiftCloseTime = shiftCloseTime.trim();
  }

  persistShiftConfig(next);
  return next;
}

export function getLatestOpnameRecord() {
  const list = Array.isArray(dbState.cashOpnameRecords)
    ? dbState.cashOpnameRecords
    : [];
  if (list.length === 0) return null;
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
  const client = requireSupabaseClient();
  const physicalCount = Math.max(0, Math.round(Number(countedAmount) || 0));
  const systemCash = Math.round(Number(systemBalance) || 0);
  const difference = physicalCount - systemCash;

  let status = 'matched';
  if (difference > 0) status = 'surplus';
  if (difference < 0) status = 'deficit';

  const outletId = dbState.activeOutletId || OUTLET_CASHIER_SESSION.outletId;
  const cashierId = dbState.profile?.staff_id || OUTLET_CASHIER_SESSION.cashierId;
  const cashierName = dbState.profile?.full_name || OUTLET_CASHIER_SESSION.cashierName;

  const draft = {
    id: `OPN-${Date.now()}`,
    outlet_id: outletId,
    cashier_id: cashierId,
    cashier_name: cashierName,
    system_balance: systemCash,
    counted_amount: physicalCount,
    difference,
    status,
    notes: String(notes ?? '').trim() || null,
    recorded_at: toWibIsoString(),
  };

  const { data, error } = await client
    .from('cash_opname_records')
    .insert(draft)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan hasil cash opname ke database.',
        'Failed to save cash opname record to database.',
      ),
    );
  }

  const record = {
    id: data.id,
    outletId: data.outlet_id,
    cashierId: data.cashier_id,
    cashierName: data.cashier_name,
    systemBalance: Number(data.system_balance || 0),
    countedAmount: Number(data.counted_amount || 0),
    difference: Number(data.difference || 0),
    status: data.status,
    notes: data.notes || '',
    recordedAt: data.recorded_at,
  };

  dbState.cashOpnameRecords = [record, ...(dbState.cashOpnameRecords || [])];
  emitDataSync('cashRegister');

  return {
    opname: record,
    endpoint: CASH_REGISTER_API_ENDPOINTS.OPNAME,
  };
}
