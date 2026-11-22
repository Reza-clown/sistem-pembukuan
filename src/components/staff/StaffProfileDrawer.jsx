import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import {
  formatWibDate,
  formatWibDateTime,
  formatWibTime,
} from '../../utils/dateFormatter';
import {
  calculateStaffPerformance,
  getPerformanceRatingLabel,
} from '../../utils/performanceCalculator';
import {
  getPermissionAuditLogs,
  getStaffEffectivePermissions,
  getUserPasswordPolicyState,
} from '../../services/permissionService';
import { getStaffAuditLogs } from '../../services/staffService';

export default function StaffProfileDrawer({
  staffMember,
  initialTab = 'overview',
  outletsMap,
  attendanceLogs,
  shiftAssignments,
  incentiveRecords,
  onClose,
  onEditProfile,
  onChangeShift,
  onManagePermissions,
  hasContactPermission,
  lang,
}) {
  const isId = lang === 'ID';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const performance = useMemo(
    () => calculateStaffPerformance(staffMember, attendanceLogs),
    [staffMember, attendanceLogs],
  );

  const staffAttendance = useMemo(
    () => attendanceLogs.filter((a) => a.staffId === staffMember.id),
    [attendanceLogs, staffMember.id],
  );

  const staffShifts = useMemo(
    () => shiftAssignments.filter((s) => s.staffId === staffMember.id),
    [shiftAssignments, staffMember.id],
  );

  const staffIncentives = useMemo(
    () => incentiveRecords.filter((i) => i.staffId === staffMember.id),
    [incentiveRecords, staffMember.id],
  );

  const incentiveStats = useMemo(() => {
    let approved = 0;
    let paid = 0;
    let pending = 0;
    for (const inc of staffIncentives) {
      if (inc.status === 'paid') paid += Number(inc.amount) || 0;
      else if (inc.status === 'approved') approved += Number(inc.amount) || 0;
      else if (inc.status === 'pending' || inc.status === 'draft') {
        pending += Number(inc.amount) || 0;
      }
    }
    return {
      monthTotal: approved + paid,
      approvedOnly: approved,
      paid,
      pending,
    };
  }, [staffIncentives]);

  const attendanceSummary = useMemo(() => {
    const baseWorkDays = Array.isArray(staffMember.workDays)
      ? staffMember.workDays.length * 4
      : 22;
    const lateCount = staffAttendance.filter((a) => a.status === 'late').length;
    const excusedCount = staffAttendance.filter((a) => a.status === 'excused').length;
    const leaveCount = staffAttendance.filter((a) => a.status === 'leave').length;
    const offCount = staffAttendance.filter((a) => a.status === 'off').length + (7 - (staffMember.workDays?.length || 6)) * 4;
    return {
      totalWorkDays: baseWorkDays,
      offDays: offCount,
      excusedCount,
      leaveCount,
      lateCount,
    };
  }, [staffAttendance, staffMember.workDays]);

  const auditEntries = useMemo(() => {
    const staffLogs = getStaffAuditLogs(staffMember.id);
    const permLogs = getPermissionAuditLogs().filter((p) =>
      p.target.includes(staffMember.id) || p.target.includes(staffMember.name),
    );
    return [
      ...staffLogs.map((l) => ({
        id: l.id,
        actor: l.actor,
        note: isId ? l.noteId : l.noteEn,
        at: l.at,
      })),
      ...permLogs.map((p) => ({
        id: p.id,
        actor: p.actor,
        note: isId ? p.summaryId : p.summaryEn,
        at: p.at,
      })),
    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [staffMember.id, staffMember.name, isId]);

  const effectivePerms = useMemo(
    () => getStaffEffectivePermissions(staffMember),
    [staffMember],
  );
  const passwordPolicy = useMemo(
    () => getUserPasswordPolicyState(staffMember),
    [staffMember],
  );

  const primaryOutlet = outletsMap[staffMember.outletId]?.name || staffMember.outletId;
  const ratingLabel = getPerformanceRatingLabel(performance.score, lang);

  const tabs = [
    { id: 'overview', label: isId ? 'Identitas & Jadwal' : 'Identity & Schedule' },
    { id: 'performance', label: isId ? 'Performa Kerja' : 'Performance' },
    { id: 'incentives', label: isId ? 'Insentif' : 'Incentives' },
    { id: 'activity', label: isId ? 'Aktivitas & Audit' : 'Activity & Audit' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-profile-drawer-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl dark:bg-[#151B28]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-sm font-extrabold text-[#C24615] dark:bg-orange-950/70 dark:text-orange-300">
              {staffMember.initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="staff-profile-drawer-title"
                  className="truncate text-lg font-extrabold text-slate-900 dark:text-white"
                >
                  {staffMember.name}
                </h3>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  #{staffMember.id}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    staffMember.status === 'inactive'
                      ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {staffMember.status === 'inactive'
                    ? isId
                      ? 'Nonaktif'
                      : 'Inactive'
                    : isId
                      ? staffMember.statusBadgeId
                      : staffMember.statusBadgeEn}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {staffMember.position} • {primaryOutlet}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup profil staf' : 'Close staff profile'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label={isId ? 'Detail profil staf' : 'Staff profile sections'}
          className="flex gap-1.5 overflow-x-auto border-b border-slate-100 px-5 py-2.5 dark:border-slate-800 sm:px-6"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#C24615] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 sm:p-6">
          {activeTab === 'overview' && (
            <>
              {/* A. Identitas Staf */}
              <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isId ? 'Identitas & Penempatan Gerai' : 'Identity & Outlet Placement'}
                </h4>
                <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Role Operasional' : 'Role'}
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
                      {isId ? staffMember.roleId : staffMember.roleEn}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isId ? 'Tanggal Bergabung' : 'Joined Date'}
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatWibDate(staffMember.joinedAt, lang)}
                    </dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">{isId ? 'Kontak' : 'Phone'}</dt>
                      <dd className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                        {hasContactPermission
                          ? staffMember.phone || '-'
                          : isId
                            ? 'Terbatas (Butuh izin view)'
                            : 'Restricted'}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">Email</dt>
                      <dd className="truncate font-semibold text-slate-800 dark:text-slate-200">
                        {staffMember.email || '-'}
                      </dd>
                    </div>
                  </div>
                  <div className="sm:col-span-2 flex items-start gap-2">
                    <Building2 className="mt-0.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">
                        {isId ? 'Penempatan Gerai' : 'Outlet Assignment'}
                      </dt>
                      <dd className="mt-1 space-y-0.5">
                        <span className="inline-block rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {primaryOutlet}
                        </span>
                        {outletsMap[staffMember.outletId]?.address && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {outletsMap[staffMember.outletId].address}
                          </p>
                        )}
                      </dd>
                    </div>
                  </div>
                </dl>
              </section>

              {/* B. Jadwal & Presensi */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/30">
                <h4 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <CalendarClock className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
                  <span>{isId ? 'Jadwal Shift & Rekap Kehadiran' : 'Shift Schedule & Attendance'}</span>
                </h4>

                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {isId ? staffMember.shiftLabelId : staffMember.shiftLabelEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {isId ? 'Hari Kerja:' : 'Work Days:'}{' '}
                      {Array.isArray(staffMember.workDays)
                        ? staffMember.workDays.join(', ')
                        : '-'}
                    </p>
                  </div>
                  <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    {staffMember.isFlexibleShift
                      ? isId
                        ? 'Fleksibel'
                        : 'Flexible'
                      : `${staffMember.shiftStartTime} - ${staffMember.shiftEndTime} WIB`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {[
                    {
                      label: isId ? 'Hari Kerja' : 'Work Days',
                      val: attendanceSummary.totalWorkDays,
                    },
                    {
                      label: isId ? 'Hari Libur' : 'Off Days',
                      val: attendanceSummary.offDays,
                    },
                    {
                      label: isId ? 'Izin' : 'Excused',
                      val: attendanceSummary.excusedCount,
                    },
                    {
                      label: isId ? 'Cuti' : 'Leave',
                      val: attendanceSummary.leaveCount,
                    },
                    {
                      label: isId ? 'Terlambat' : 'Late',
                      val: attendanceSummary.lateCount,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {stat.label}
                      </p>
                      <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {stat.val}
                      </p>
                    </div>
                  ))}
                </div>

                {staffShifts.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {isId ? 'Penugasan Shift Terdaftar:' : 'Assigned Shifts:'}
                    </p>
                    <ul className="space-y-1.5">
                      {staffShifts.slice(0, 4).map((sh) => (
                        <li
                          key={sh.id}
                          className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                            {formatWibDate(sh.workDate, lang)}
                          </span>
                          <span className="text-slate-600 tabular-nums dark:text-slate-300">
                            {isId ? sh.shiftNameId : sh.shiftNameEn}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'performance' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-orange-200 bg-orange-50/60 p-4 dark:border-orange-900/40 dark:bg-orange-950/30">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#C24615] dark:text-orange-300">
                    {isId ? 'Skor Performa Terukur' : 'Measured Performance Score'}
                  </p>
                  <p className="mt-1 text-3xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                    {performance.score}%
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {ratingLabel} • {isId ? performance.formulaDoc.labelId : performance.formulaDoc.labelEn}
                  </p>
                </div>
                <Award className="h-10 w-10 text-[#C24615] dark:text-orange-400" aria-hidden="true" />
              </div>

              {/* Role-Specific Domain Metrics */}
              <div className="grid grid-cols-2 gap-3">
                {performance.track === 'cashier' && (
                  <>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Jumlah Transaksi' : 'Transactions'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.transactionsCount || 0}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Total Omzet Diproses' : 'Revenue Handled'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatRupiah(staffMember.metrics?.revenueHandled || 0, true)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Akurasi Kas' : 'Cash Accuracy'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {staffMember.metrics?.cashAccuracyPct ?? 100}%
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Waktu Pelayanan (SLA)' : 'Service Speed (SLA)'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.serviceTimeMin ?? 1.8} {isId ? 'mnt/nota' : 'min/trx'}
                      </p>
                    </div>
                  </>
                )}

                {performance.track === 'kitchen' && (
                  <>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Batch Produksi Selesai' : 'Production Batches'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.batchesCompleted || 0} Batch
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Ketepatan Target' : 'Target Achievement'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {staffMember.metrics?.batchTargetPct ?? 100}%
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Waste Bahan' : 'Material Waste'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.wasteRatePct ?? 0}%
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Kualitas Produksi' : 'Quality Score'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.qualityScore ?? 98}%
                      </p>
                    </div>
                  </>
                )}

                {performance.track === 'logistics' && (
                  <>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Jumlah Pengiriman' : 'Deliveries Completed'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.deliveriesCompleted || 0}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Ketepatan Waktu' : 'On-Time Rate'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {staffMember.metrics?.onTimeRatePct ?? 98}%
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Target Kuota' : 'Target Quota'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.deliveriesCompleted || 0} / {staffMember.metrics?.deliveriesTarget || 20}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isId ? 'Rating Layanan' : 'Service Rating'}
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {staffMember.metrics?.serviceRating ?? 4.8} / 5.0
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Formula Breakdown */}
              <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId ? 'Rincian Komponen & Bobot Skor' : 'Weighted Score Breakdown'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? performance.formulaDoc.formulaTextId : performance.formulaDoc.formulaTextEn}
                </p>
                <div className="mt-3 space-y-2.5">
                  {performance.breakdown.map((item) => {
                    const meta = performance.formulaDoc.weights.find((w) => w.key === item.key);
                    return (
                      <div key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {isId ? meta?.labelId : meta?.labelEn} ({item.weight}%)
                          </span>
                          <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
                            {item.value}%
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-[#C24615]"
                            style={{ width: `${Math.min(100, item.value)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'incentives' && (
            <section className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isId ? 'Disetujui Bulan Ini' : 'Approved This Month'}
                  </p>
                  <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                    {formatRupiah(incentiveStats.monthTotal, true)}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/40 dark:bg-emerald-950/30">
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                    {isId ? 'Sudah Dibayarkan' : 'Paid Out'}
                  </p>
                  <p className="mt-1 text-base font-extrabold text-emerald-800 tabular-nums dark:text-emerald-300">
                    {formatRupiah(incentiveStats.paid, true)}
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 dark:border-amber-900/40 dark:bg-amber-950/30">
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    {isId ? 'Menunggu Persetujuan' : 'Pending Approval'}
                  </p>
                  <p className="mt-1 text-base font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
                    {formatRupiah(incentiveStats.pending, true)}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Wallet className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
                  <span>{isId ? 'Riwayat Insentif Staf' : 'Staff Incentive History'}</span>
                </h4>
                {staffIncentives.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {isId
                      ? 'Belum ada catatan insentif pada periode ini.'
                      : 'No incentive entries recorded for this period.'}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {staffIncentives.map((inc) => (
                      <li
                        key={inc.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {isId ? inc.titleId : inc.titleEn}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {isId ? inc.metricSummaryId : inc.metricSummaryEn}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-extrabold text-[#C24615] tabular-nums dark:text-orange-400">
                            +{formatRupiah(inc.amount, true)}
                          </p>
                          <span className="mt-0.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {inc.status}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {activeTab === 'activity' && (
            <section className="space-y-4">
              <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isId ? 'Ringkasan Keamanan Akun (Tanpa Data Rahasia)' : 'Account Security Overview'}
                </h4>
                <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      {isId ? 'Login terakhir:' : 'Last login:'}{' '}
                      <strong className="tabular-nums">
                        {staffMember.lastLoginAt
                          ? formatWibDateTime(staffMember.lastLoginAt, lang)
                          : '-'}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>
                      {isId ? 'Akun Login Email:' : 'Email Login:'}{' '}
                      <strong>
                        {staffMember.email && passwordPolicy.passwordConfigured
                          ? passwordPolicy.mustChangeOnNextLogin
                            ? isId
                              ? 'Aktif (Wajib ganti saat login)'
                              : 'Active (Must change on login)'
                            : isId
                              ? 'Email & Password Aktif'
                              : 'Email & Password Active'
                          : isId
                            ? 'Email Belum Diatur'
                            : 'Email Not Set'}
                      </strong>
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {Object.entries(effectivePerms)
                    .filter(([, enabled]) => enabled)
                    .map(([cap]) => (
                      <span
                        key={cap}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>{cap}</span>
                      </span>
                    ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <History className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
                  <span>{isId ? 'Riwayat Presensi & Audit Trail' : 'Attendance & Audit History'}</span>
                </h4>
                <ul className="space-y-2">
                  {staffAttendance.map((att) => (
                    <li
                      key={att.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 tabular-nums dark:text-white">
                          {formatWibDate(att.workDate, lang)}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {att.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
                        In: {att.checkInAt ? formatWibTime(att.checkInAt) : '-'} • Out:{' '}
                        {att.checkOutAt ? formatWibTime(att.checkOutAt) : '-'}
                      </p>
                      {att.notes && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {att.notes}
                        </p>
                      )}
                    </li>
                  ))}
                  {auditEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {entry.actor}
                        </span>
                        <span className="text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                          {formatWibDateTime(entry.at, lang)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {entry.note}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditProfile(staffMember);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Edit Profil' : 'Edit Profile'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onChangeShift(staffMember);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Ubah Shift' : 'Change Shift'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('activity')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Lihat Riwayat' : 'View History'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onManagePermissions(staffMember);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#D9531E]"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Atur Hak Akses' : 'Manage Access'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
