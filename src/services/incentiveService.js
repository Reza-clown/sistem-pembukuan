import {
  INITIAL_INCENTIVE_RECORDS,
  INITIAL_INCENTIVE_SCHEMES,
} from '../constants/staffData';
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

const INCENTIVE_RECORDS_KEY = 'pumpkinut_incentive_records_v1';
const INCENTIVE_SCHEMES_KEY = 'pumpkinut_incentive_schemes_v1';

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

export function getIncentiveSchemes() {
  const stored = readJsonStorage(INCENTIVE_SCHEMES_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(INCENTIVE_SCHEMES_KEY, INITIAL_INCENTIVE_SCHEMES);
    return INITIAL_INCENTIVE_SCHEMES;
  }
  return stored;
}

export function getIncentiveRecords() {
  const stored = readJsonStorage(INCENTIVE_RECORDS_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(INCENTIVE_RECORDS_KEY, INITIAL_INCENTIVE_RECORDS);
    return INITIAL_INCENTIVE_RECORDS;
  }
  return stored;
}

export async function saveIncentiveScheme(schemePayload) {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const cleanName = String(schemePayload.nameId ?? '').trim();
  if (!cleanName) throw new Error('Nama skema insentif wajib diisi.');
  const amount = Math.max(0, Math.round(Number(schemePayload.defaultAmount) || 0));
  if (amount <= 0) throw new Error('Nominal standar bonus harus lebih dari Rp0.');

  const current = getIncentiveSchemes();
  let next;
  let saved;
  if (schemePayload.id) {
    saved = {
      ...current.find((s) => s.id === schemePayload.id),
      ...schemePayload,
      nameId: cleanName,
      nameEn: String(schemePayload.nameEn || cleanName).trim(),
      defaultAmount: amount,
    };
    next = current.map((s) => (s.id === schemePayload.id ? saved : s));
  } else {
    saved = {
      id: `SCH-${Date.now().toString().slice(-4)}`,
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
    next = [...current, saved];
  }
  writeJsonStorage(INCENTIVE_SCHEMES_KEY, next);
  return { scheme: saved, schemes: next };
}

export async function createIncentiveAward(
  {
    staffMember,
    scheme,
    amount,
    metricSummary = '',
    status = 'pending', // 'draft' | 'pending' | 'approved'
    period = getCurrentMonthPeriodKey(),
  },
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  if (!staffMember) throw new Error('Pilih anggota staf penerima insentif.');
  const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
  if (cleanAmount <= 0) {
    throw new Error('Nominal insentif harus lebih besar dari Rp0.');
  }

  const nowIso = getCurrentIsoNowWib();
  const isApproved = status === 'approved';
  const created = {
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

  const next = [created, ...getIncentiveRecords()];
  writeJsonStorage(INCENTIVE_RECORDS_KEY, next);

  return {
    incentive: created,
    incentives: next,
    endpoint: INCENTIVE_API_ENDPOINTS.CREATE,
  };
}

export async function approveIncentiveRecord(
  incentiveId,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const current = getIncentiveRecords();
  const target = current.find((inc) => inc.id === incentiveId);
  if (!target) throw new Error('Data insentif tidak ditemukan.');
  if (target.status === 'approved' || target.status === 'paid') {
    throw new Error('Insentif ini sudah disetujui sebelumnya.');
  }

  const nowIso = getCurrentIsoNowWib();
  const updated = {
    ...target,
    status: 'approved',
    approvedBy: actorName,
    approvedAt: nowIso,
  };
  const next = current.map((inc) => (inc.id === incentiveId ? updated : inc));
  writeJsonStorage(INCENTIVE_RECORDS_KEY, next);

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
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const current = getIncentiveRecords();
  const target = current.find((inc) => inc.id === incentiveId);
  if (!target) throw new Error('Data insentif tidak ditemukan.');
  if (target.status !== 'approved') {
    throw new Error('Hanya insentif berstatus Disetujui yang dapat ditandai Dibayarkan.');
  }

  const nowIso = getCurrentIsoNowWib();
  const updated = {
    ...target,
    status: 'paid',
    paidBy: actorName,
    paidAt: nowIso,
  };
  const next = current.map((inc) => (inc.id === incentiveId ? updated : inc));
  writeJsonStorage(INCENTIVE_RECORDS_KEY, next);

  return {
    incentive: updated,
    incentives: next,
    endpoint: INCENTIVE_API_ENDPOINTS.PAY,
  };
}

export async function rejectIncentiveRecord(
  incentiveId,
  reason = '',
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 140));
  const current = getIncentiveRecords();
  const target = current.find((inc) => inc.id === incentiveId);
  if (!target) throw new Error('Data insentif tidak ditemukan.');
  if (target.status === 'paid') {
    throw new Error('Insentif yang sudah dibayarkan tidak dapat ditolak.');
  }
  const updated = {
    ...target,
    status: 'rejected',
    rejectedBy: actorName,
    rejectedAt: getCurrentIsoNowWib(),
    rejectedReason: String(reason).trim() || 'Tidak memenuhi kriteria evaluasi.',
  };
  const next = current.map((inc) => (inc.id === incentiveId ? updated : inc));
  writeJsonStorage(INCENTIVE_RECORDS_KEY, next);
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
