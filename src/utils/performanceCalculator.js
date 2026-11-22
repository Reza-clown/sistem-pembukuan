import { getCurrentMonthPeriodKey, getTodayWibKey } from './dateFormatter';

export const PERFORMANCE_FORMULA_DOCS = {
  cashier: {
    labelId: 'Kasir & Front-of-House',
    labelEn: 'Cashier & Front-of-House',
    weights: [
      { key: 'cashAccuracy', labelId: 'Akurasi Rekonsiliasi Kas', labelEn: 'Cash Reconciliation Accuracy', weight: 35 },
      { key: 'serviceSpeed', labelId: 'Kecepatan Layanan POS (SLA <= 2,0 mnt)', labelEn: 'POS Service Speed (SLA <= 2.0 min)', weight: 25 },
      { key: 'targetCompletion', labelId: 'Pencapaian Target Transaksi', labelEn: 'Transaction Target Achievement', weight: 20 },
      { key: 'attendanceRate', labelId: 'Kedisiplinan Kehadiran', labelEn: 'Attendance Punctuality', weight: 20 },
    ],
    formulaTextId:
      'Skor = (0,35 × Akurasi Kas) + (0,25 × Skor SLA Kecepatan) + (0,20 × Target Transaksi) + (0,20 × Kehadiran)',
    formulaTextEn:
      'Score = (0.35 × Cash Accuracy) + (0.25 × SLA Speed Score) + (0.20 × Transaction Target) + (0.20 × Attendance)',
  },
  kitchen: {
    labelId: 'Dapur & Produksi',
    labelEn: 'Kitchen & Production',
    weights: [
      { key: 'batchTarget', labelId: 'Pencapaian Target Batch Produksi', labelEn: 'Production Batch Target', weight: 35 },
      { key: 'wasteControl', labelId: 'Efisiensi Bahan (Zero-Waste)', labelEn: 'Material Efficiency (Zero-Waste)', weight: 30 },
      { key: 'qualityScore', labelId: 'Standar Kualitas & Resep', labelEn: 'Quality Control & Recipe Standard', weight: 15 },
      { key: 'attendanceRate', labelId: 'Kedisiplinan Kehadiran', labelEn: 'Attendance Punctuality', weight: 20 },
    ],
    formulaTextId:
      'Skor = (0,35 × Target Batch) + (0,30 × Kontrol Waste) + (0,15 × Kualitas Resep) + (0,20 × Kehadiran)',
    formulaTextEn:
      'Score = (0.35 × Batch Target) + (0.30 × Waste Control) + (0.15 × Quality Score) + (0.20 × Attendance)',
  },
  logistics: {
    labelId: 'Logistik & Kurir',
    labelEn: 'Logistics & Courier',
    weights: [
      { key: 'onTimeRate', labelId: 'Ketepatan Waktu Pengiriman', labelEn: 'On-Time Delivery Rate', weight: 35 },
      { key: 'deliveryTarget', labelId: 'Penyelesaian Kuota Pengantaran', labelEn: 'Delivery Quota Completion', weight: 25 },
      { key: 'serviceRating', labelId: 'Rating Kepuasan Penerima', labelEn: 'Recipient Service Rating', weight: 20 },
      { key: 'attendanceRate', labelId: 'Kedisiplinan Kehadiran', labelEn: 'Attendance Punctuality', weight: 20 },
    ],
    formulaTextId:
      'Skor = (0,35 × Ketepatan Waktu) + (0,25 × Kuota Pengiriman) + (0,20 × Rating Layanan) + (0,20 × Kehadiran)',
    formulaTextEn:
      'Score = (0.35 × On-Time Rate) + (0.25 × Delivery Quota) + (0.20 × Service Rating) + (0.20 × Attendance)',
  },
};

function clampScore(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Number(value) || 0));
}

export function resolvePerformanceCategory(staffMember) {
  if (!staffMember) return 'cashier';
  if (staffMember.department === 'kitchen') return 'kitchen';
  if (staffMember.department === 'logistics') return 'logistics';
  return 'cashier';
}

export function computeAttendanceRate(staffMember, attendanceLogs = []) {
  const logs = attendanceLogs.filter((log) => log.staffId === staffMember.id);
  const baseRate = Number(staffMember.metrics?.attendanceRate ?? 98);
  if (logs.length === 0) return clampScore(baseRate);

  let points = 0;
  let counted = 0;
  for (const log of logs) {
    if (log.status === 'off' || log.status === 'leave') continue;
    counted += 1;
    if (log.status === 'present') points += 100;
    else if (log.status === 'late') points += 88;
    else if (log.status === 'excused') points += 92;
    else if (log.status === 'absent') points += 40;
  }
  if (counted === 0) return clampScore(baseRate);
  const logRate = points / counted;
  // Blend historical monthly attendance baseline with logged sessions deterministically.
  return Math.round(((baseRate * 0.7 + logRate * 0.3) * 10)) / 10;
}

export function calculateStaffPerformance(staffMember, attendanceLogs = []) {
  const track = resolvePerformanceCategory(staffMember);
  const metrics = staffMember.metrics || {};
  const attendanceRate = computeAttendanceRate(staffMember, attendanceLogs);

  if (track === 'kitchen') {
    const targetPct = clampScore(metrics.batchTargetPct ?? 100, 0, 110);
    const normalizedBatch = Math.min(100, targetPct);
    const wasteRatePct = Math.max(0, Number(metrics.wasteRatePct ?? 0.6));
    const wasteControlScore = clampScore(100 - wasteRatePct * 4);
    const qcScore = clampScore(metrics.qualityScore ?? 98);

    const composite =
      normalizedBatch * 0.35 +
      wasteControlScore * 0.3 +
      qcScore * 0.15 +
      attendanceRate * 0.2;

    return {
      track: 'kitchen',
      score: Math.round(composite * 10) / 10,
      attendanceRate,
      slaMinutes: null,
      breakdown: [
        { key: 'batchTarget', value: Math.round(targetPct * 10) / 10, weight: 35 },
        { key: 'wasteControl', value: Math.round(wasteControlScore * 10) / 10, weight: 30 },
        { key: 'qualityScore', value: Math.round(qcScore * 10) / 10, weight: 15 },
        { key: 'attendanceRate', value: attendanceRate, weight: 20 },
      ],
      formulaDoc: PERFORMANCE_FORMULA_DOCS.kitchen,
    };
  }

  if (track === 'logistics') {
    const onTimeRate = clampScore(metrics.onTimeRatePct ?? 97);
    const deliveriesDone = Number(metrics.deliveriesCompleted ?? 0);
    const deliveriesTarget = Math.max(
      1,
      Number((metrics.deliveriesTarget ?? deliveriesDone) || 1),
    );
    const quotaPct = Math.min(100, (deliveriesDone / deliveriesTarget) * 100);
    const ratingValue = Math.max(0, Math.min(5, Number(metrics.serviceRating ?? 4.8)));
    const ratingScore = (ratingValue / 5) * 100;

    const composite =
      onTimeRate * 0.35 +
      quotaPct * 0.25 +
      ratingScore * 0.2 +
      attendanceRate * 0.2;

    return {
      track: 'logistics',
      score: Math.round(composite * 10) / 10,
      attendanceRate,
      slaMinutes: null,
      breakdown: [
        { key: 'onTimeRate', value: Math.round(onTimeRate * 10) / 10, weight: 35 },
        { key: 'deliveryTarget', value: Math.round(quotaPct * 10) / 10, weight: 25 },
        { key: 'serviceRating', value: Math.round(ratingScore * 10) / 10, weight: 20 },
        { key: 'attendanceRate', value: attendanceRate, weight: 20 },
      ],
      formulaDoc: PERFORMANCE_FORMULA_DOCS.logistics,
    };
  }

  // Default: Cashier / Front-of-House / Supervisor
  const cashAccuracy = clampScore(metrics.cashAccuracyPct ?? 99);
  const serviceTimeMin = Math.max(0.8, Number(metrics.serviceTimeMin ?? 1.8));
  // SLA target is <= 2.0 minutes/receipt. <=1.8 yields 100, 2.0 yields 96, 3.0 yields 76.
  const speedScore =
    serviceTimeMin <= 1.8
      ? 100
      : clampScore(100 - (serviceTimeMin - 1.8) * 20);
  const trxDone = Number(metrics.transactionsCount ?? 0);
  const trxTarget = Math.max(1, Number((metrics.transactionsTarget ?? trxDone) || 1));
  const targetAchievement = Math.min(100, (trxDone / trxTarget) * 100);

  const composite =
    cashAccuracy * 0.35 +
    speedScore * 0.25 +
    targetAchievement * 0.2 +
    attendanceRate * 0.2;

  return {
    track: 'cashier',
    score: Math.round(composite * 10) / 10,
    attendanceRate,
    slaMinutes: Math.round(serviceTimeMin * 10) / 10,
    breakdown: [
      { key: 'cashAccuracy', value: Math.round(cashAccuracy * 10) / 10, weight: 35 },
      { key: 'serviceSpeed', value: Math.round(speedScore * 10) / 10, weight: 25 },
      { key: 'targetCompletion', value: Math.round(targetAchievement * 10) / 10, weight: 20 },
      { key: 'attendanceRate', value: attendanceRate, weight: 20 },
    ],
    formulaDoc: PERFORMANCE_FORMULA_DOCS.cashier,
  };
}

export function getPerformanceRatingLabel(score, lang = 'ID') {
  const isId = lang === 'ID';
  if (score >= 95) return isId ? 'Sangat Baik' : 'Excellent';
  if (score >= 88) return isId ? 'Baik' : 'Good';
  if (score >= 75) return isId ? 'Cukup' : 'Fair';
  return isId ? 'Perlu Pembinaan' : 'Needs Coaching';
}

export function calculateTeamKpis({
  staffList = [],
  shiftAssignments = [],
  incentives = [],
  attendanceLogs = [],
  cashierShiftSummary = null,
  activeOutletId = 'all',
  periodKey = getCurrentMonthPeriodKey(),
  todayKey = getTodayWibKey(),
}) {
  const scopedStaff = staffList.filter(
    (member) =>
      member.status !== 'inactive' &&
      (activeOutletId === 'all' ||
        member.outletId === activeOutletId ||
        (Array.isArray(member.assignedOutletIds) &&
          member.assignedOutletIds.includes(activeOutletId))),
  );

  const totalMembers = scopedStaff.length;
  const activeOnDutyCount = scopedStaff.filter(
    (m) => m.operationalStatus === 'on_duty' || m.operationalStatus === 'active_pos',
  ).length;
  const offOrLeaveCount = scopedStaff.filter(
    (m) =>
      m.operationalStatus === 'off' ||
      m.operationalStatus === 'leave' ||
      m.operationalStatus === 'excused',
  ).length;
  const standbyOtherCount = Math.max(
    0,
    totalMembers - activeOnDutyCount - offOrLeaveCount,
  );
  const newThisMonthCount = scopedStaff.filter((m) =>
    String(m.joinedAt || '').startsWith(periodKey),
  ).length;

  // Today's active shifts
  const todayShifts = shiftAssignments.filter(
    (sh) =>
      sh.workDate === todayKey &&
      sh.status !== 'off' &&
      sh.status !== 'cancelled' &&
      (activeOutletId === 'all' || sh.outletId === activeOutletId),
  );
  const activeShiftStaffIds = new Set(todayShifts.map((sh) => sh.staffId));
  const activeShiftCount =
    activeShiftStaffIds.size > 0
      ? activeShiftStaffIds.size
      : activeOnDutyCount;

  const runningMorningShiftCount = todayShifts.filter(
    (sh) => sh.shiftType === 'morning',
  ).length;
  const activeShiftWindowLabel =
    runningMorningShiftCount > 0 ? 'Shift Pagi (08:00 - 16:00)' : 'Shift Berjalan';

  // Approved + Paid incentives only (never include pending/draft/rejected)
  const scopedIncentives = incentives.filter(
    (inc) =>
      inc.period === periodKey &&
      (activeOutletId === 'all' || inc.outletId === activeOutletId),
  );
  const approvedOrPaidIncentives = scopedIncentives.filter(
    (inc) => inc.status === 'approved' || inc.status === 'paid',
  );
  const totalIncentiveAmount = approvedOrPaidIncentives.reduce(
    (sum, inc) => sum + (Number(inc.amount) || 0),
    0,
  );
  const pendingIncentiveAmount = scopedIncentives
    .filter((inc) => inc.status === 'pending' || inc.status === 'draft')
    .reduce((sum, inc) => sum + (Number(inc.amount) || 0), 0);
  const incentiveRecipientsCount = new Set(
    approvedOrPaidIncentives.map((inc) => inc.staffId),
  ).size;

  // Average Performance & SLA
  let totalPerf = 0;
  let slaSum = 0;
  let slaCount = 0;
  for (const member of scopedStaff) {
    const perf = calculateStaffPerformance(member, attendanceLogs);
    totalPerf += perf.score;
    if (perf.slaMinutes !== null) {
      slaSum += perf.slaMinutes;
      slaCount += 1;
    }
  }
  const avgPerformance =
    totalMembers > 0 ? Math.round((totalPerf / totalMembers) * 10) / 10 : 0;
  const avgSlaMinutes =
    slaCount > 0 ? Math.round((slaSum / slaCount) * 10) / 10 : 0;

  return {
    totalMembers,
    activeOnDutyCount,
    offOrLeaveCount: offOrLeaveCount + standbyOtherCount,
    newThisMonthCount,
    activeShiftCount,
    activeShiftWindowLabel,
    isPosOpen: Boolean(cashierShiftSummary?.isShiftOpened),
    totalIncentiveAmount,
    pendingIncentiveAmount,
    incentiveRecipientsCount,
    targetOmzetAchievedPct: 92,
    incentiveGrowthPct: 8.2,
    avgPerformance,
    avgSlaMinutes,
  };
}
