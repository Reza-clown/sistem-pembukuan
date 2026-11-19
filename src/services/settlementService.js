import {
  INITIAL_SETTLEMENTS,
  INITIAL_SETTLEMENT_CONFIG,
  PAYMENT_API_ENDPOINTS,
} from '../constants/paymentData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { calculateNetSettlement, toRupiahInt } from '../utils/paymentCalculator';
import {
  SETTLEMENT_TIMEZONE,
  isDigitalChannel,
  isValidExecutionTime,
  isVerifiedDestination,
  validateWithdrawalRequest,
} from '../utils/settlementCalculator';
import { appendSettlementMutation } from './bankService';
import {
  getPaymentAccounts,
  getPaymentTransactions,
  savePaymentAccounts,
  savePaymentTransactions,
} from './paymentService';
import { assertPermission, getStaffEffectivePermissions } from './permissionService';

const SETTLEMENT_CONFIG_KEY = 'pumpkinut_settlement_config_v1';
const SETTLEMENTS_LIST_KEY = 'pumpkinut_settlements_list_v1';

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
    // Ignore storage quota errors.
  }
}

export function getSettlementConfig() {
  const stored = readJsonStorage(SETTLEMENT_CONFIG_KEY, null);
  if (!stored || typeof stored !== 'object') {
    writeJsonStorage(SETTLEMENT_CONFIG_KEY, INITIAL_SETTLEMENT_CONFIG);
    return INITIAL_SETTLEMENT_CONFIG;
  }
  return { ...INITIAL_SETTLEMENT_CONFIG, ...stored };
}

export function getSettlements() {
  const stored = readJsonStorage(SETTLEMENTS_LIST_KEY, null);
  const list =
    Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_SETTLEMENTS;

  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(SETTLEMENTS_LIST_KEY, INITIAL_SETTLEMENTS);
  }

  return [...list].sort(
    (a, b) =>
      new Date(b.executedAt || b.scheduledAt).getTime() -
      new Date(a.executedAt || a.scheduledAt).getTime(),
  );
}

export async function updateSettlementConfig(patch = {}, actorStaff) {
  assertPermission(actorStaff, 'financial_access', 'OUTLET-001');
  await new Promise((resolve) => setTimeout(resolve, 180));

  const current = getSettlementConfig();
  const accounts = getPaymentAccounts();
  const nextDestId = patch.destinationAccountId ?? current.destinationAccountId;
  const destAcc = accounts.find((a) => a.id === nextDestId);

  if (!isVerifiedDestination(destAcc)) {
    throw new Error(
      'Rekening tujuan settlement harus merupakan rekening bank bisnis aktif yang sudah terverifikasi.',
    );
  }

  const nextTime = patch.executionTime ?? current.executionTime;
  if (!isValidExecutionTime(nextTime)) {
    throw new Error('Format waktu eksekusi harus HH:MM (contoh: 23:00 WIB).');
  }

  const nextMin =
    patch.minBalance !== undefined
      ? Math.max(0, toRupiahInt(patch.minBalance))
      : current.minBalance;

  const updated = {
    ...current,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    destinationAccountId: nextDestId,
    executionTime: nextTime,
    timezone: SETTLEMENT_TIMEZONE,
    minBalance: nextMin,
    updatedAt: getCurrentIsoNowWib(),
    updatedBy: actorStaff?.name || 'Arif Yuridul Firdaus',
  };

  writeJsonStorage(SETTLEMENT_CONFIG_KEY, updated);
  return {
    config: updated,
    endpoint: PAYMENT_API_ENDPOINTS.SETTLEMENTS_CONFIG,
  };
}

export async function executeManualSettlement(request = {}, actorStaff) {
  assertPermission(actorStaff, 'financial_access', 'OUTLET-001');
  assertPermission(actorStaff, 'approve', 'OUTLET-001');

  await new Promise((resolve) => setTimeout(resolve, 320));

  const accounts = getPaymentAccounts();
  const settlements = getSettlements();
  const source = accounts.find((a) => a.id === request.sourceAccountId);
  const destination = accounts.find((a) => a.id === request.destinationAccountId);
  const idempotencyKey = String(request.idempotencyKey ?? '').trim();

  if (!idempotencyKey) {
    throw new Error('Idempotency key wajib disertakan untuk mencegah duplikasi penarikan.');
  }

  // Idempotent return if the same request key was already submitted.
  const existingWithKey = settlements.find((s) => s.idempotencyKey === idempotencyKey);
  if (existingWithKey) {
    return {
      duplicatePrevented: true,
      settlement: existingWithKey,
      settlements,
      accounts,
      endpoint: PAYMENT_API_ENDPOINTS.SETTLEMENTS_MANUAL,
    };
  }

  const hasInFlight = settlements.some(
    (s) =>
      s.sourceAccountId === request.sourceAccountId &&
      ['processing', 'unknown'].includes(s.status),
  );

  const perms = getStaffEffectivePermissions(actorStaff);
  const validationErrors = validateWithdrawalRequest({
    amount: request.amount,
    source,
    destination,
    canWithdraw: Boolean(perms.financial_access && perms.approve),
    hasInFlightRequest: hasInFlight,
    lang: request.lang || 'ID',
  });

  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const gross = toRupiahInt(request.amount);
  const fee = Math.max(0, toRupiahInt(source.withdrawal?.fee));
  const net = calculateNetSettlement(gross, 0, fee);
  const nowIso = getCurrentIsoNowWib();
  const settlementId = `SET-MAN-${Date.now().toString().slice(-6)}`;

  // Handle simulated provider timeout safely without blindly retrying transfer.
  if (request.simulateTimeout) {
    const timedOutRecord = {
      id: settlementId,
      outletId: 'OUTLET-001',
      provider: source.provider,
      providerName: source.providerName,
      sourceAccountId: source.id,
      sourceAccountName: source.accountName,
      destinationAccountId: destination.id,
      destinationAccountName: destination.accountName,
      destinationMasked: destination.maskedAccountNumber,
      grossAmount: gross,
      mdrAmount: 0,
      otherFees: fee,
      netAmount: net,
      scheduledAt: nowIso,
      executedAt: null,
      status: 'unknown',
      mode: 'manual',
      providerReference: null,
      idempotencyKey,
      noteId:
        'Timeout dari gateway (Simulasi). Saldo ditahan di status diproses; periksa status sebelum mengulang.',
      noteEn:
        'Gateway timeout (Simulation). Funds held in processing; check status before retrying.',
    };

    const nextSettlements = [timedOutRecord, ...settlements];
    writeJsonStorage(SETTLEMENTS_LIST_KEY, nextSettlements);

    const nextAccounts = accounts.map((acc) => {
      if (acc.id !== source.id || !isDigitalChannel(acc)) return acc;
      return {
        ...acc,
        balance: {
          ...acc.balance,
          available: Math.max(0, toRupiahInt(acc.balance.available) - gross),
          processing: toRupiahInt(acc.balance.processing) + gross,
        },
        lastSyncedAt: nowIso,
      };
    });
    savePaymentAccounts(nextAccounts);

    return {
      timedOut: true,
      settlement: timedOutRecord,
      settlements: nextSettlements,
      accounts: nextAccounts,
      endpoint: PAYMENT_API_ENDPOINTS.SETTLEMENTS_MANUAL,
    };
  }

  const providerRef = `SIM-TRF-${Date.now().toString().slice(-6)}`;
  const completedRecord = {
    id: settlementId,
    outletId: 'OUTLET-001',
    provider: source.provider,
    providerName: source.providerName,
    sourceAccountId: source.id,
    sourceAccountName: source.accountName,
    destinationAccountId: destination.id,
    destinationAccountName: destination.accountName,
    destinationMasked: destination.maskedAccountNumber,
    grossAmount: gross,
    mdrAmount: 0,
    otherFees: fee,
    netAmount: net,
    scheduledAt: nowIso,
    executedAt: nowIso,
    status: 'success',
    mode: 'manual',
    providerReference: providerRef,
    idempotencyKey,
    noteId: 'Penarikan manual (Mode Simulasi/Demo) dicatat dengan idempotency key.',
    noteEn: 'Manual withdrawal (Simulation/Demo Mode) logged with idempotency key.',
  };

  const nextSettlements = [completedRecord, ...settlements];
  writeJsonStorage(SETTLEMENTS_LIST_KEY, nextSettlements);

  const nextAccounts = accounts.map((acc) => {
    if (acc.id === source.id) {
      const nextAvail = Math.max(0, toRupiahInt(acc.balance.available) - gross);
      return {
        ...acc,
        balance: {
          ...acc.balance,
          available: nextAvail,
          lastRecordedBalance:
            nextAvail +
            toRupiahInt(acc.balance.pending) +
            toRupiahInt(acc.balance.processing),
        },
        lastSyncedAt: nowIso,
      };
    }
    if (acc.id === destination.id) {
      const nextAvail = toRupiahInt(acc.balance.available) + net;
      return {
        ...acc,
        balance: {
          ...acc.balance,
          available: nextAvail,
          lastRecordedBalance: nextAvail,
          bookBalance: toRupiahInt(acc.balance.bookBalance ?? acc.balance.available) + net,
        },
        lastSyncedAt: nowIso,
      };
    }
    return acc;
  });
  savePaymentAccounts(nextAccounts);

  appendSettlementMutation(completedRecord);

  const txEntry = {
    id: `PAYTX-SET-${Date.now().toString().slice(-6)}`,
    outletId: 'OUTLET-001',
    paymentAccountId: source.id,
    destinationAccountId: destination.id,
    internalTransactionId: settlementId,
    settlementId,
    titleId: `Penarikan Manual (Demo) - ${source.accountName} ke ${destination.accountName}`,
    titleEn: `Manual Withdrawal (Demo) - ${source.accountName} to ${destination.accountName}`,
    channelLabelId: `Rekening ${destination.maskedAccountNumber}`,
    channelLabelEn: `Account ${destination.maskedAccountNumber}`,
    provider: source.provider,
    providerName: source.providerName,
    providerReference: providerRef,
    bankReference: providerRef,
    direction: 'settlement',
    category: 'settlement',
    paymentMethod: 'settlement',
    grossAmount: gross,
    mdrAmount: 0,
    otherFee: fee,
    feeBreakdown: {
      mdrQris: 0,
      transferFee: fee,
      settlementFee: 0,
      gatewayFee: 0,
      feeRefund: 0,
    },
    netAmount: net,
    feeType: fee > 0 ? 'transfer_fee' : 'none',
    feeSource: 'provider_report',
    rateLabel: fee > 0 ? `Biaya Rp${fee}` : 'Bebas Biaya (Simulasi)',
    status: 'settled',
    statusLabelId: 'Simulasi Sukses',
    statusLabelEn: 'Demo Succeeded',
    paidAt: nowIso,
    settledAt: nowIso,
    syncedAt: nowIso,
    isDemoSeed: false,
    showInRecentFeed: true,
  };
  const currentTx = getPaymentTransactions();
  savePaymentTransactions([txEntry, ...currentTx]);

  return {
    timedOut: false,
    settlement: completedRecord,
    settlements: nextSettlements,
    accounts: nextAccounts,
    transactions: [txEntry, ...currentTx],
    endpoint: PAYMENT_API_ENDPOINTS.SETTLEMENTS_MANUAL,
  };
}

export async function checkTimedOutSettlementStatus(settlementId) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const settlements = getSettlements();
  const target = settlements.find((s) => s.id === settlementId);
  if (!target) {
    throw new Error('Data settlement tidak ditemukan.');
  }
  if (target.status !== 'unknown' && target.status !== 'processing') {
    return { settlement: target, settlements, accounts: getPaymentAccounts() };
  }

  const nowIso = getCurrentIsoNowWib();
  const providerRef = `SIM-REC-${Date.now().toString().slice(-6)}`;
  const resolved = {
    ...target,
    status: 'success',
    executedAt: nowIso,
    providerReference: providerRef,
    noteId: 'Status timeout terkonfirmasi berhasil oleh pengecekan provider (Simulasi).',
    noteEn: 'Timed-out settlement confirmed succeeded via provider status check (Simulation).',
  };

  const nextSettlements = settlements.map((s) =>
    s.id === settlementId ? resolved : s,
  );
  writeJsonStorage(SETTLEMENTS_LIST_KEY, nextSettlements);

  const accounts = getPaymentAccounts();
  const nextAccounts = accounts.map((acc) => {
    if (acc.id === target.sourceAccountId) {
      return {
        ...acc,
        balance: {
          ...acc.balance,
          processing: Math.max(
            0,
            toRupiahInt(acc.balance.processing) - toRupiahInt(target.grossAmount),
          ),
        },
        lastSyncedAt: nowIso,
      };
    }
    if (acc.id === target.destinationAccountId) {
      const nextAvail = toRupiahInt(acc.balance.available) + toRupiahInt(target.netAmount);
      return {
        ...acc,
        balance: {
          ...acc.balance,
          available: nextAvail,
          lastRecordedBalance: nextAvail,
          bookBalance:
            toRupiahInt(acc.balance.bookBalance ?? acc.balance.available) +
            toRupiahInt(target.netAmount),
        },
        lastSyncedAt: nowIso,
      };
    }
    return acc;
  });
  savePaymentAccounts(nextAccounts);
  appendSettlementMutation(resolved);

  return {
    settlement: resolved,
    settlements: nextSettlements,
    accounts: nextAccounts,
    endpoint: PAYMENT_API_ENDPOINTS.SETTLEMENTS_DETAIL,
  };
}
