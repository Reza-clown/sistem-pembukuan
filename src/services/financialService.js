import {
  FINANCIAL_API_ENDPOINTS,
  INITIAL_FINANCIAL_ACCOUNTS,
} from '../constants/financialData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  fetchRecentTransactionsFromSupabase,
  getAuditLogsByModule,
} from '../lib/workspaceSync';
import { mapTransactionFromDb } from '../lib/supabaseMappers';
import { fetchDashboardAnalytics } from './dashboardService';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import { formatWibTime, getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validateAdjustingJournalForm } from '../utils/financialValidation';
import { getActiveActorName } from '../utils/userIdentity';

export function getAdjustingJournals() {
  return Array.isArray(dbState.financialAdjustments)
    ? dbState.financialAdjustments
    : [];
}

export function getAccountOverrides() {
  return dbState.financialAccountOverrides &&
    typeof dbState.financialAccountOverrides === 'object'
    ? dbState.financialAccountOverrides
    : {};
}

export function getFinancialAuditLogs(accountId = null) {
  const logs = getAuditLogsByModule('financial', 120).map((entry) => ({
    id: entry.id,
    accountId: entry.entityId || 'GLOBAL',
    action: entry.action || 'updated',
    actor: entry.actor || 'Owner',
    noteId: entry.summaryId,
    noteEn: entry.summaryEn || entry.summaryId,
    at: entry.at || entry.createdAt,
  }));

  if (!accountId) return logs;
  return logs.filter((entry) => entry.accountId === accountId);
}

export function getBaseFinancialAccounts() {
  return INITIAL_FINANCIAL_ACCOUNTS;
}

const FINANCIAL_CACHE_TTL_MS = 60_000;
const financialSummaryCache = new Map();

export function invalidateFinancialOverviewCache() {
  financialSummaryCache.clear();
}

export async function fetchFinancialOverview(params = {}, { force = false } = {}) {
  const period = params.period || 'all';
  const cacheEntry = !force ? financialSummaryCache.get(period) : null;
  if (cacheEntry && Date.now() - cacheEntry.fetchedAt < FINANCIAL_CACHE_TTL_MS) {
    return cacheEntry.result;
  }

  const client = requireSupabaseClient();
  const [
    monthlyRes,
    adjRes,
    overrideRes,
    recentRes,
    analyticsRes,
  ] = await Promise.all([
    client
      .from('monthly_finance_summary')
      .select('*')
      .order('periode', { ascending: true })
      .then((r) => (r.error ? { data: [] } : r)),
    client
      .from('financial_adjustments')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150),
    client.from('financial_account_overrides').select('*'),
    supabase
      ? fetchRecentTransactionsFromSupabase(supabase, 30)
      : Promise.resolve({ data: [] }),
    fetchDashboardAnalytics({ period, force }).catch(() => null),
  ]);

  if (Array.isArray(monthlyRes?.data)) {
    dbState.monthlySummary = monthlyRes.data;
  }
  if (Array.isArray(adjRes?.data)) {
    dbState.financialAdjustments = adjRes.data.map((row) => ({
      id: row.id,
      accountId: row.account_id,
      accountCode: row.account_code || '',
      accountNameId: row.account_name_id || '',
      accountNameEn: row.account_name_en || '',
      direction: row.direction,
      amount: Number(row.amount || 0),
      referenceNo: row.reference_no || '',
      reason: row.reason,
      createdBy: row.created_by || 'Owner',
      createdAt: row.created_at,
    }));
  }
  if (Array.isArray(overrideRes?.data)) {
    const overridesMap = {};
    overrideRes.data.forEach((row) => {
      overridesMap[row.account_id] = {
        status: row.status,
        subCategoryLabelId: row.sub_category_label_id,
        subCategoryLabelEn: row.sub_category_label_en,
        notesId: row.notes_id,
        updatedAt: row.updated_at,
      };
    });
    dbState.financialAccountOverrides = overridesMap;
  }
  if (Array.isArray(recentRes?.data) && recentRes.data.length > 0) {
    const mapped = recentRes.data.map(mapTransactionFromDb);
    const existingMap = new Map(
      (Array.isArray(dbState.transactions) ? dbState.transactions : []).map((t) => [
        t.id,
        t,
      ]),
    );
    mapped.forEach((t) => existingMap.set(t.id, t));
    dbState.transactions = Array.from(existingMap.values());
  }

  const result = {
    sourceMode: 'supabase',
    endpoint: FINANCIAL_API_ENDPOINTS.SUMMARY,
    params,
    analytics: analyticsRes || null,
    lastSyncedAt: getCurrentIsoNowWib(),
  };
  financialSummaryCache.set(period, { result, fetchedAt: Date.now() });
  return result;
}

export async function createAdjustingJournalEntry(
  payload,
  actorName = getActiveActorName(),
) {
  const client = requireSupabaseClient();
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
  const manualRef = String(payload.referenceNo ?? '').trim();
  const cleanReason = String(payload.reason).trim();

  const { data, error } = await client
    .from('financial_adjustments')
    .insert({
      id: 'AUTO',
      account_id: targetAcc.id,
      account_code: targetAcc.code,
      account_name_id: targetAcc.nameId,
      account_name_en: targetAcc.nameEn,
      direction: payload.direction,
      amount: cleanAmount,
      reference_no: manualRef || 'AUTO',
      reason: cleanReason,
      created_by: actorName,
      created_at: nowIso,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan jurnal penyesuaian ke database.',
        'Failed to save adjusting journal to database.',
      ),
    );
  }

  const journal = {
    id: data.id,
    accountId: data.account_id,
    accountCode: data.account_code,
    accountNameId: data.account_name_id,
    accountNameEn: data.account_name_en,
    direction: data.direction,
    amount: Number(data.amount || 0),
    referenceNo: data.reference_no || '',
    reason: data.reason,
    createdBy: data.created_by || actorName,
    createdAt: data.created_at,
  };

  const next = [journal, ...getAdjustingJournals()];
  dbState.financialAdjustments = next;
  emitDataSync('financial');

  const dirLabelId = payload.direction === 'increase' ? 'Penambahan' : 'Pengurangan';
  const dirLabelEn = payload.direction === 'increase' ? 'Increase' : 'Decrease';

  await appendAuditLog({
    module: 'financial',
    entityId: targetAcc.id,
    action: 'adjusting_journal',
    actor: actorName,
    target: targetAcc.displayCode || targetAcc.id,
    summaryId: `Jurnal Penyesuaian ${journal.id} (${dirLabelId} ${formatRupiah(cleanAmount, true)}): ${journal.reason}`,
    summaryEn: `Adjusting Journal ${journal.id} (${dirLabelEn} ${formatRupiah(cleanAmount, true)}): ${journal.reason}`,
  }).catch(() => {});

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
  actorName = getActiveActorName(),
) {
  const client = requireSupabaseClient();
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

  const { error } = await client
    .from('financial_account_overrides')
    .upsert(
      {
        id: `STORE-001_${accountId}`,
        account_id: accountId,
        status: nextOverride.status || null,
        sub_category_label_id: nextOverride.subCategoryLabelId || null,
        sub_category_label_en: nextOverride.subCategoryLabelEn || null,
        notes_id: nextOverride.notesId ?? null,
      },
      { onConflict: 'id' },
    );

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui metadata pos akun keuangan di database.',
        'Failed to update financial account metadata in database.',
      ),
    );
  }

  const nextOverrides = {
    ...overrides,
    [accountId]: nextOverride,
  };
  dbState.financialAccountOverrides = nextOverrides;
  emitDataSync('financial');

  await appendAuditLog({
    module: 'financial',
    entityId: accountId,
    action: 'meta_updated',
    actor: actorName,
    target: targetAcc.nameId,
    summaryId: `Klasifikasi/status pos ${targetAcc.nameId} diperbarui menjadi ${patch.status || prev.status || targetAcc.status}.`,
    summaryEn: `Classification/status for ${targetAcc.nameEn} updated to ${patch.status || prev.status || targetAcc.status}.`,
  }).catch(() => {});

  return {
    overrides: nextOverrides,
    endpoint: FINANCIAL_API_ENDPOINTS.ACCOUNT_DETAIL,
  };
}
