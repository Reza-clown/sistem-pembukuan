import {
  FINANCIAL_API_ENDPOINTS,
  INITIAL_FINANCIAL_ACCOUNTS,
} from '../constants/financialData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  appendAuditLog,
  dbState,
  emitDataSync,
  getAuditLogsByModule,
  hydrateWorkspaceData,
} from '../lib/workspaceSync';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import { formatWibTime, getCurrentIsoNowWib } from '../utils/dateFormatter';
import { validateAdjustingJournalForm } from '../utils/financialValidation';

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

export async function fetchFinancialOverview(params = {}) {
  await hydrateWorkspaceData({ force: true });
  return {
    sourceMode: 'supabase',
    endpoint: FINANCIAL_API_ENDPOINTS.SUMMARY,
    params,
    lastSyncedAt: getCurrentIsoNowWib(),
  };
}

export async function createAdjustingJournalEntry(
  payload,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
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

  const outletId = payload.outletId || dbState.activeOutletId || 'OUTLET-001';
  const cleanAmount = Math.round(Number(payload.amount));
  const nowIso = getCurrentIsoNowWib();
  const journalId = `JRN-${Date.now().toString().slice(-6)}`;
  const refNo = String(payload.referenceNo || `ADJ-${Date.now().toString().slice(-4)}`).trim();
  const cleanReason = String(payload.reason).trim();

  const { data, error } = await client
    .from('financial_adjustments')
    .insert({
      id: journalId,
      outlet_id: outletId,
      account_id: targetAcc.id,
      account_code: targetAcc.code,
      account_name_id: targetAcc.nameId,
      account_name_en: targetAcc.nameEn,
      direction: payload.direction,
      amount: cleanAmount,
      reference_no: refNo,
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
    outletId: data.outlet_id,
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
    outletId,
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
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const targetAcc = INITIAL_FINANCIAL_ACCOUNTS.find((a) => a.id === accountId);
  if (!targetAcc) {
    throw new Error('Pos akun tidak ditemukan.');
  }

  const outletId = dbState.activeOutletId || 'OUTLET-001';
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
        id: `${outletId}_${accountId}`,
        outlet_id: outletId,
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
    outletId,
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
