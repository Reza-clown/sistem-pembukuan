import {
  FINANCIAL_API_ENDPOINTS,
  INITIAL_FINANCIAL_ACCOUNTS,
} from '../constants/financialData';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import { formatWibTime, getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validateAdjustingJournalForm } from '../utils/financialValidation';

const ADJUSTMENTS_STORAGE_KEY = 'pumpkinut_financial_adjustments_v1';
const ACCOUNT_OVERRIDES_STORAGE_KEY = 'pumpkinut_financial_account_overrides_v1';
const FINANCIAL_AUDIT_STORAGE_KEY = 'pumpkinut_financial_audit_v1';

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
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function getAdjustingJournals() {
  const stored = readJsonStorage(ADJUSTMENTS_STORAGE_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

export function getAccountOverrides() {
  const stored = readJsonStorage(ACCOUNT_OVERRIDES_STORAGE_KEY, {});
  return stored && typeof stored === 'object' ? stored : {};
}

export function getFinancialAuditLogs(accountId = null) {
  const stored = readJsonStorage(FINANCIAL_AUDIT_STORAGE_KEY, null);
  const logs =
    Array.isArray(stored) && stored.length > 0
      ? stored
      : [
          {
            id: 'FIN-AUD-001',
            accountId: 'ACC-001',
            action: 'reconciled',
            actor: 'Arif Yuridul Firdaus',
            noteId: 'Rekonsiliasi penjualan POS & settlement EDC Mandiri periode berjalan.',
            noteEn: 'Reconciled POS sales & Mandiri EDC settlement for current period.',
            at: '2026-11-19T06:00:00+07:00',
          },
          {
            id: 'FIN-AUD-002',
            accountId: 'ACC-003',
            action: 'cogs_sync',
            actor: 'Arif Yuridul Firdaus',
            noteId: 'Pemakaian puree labu disinkronkan dari mutasi produksi dapur (stok sisa tetap di inventaris).',
            noteEn: 'Pumpkin puree usage synced from kitchen production logs (unused stock kept in inventory).',
            at: '2026-11-19T06:05:00+07:00',
          },
        ];

  if (!stored) {
    writeJsonStorage(FINANCIAL_AUDIT_STORAGE_KEY, logs);
  }
  if (!accountId) return logs;
  return logs.filter((entry) => entry.accountId === accountId);
}

function appendFinancialAudit({ accountId, action, actor, noteId, noteEn }) {
  const existing = getFinancialAuditLogs();
  const entry = {
    id: `FIN-AUD-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
    accountId: accountId || 'GLOBAL',
    action,
    actor: actor || 'Arif Yuridul Firdaus',
    noteId,
    noteEn,
    at: getCurrentIsoNowWib(),
  };
  const next = [entry, ...existing].slice(0, 120);
  writeJsonStorage(FINANCIAL_AUDIT_STORAGE_KEY, next);
  return entry;
}

export function getBaseFinancialAccounts() {
  return INITIAL_FINANCIAL_ACCOUNTS;
}

export async function fetchFinancialOverview(params = {}) {
  await new Promise((resolve) => setTimeout(resolve, 150));
  return {
    sourceMode: 'demo',
    endpoint: FINANCIAL_API_ENDPOINTS.SUMMARY,
    params,
    lastSyncedAt: getCurrentIsoNowWib(),
  };
}

export async function createAdjustingJournalEntry(
  payload,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 220));
  const validation = validateAdjustingJournalForm(payload, payload.lang || 'ID');
  if (!validation.isValid) {
    const firstMsg = Object.values(validation.errors)[0];
    throw new Error(firstMsg || 'Data jurnal penyesuaian belum valid.');
  }

  const targetAcc = INITIAL_FINANCIAL_ACCOUNTS.find((a) => a.id === payload.accountId);
  if (!targetAcc) {
    throw new Error('Pos akun keuangan tidak ditemukan.');
  }

  const cleanAmount = Math.round(Number(payload.amount));
  const nowIso = getCurrentIsoNowWib();
  const journal = {
    id: `JRN-${Date.now().toString().slice(-6)}`,
    outletId: payload.outletId || 'OUTLET-001',
    accountId: targetAcc.id,
    accountCode: targetAcc.code,
    accountNameId: targetAcc.nameId,
    accountNameEn: targetAcc.nameEn,
    direction: payload.direction,
    amount: cleanAmount,
    referenceNo: String(payload.referenceNo || `ADJ-${Date.now().toString().slice(-4)}`).trim(),
    reason: String(payload.reason).trim(),
    createdBy: actorName,
    createdAt: nowIso,
  };

  const current = getAdjustingJournals();
  const next = [journal, ...current];
  writeJsonStorage(ADJUSTMENTS_STORAGE_KEY, next);

  const dirLabelId = payload.direction === 'increase' ? 'Penambahan' : 'Pengurangan';
  const dirLabelEn = payload.direction === 'increase' ? 'Increase' : 'Decrease';

  appendFinancialAudit({
    accountId: targetAcc.id,
    action: 'adjusting_journal',
    actor: actorName,
    noteId: `Jurnal Penyesuaian ${journal.id} (${dirLabelId} ${formatRupiah(cleanAmount, true)}): ${journal.reason}`,
    noteEn: `Adjusting Journal ${journal.id} (${dirLabelEn} ${formatRupiah(cleanAmount, true)}): ${journal.reason}`,
  });

  addSharedNotification({
    id: `notif-jrn-${journal.id}`,
    titleId: `Jurnal Penyesuaian Dicatat: ${targetAcc.displayCode}`,
    titleEn: `Adjusting Journal Logged: ${targetAcc.displayCode}`,
    descId: `${targetAcc.nameId} (${dirLabelId} ${formatRupiah(cleanAmount, true)}) oleh ${actorName}.`,
    descEn: `${targetAcc.nameEn} (${dirLabelEn} ${formatRupiah(cleanAmount, true)}) by ${actorName}.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    journal,
    journals: next,
    endpoint: FINANCIAL_API_ENDPOINTS.ACCOUNTS,
  };
}

export async function updateAccountCategoryMeta(
  accountId,
  patch,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const targetAcc = INITIAL_FINANCIAL_ACCOUNTS.find((a) => a.id === accountId);
  if (!targetAcc) {
    throw new Error('Pos akun tidak ditemukan.');
  }

  const overrides = getAccountOverrides();
  const prev = overrides[accountId] || {};
  const nextOverride = {
    ...prev,
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.subCategoryLabelId ? { subCategoryLabelId: String(patch.subCategoryLabelId).trim() } : {}),
    ...(patch.subCategoryLabelEn ? { subCategoryLabelEn: String(patch.subCategoryLabelEn).trim() } : {}),
    ...(patch.notesId !== undefined ? { notesId: String(patch.notesId).trim() } : {}),
  };

  const nextOverrides = {
    ...overrides,
    [accountId]: nextOverride,
  };
  writeJsonStorage(ACCOUNT_OVERRIDES_STORAGE_KEY, nextOverrides);

  appendFinancialAudit({
    accountId,
    action: 'meta_updated',
    actor: actorName,
    noteId: `Klasifikasi/status pos ${targetAcc.nameId} diperbarui menjadi ${patch.status || prev.status || targetAcc.status}.`,
    noteEn: `Classification/status for ${targetAcc.nameEn} updated to ${patch.status || prev.status || targetAcc.status}.`,
  });

  return {
    overrides: nextOverrides,
    endpoint: FINANCIAL_API_ENDPOINTS.ACCOUNT_DETAIL,
  };
}
