import { PAYMENT_API_ENDPOINTS } from '../constants/paymentData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { toRupiahInt } from '../utils/paymentCalculator';
import {
  matchBankMutations,
  parseStatementCsv,
  summarizeReconciliation,
} from '../utils/reconciliationCalculator';
import { appendImportedMutations, getBankMutations } from './bankService';
import { getPaymentAccounts, savePaymentAccounts } from './paymentService';
import { getSettlements } from './settlementService';

const RECONCILIATION_STORAGE_KEY = 'pumpkinut_payment_reconciliation_v1';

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

function getAllSavedReconciliation() {
  const stored = readJsonStorage(RECONCILIATION_STORAGE_KEY, {});
  return stored && typeof stored === 'object' ? stored : {};
}

export function getReconciliationForAccount(accountId, transactions = []) {
  const accounts = getPaymentAccounts();
  const account = accounts.find((a) => a.id === accountId);
  const mutations = getBankMutations(accountId);
  const settlements = getSettlements();
  const savedByAccount = getAllSavedReconciliation();
  const existing = Array.isArray(savedByAccount[accountId])
    ? savedByAccount[accountId]
    : [];

  const { results, candidates } = matchBankMutations({
    account,
    mutations,
    settlements,
    transactions,
    existingResults: existing,
    nowIso: getCurrentIsoNowWib(),
  });

  if (!savedByAccount[accountId]) {
    writeJsonStorage(RECONCILIATION_STORAGE_KEY, {
      ...savedByAccount,
      [accountId]: results,
    });
  }

  return {
    account,
    mutations,
    results,
    candidates,
    summary: summarizeReconciliation(results),
  };
}

export async function runAutoReconciliation(accountId, transactions = []) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const accounts = getPaymentAccounts();
  const account = accounts.find((a) => a.id === accountId);
  const mutations = getBankMutations(accountId);
  const settlements = getSettlements();
  const savedByAccount = getAllSavedReconciliation();
  const existing = Array.isArray(savedByAccount[accountId])
    ? savedByAccount[accountId]
    : [];

  const { results, candidates } = matchBankMutations({
    account,
    mutations,
    settlements,
    transactions,
    existingResults: existing,
    nowIso: getCurrentIsoNowWib(),
  });

  writeJsonStorage(RECONCILIATION_STORAGE_KEY, {
    ...savedByAccount,
    [accountId]: results,
  });

  return {
    account,
    mutations,
    results,
    candidates,
    summary: summarizeReconciliation(results),
    endpoint: PAYMENT_API_ENDPOINTS.RECONCILIATION_MATCH,
  };
}

export async function importBankStatementCsv(
  accountId,
  csvText,
  transactions = [],
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 220));
  const parsed = parseStatementCsv(csvText);
  if (parsed.rows.length === 0) {
    throw new Error(
      parsed.errors[0] || 'Tidak ada baris mutasi valid di dalam file CSV.',
    );
  }

  appendImportedMutations(accountId, parsed.rows, actorName);

  // Update statement sync timestamp and net statement delta if applicable.
  const accounts = getPaymentAccounts();
  const nowIso = getCurrentIsoNowWib();
  const netDelta = parsed.rows.reduce(
    (sum, r) => sum + (r.direction === 'credit' ? r.amount : -r.amount),
    0,
  );
  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== accountId) return acc;
    const prevStmt = toRupiahInt(
      acc.balance?.bankStatementBalance ?? acc.balance?.available ?? 0,
    );
    return {
      ...acc,
      balance: {
        ...acc.balance,
        bankStatementBalance: prevStmt + netDelta,
        statementSyncedAt: nowIso,
      },
      lastSyncedAt: nowIso,
    };
  });
  savePaymentAccounts(nextAccounts);

  const reconciled = await runAutoReconciliation(accountId, transactions);
  return {
    ...reconciled,
    importedCount: parsed.rows.length,
    parseWarnings: parsed.errors,
    accounts: nextAccounts,
    endpoint: PAYMENT_API_ENDPOINTS.RECONCILIATION_IMPORT,
  };
}

export async function manualMatchReconciliation({
  accountId,
  mutationId,
  candidateKey,
  status,
  note,
  transactions = [],
  actorName = 'Arif Yuridul Firdaus',
}) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const cleanNote = String(note ?? '').trim();
  if (cleanNote.length < 3) {
    throw new Error('Catatan auditor wajib diisi minimal 3 karakter saat pencocokan manual.');
  }

  const current = getReconciliationForAccount(accountId, transactions);
  const candidate = candidateKey
    ? current.candidates.find((c) => c.key === candidateKey)
    : null;

  const nowIso = getCurrentIsoNowWib();
  const nextResults = current.results.map((item) => {
    if (item.mutationId !== mutationId) return item;
    const bankAmt = toRupiahInt(item.bankAmount);
    const internalAmt = candidate ? toRupiahInt(candidate.amount) : item.internalAmount;
    const diff = candidate ? bankAmt - internalAmt : item.difference;

    return {
      ...item,
      candidateKey: candidate ? candidate.key : null,
      candidateType: candidate ? candidate.type : null,
      candidateId: candidate ? candidate.id : null,
      internalTransactionId:
        candidate?.type === 'transaction' ? candidate.id : null,
      settlementId: candidate?.type === 'settlement' ? candidate.id : null,
      providerReference: candidate?.providerReference || item.providerReference,
      internalAmount: internalAmt,
      difference: diff,
      status:
        status ||
        (candidate ? (diff === 0 ? 'matched' : 'partially_matched') : 'unmatched'),
      rule: 'manual_auditor',
      verifiedBy: actorName,
      verifiedAt: nowIso,
      note: cleanNote,
      updatedAt: nowIso,
    };
  });

  const savedByAccount = getAllSavedReconciliation();
  writeJsonStorage(RECONCILIATION_STORAGE_KEY, {
    ...savedByAccount,
    [accountId]: nextResults,
  });

  return {
    results: nextResults,
    summary: summarizeReconciliation(nextResults),
    endpoint: PAYMENT_API_ENDPOINTS.RECONCILIATION_VERIFY,
  };
}
