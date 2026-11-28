import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapIncentiveRecordFromDb,
  mapIncentiveRecordToDb,
  mapIncentiveSchemeFromDb,
  mapIncentiveSchemeToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { addSharedNotification } from './transactionService';
import { formatRupiah } from '../utils/currency';
import {
  formatWibTime,
  getCurrentIsoNowWib,
  getCurrentMonthPeriodKey,
} from '../utils/dateFormatter';
import { calculateStaffPerformance } from '../utils/performanceCalculator';

export const INCENTIVE_API_ENDPOINTS = {
  LIST: '/api/v1/incentives',
  CREATE: '/api/v1/incentives',
  LEADERBOARD: '/api/v1/incentives/leaderboard',
  APPROVE: '/api/v1/incentives/:id/approve',
  PAY: '/api/v1/incentives/:id/pay',
};

export function getIncentiveSchemes() {
  return Array.isArray(dbState.incentiveSchemes) ? dbState.incentiveSchemes : [];
}

export function getIncentiveRecords() {
  return Array.isArray(dbState.incentiveRecords) ? dbState.incentiveRecords : [];
}

export async function fetchIncentiveData() {
  const client = requireSupabaseClient();
  const [schRes, recRes] = await Promise.all([
    client.from('incentive_schemes').select('*').order('id', { ascending: true }),
    client.from('incentive_records').select('*').order('created_at', { ascending: false }).limit(250),
  ]);

  const err = schRes.error || recRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat skema & catatan insentif staf dari database.',
        'Failed to load staff incentive schemes & records from database.',
      ),
    );
  }

  dbState.incentiveSchemes = (schRes.data || []).map(mapIncentiveSchemeFromDb);
  dbState.incentiveRecords = (recRes.data || []).map(mapIncentiveRecordFromDb);
  emitDataSync('incentives');
  return { schemes: getIncentiveSchemes(), records: getIncentiveRecords() };
}

export async function saveIncentiveScheme(schemePayload) {
  const client = requireSupabaseClient();
  const cleanName = String(schemePayload.nameId ?? '').trim();
  if (!cleanName) throw new Error('Nama skema insentif wajib diisi.');
  const amount = Math.max(0, Math.round(Number(schemePayload.defaultAmount) || 0));
  if (amount <= 0) throw new Error('Nominal standar bonus harus lebih dari Rp0.');

  const current = getIncentiveSchemes();
  const existing = schemePayload.id
    ? current.find((s) => s.id === schemePayload.id)
    : null;

  const draft = existing
    ? {
        ...existing,
        ...schemePayload,
        nameId: cleanName,
        nameEn: String(schemePayload.nameEn || cleanName).trim(),
        defaultAmount: amount,
      }
    : {
        id: `SCH-${Date.now().toString().slice(-4)}`,
        outletId: dbState.activeOutletId || 'OUTLET-001',
        type: schemePayload.type || 'sales_target',
        nameId: cleanName,
        nameEn: String(schemePayload.nameEn || cleanName).trim(),
        targetLabelId: String(schemePayload.targetLabelId || 'Target tercapai').trim(),
        targetLabelEn: String(schemePayload.targetLabelEn || 'Target achieved').trim(),
        periodType: schemePayload.periodType || 'monthly',
        defaultAmount: amount,
        eligibilityId: String(schemePayload.eligibilityId || 'Sesuai kebijakan gerai.').trim(),
        eligibilityEn: String(schemePayload.eligibilityEn || 'Per outlet policy.').trim(),
        isActive: true,
      };

  const { data, error } = await client
    .from('incentive_schemes')
    .upsert(mapIncentiveSchemeToDb(draft), { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan skema insentif ke database.',
        'Failed to save incentive scheme to database.',
      ),
    );
  }

  const saved = mapIncentiveSchemeFromDb(data);
  const next = existing
    ? current.map((s) => (s.id === schemePayload.id ? saved : s))
    : [...current, saved];
  dbState.incentiveSchemes = next;
  emitDataSync('incentives');
  return { scheme: saved, schemes: next };
}

export async function createIncentiveAward(
  {
    staffMember,
    scheme,
    amount,
    metricSummary = '',
    status = 'pending',
    period = getCurrentMonthPeriodKey(),
  },
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  if (!staffMember) throw new Error('Pilih anggota staf penerima insentif.');
  const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
  if (cleanAmount <= 0) {
    throw new Error('Nominal insentif harus lebih besar dari Rp0.');
  }

  const nowIso = getCurrentIsoNowWib();
  const isApproved = status === 'approved';
  const draft = {
    id: `INC-${period.replace('-', '')}-${Date.now().toString().slice(-4)}`,
    staffId: staffMember.id,
    outletId: staffMember.outletId,
    incentiveType: scheme?.type || 'sales_target',
    titleId: scheme?.nameId || 'Bonus Insentif Gerai',
    titleEn: scheme?.nameEn || 'Outlet Incentive Bonus',
    period,
    weekLabelId: 'Periode Berjalan',
    weekLabelEn: 'Current Cycle',
    metricSummaryId:
      String(metricSummary).trim() ||
      scheme?.targetLabelId ||
      'Pencapaian target terukur',
    metricSummaryEn:
      String(metricSummary).trim() ||
      scheme?.targetLabelEn ||
      'Verified target achievement',
    amount: cleanAmount,
    status,
    isWeeklyHighlight: false,
    approvedBy: isApproved ? actorName : null,
    approvedAt: isApproved ? nowIso : null,
    paidAt: null,
  };

  const { data, error } = await client
    .from('incentive_records')
    .insert(mapIncentiveRecordToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mencatat insentif staf ke database.',
        'Failed to create staff incentive record in database.',
      ),
    );
  }

  const created = mapIncentiveRecordFromDb(data);
  const next = [created, ...getIncentiveRecords()];
  dbState.incentiveRecords = next;
  emitDataSync('incentives');

  return {
    incentive: created,
    incentives: next,
    endpoint: INCENTIVE_API_ENDPOINTS.CREATE,
  };
}

export async function approveIncentiveRecord(
  incentiveId,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const current = getIncentiveRecords();
  const target = current.find((inc) => inc.id === incentiveId);
  if (!target) throw new Error('Data insentif tidak ditemukan.');
  if (target.status === 'approved' || target.status === 'paid') {
    throw new Error('Insentif ini sudah disetujui sebelumnya.');
  }

  const nowIso = getCurrentIsoNowWib();
  const { data, error } = await client
    .from('incentive_records')
    .update({
      status: 'approved',
      approved_by: actorName,
      approved_at: nowIso,
    })
    .eq('id', incentiveId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyetujui insentif staf di database.',
        'Failed to approve staff incentive in database.',
      ),
    );
  }

  const updated = mapIncentiveRecordFromDb(data);
  const next = current.map((inc) => (inc.id === incentiveId ? updated : inc));
  dbState.incentiveRecords = next;
  emitDataSync('incentives');

  addSharedNotification({
    id: `notif-inc-app-${incentiveId}`,
    titleId: `Insentif Disetujui: ${formatRupiah(updated.amount, true)}`,
    titleEn: `Incentive Approved: ${formatRupiah(updated.amount, true)}`,
    descId: `${updated.titleId} untuk ${updated.staffId} telah disetujui oleh ${actorName}.`,
    descEn: `${updated.titleEn} for ${updated.staffId} approved by ${actorName}.`,
    timeId: `Baru saja (${formatWibTime(nowIso)})`,
    timeEn: `Just now (${formatWibTime(nowIso)})`,
    unread: true,
    type: 'success',
  });

  return {
    incentive: updated,
    incentives: next,
    endpoint: INCENTIVE_API_ENDPOINTS.APPROVE,
  };
}

export async function markIncentivePaid(
  incentiveId,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const current = getIncentiveRecords();
  const target = current.find((inc) => inc.id === incentiveId);
  if (!target) throw new Error('Data insentif tidak ditemukan.');
  if (target.status !== 'approved') {
    throw new Error('Hanya insentif berstatus Disetujui yang dapat ditandai Dibayarkan.');
  }

  const nowIso = getCurrentIsoNowWib();
  const { data, error } = await client
    .from('incentive_records')
    .update({
      status: 'paid',
      paid_by: actorName,
      paid_at: nowIso,
    })
    .eq('id', incentiveId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menandai insentif sudah dibayar di database.',
        'Failed to mark incentive as paid in database.',
      ),
    );
  }

  const updated = mapIncentiveRecordFromDb(data);
  const next = current.map((inc) => (inc.id === incentiveId ? updated : inc));
  dbState.incentiveRecords = next;
  emitDataSync('incentives');

  return {
    incentive: updated,
    incentives: next,
    endpoint: INCENTIVE_API_ENDPOINTS.PAY,
  };
}

export async function rejectIncentiveRecord(
  incentiveId,
  reason = '',
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const current = getIncentiveRecords();
  const target = current.find((inc) => inc.id === incentiveId);
  if (!target) throw new Error('Data insentif tidak ditemukan.');
  if (target.status === 'paid') {
    throw new Error('Insentif yang sudah dibayarkan tidak dapat ditolak.');
  }

  const nowIso = getCurrentIsoNowWib();
  const cleanReason = String(reason).trim() || 'Tidak memenuhi kriteria evaluasi.';
  const { data, error } = await client
    .from('incentive_records')
    .update({
      status: 'rejected',
      rejected_by: actorName,
      rejected_at: nowIso,
      rejected_reason: cleanReason,
    })
    .eq('id', incentiveId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui penolakan insentif di database.',
        'Failed to reject incentive record in database.',
      ),
    );
  }

  const updated = mapIncentiveRecordFromDb(data);
  const next = current.map((inc) => (inc.id === incentiveId ? updated : inc));
  dbState.incentiveRecords = next;
  emitDataSync('incentives');

  return { incentive: updated, incentives: next };
}

export function buildIncentiveLeaderboard({
  staffList = [],
  incentives = [],
  attendanceLogs = [],
  activeOutletId = 'all',
  periodKey = getCurrentMonthPeriodKey(),
}) {
  const scopedStaff = staffList.filter(
    (m) =>
      m.status !== 'inactive' &&
      (activeOutletId === 'all' || m.outletId === activeOutletId),
  );

  const ranked = scopedStaff.map((member) => {
    const perf = calculateStaffPerformance(member, attendanceLogs);
    const memberIncentives = incentives.filter(
      (inc) =>
        inc.staffId === member.id &&
        inc.period === periodKey &&
        (inc.status === 'approved' || inc.status === 'paid'),
    );
    const weeklyHighlight = memberIncentives.find((i) => i.isWeeklyHighlight);
    const totalMonthBonus = memberIncentives.reduce(
      (sum, i) => sum + (Number(i.amount) || 0),
      0,
    );
    const displayBonus = weeklyHighlight ? weeklyHighlight.amount : totalMonthBonus;

    return {
      staff: member,
      score: perf.score,
      totalMonthBonus,
      displayBonus,
      highlightLabelId:
        weeklyHighlight?.weeklyHighlightLabelId ||
        (member.metrics?.satisfactionPct
          ? `${String(member.metrics.satisfactionPct).replace('.', ',')}% Kepuasan`
          : `Skor Performa ${perf.score}%`),
      highlightLabelEn:
        weeklyHighlight?.weeklyHighlightLabelEn ||
        (member.metrics?.satisfactionPct
          ? `${member.metrics.satisfactionPct}% Satisfaction`
          : `Performance ${perf.score}%`),
      hasWeeklyHighlight: Boolean(weeklyHighlight),
    };
  });

  ranked.sort((a, b) => {
    if (a.hasWeeklyHighlight !== b.hasWeeklyHighlight) {
      return a.hasWeeklyHighlight ? -1 : 1;
    }
    if (b.score !== a.score) return b.score - a.score;
    return b.displayBonus - a.displayBonus;
  });

  return ranked;
}
