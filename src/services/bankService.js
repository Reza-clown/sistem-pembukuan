import {
  INITIAL_BANK_MUTATIONS,
  PAYMENT_API_ENDPOINTS,
} from '../constants/paymentData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { toRupiahInt } from '../utils/paymentCalculator';

const BANK_MUTATIONS_KEY = 'pumpkinut_payment_bank_mutations_v1';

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

export function getBankMutations(accountId = null) {
  const stored = readJsonStorage(BANK_MUTATIONS_KEY, null);
  const list =
    Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_BANK_MUTATIONS;

  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(BANK_MUTATIONS_KEY, INITIAL_BANK_MUTATIONS);
  }

  const sorted = [...list].sort(
    (a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime(),
  );
  if (!accountId) return sorted;
  return sorted.filter((m) => m.accountId === accountId);
}

export function appendImportedMutations(accountId, parsedRows = [], actorName) {
  const existing = getBankMutations();
  const nowIso = getCurrentIsoNowWib();
  const created = parsedRows.map((row, idx) => ({
    id: `MUT-IMP-${Date.now().toString().slice(-6)}-${idx + 1}`,
    accountId,
    postedAt: row.postedAt,
    direction: row.direction,
    amount: toRupiahInt(row.amount),
    reference: row.reference || `CSV-${idx + 1}`,
    description: row.description || 'Mutasi impor statement CSV',
    source: 'csv_import',
    importedBy: actorName || 'Arif Yuridul Firdaus',
    importedAt: nowIso,
  }));

  const nextList = [...created, ...existing];
  writeJsonStorage(BANK_MUTATIONS_KEY, nextList);
  return {
    importedCount: created.length,
    mutations: getBankMutations(accountId),
    allMutations: nextList,
    endpoint: PAYMENT_API_ENDPOINTS.BANK_ACCOUNTS_MUTATIONS,
  };
}

export function appendSettlementMutation(settlement) {
  if (!settlement?.destinationAccountId || settlement.status !== 'success') {
    return null;
  }
  const existing = getBankMutations();
  const duplicate = existing.some(
    (m) =>
      m.accountId === settlement.destinationAccountId &&
      m.reference &&
      settlement.providerReference &&
      m.reference === settlement.providerReference,
  );
  if (duplicate) return null;

  const entry = {
    id: `MUT-SET-${Date.now().toString().slice(-6)}`,
    accountId: settlement.destinationAccountId,
    postedAt: settlement.executedAt || getCurrentIsoNowWib(),
    direction: 'credit',
    amount: toRupiahInt(settlement.netAmount),
    reference: settlement.providerReference || settlement.id,
    description: `PENCAIRAN ${settlement.sourceAccountName || settlement.providerName} (${settlement.id})`,
    source: settlement.mode === 'manual' ? 'manual_simulation' : 'auto_settlement_demo',
  };

  const nextList = [entry, ...existing];
  writeJsonStorage(BANK_MUTATIONS_KEY, nextList);
  return entry;
}

export function getBookVsStatementSnapshot(account, mutations = []) {
  const bookBalance = toRupiahInt(
    account?.balance?.bookBalance ?? account?.balance?.available ?? 0,
  );
  const statementBalance =
    account?.balance?.bankStatementBalance !== null &&
    account?.balance?.bankStatementBalance !== undefined
      ? toRupiahInt(account.balance.bankStatementBalance)
      : null;

  return {
    bookBalance,
    bankStatementBalance: statementBalance,
    statementSyncedAt:
      account?.balance?.statementSyncedAt || account?.lastSyncedAt || null,
    difference:
      statementBalance !== null ? statementBalance - bookBalance : null,
    mutationCount: mutations.length,
  };
}
