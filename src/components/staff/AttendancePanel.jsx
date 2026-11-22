import React, { useMemo, useState } from 'react';
import {
  Coffee,
  History,
  LogIn,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  formatWibDate,
  formatWibDateTime,
  formatWibTime,
  getTodayWibKey,
} from '../../utils/dateFormatter';
import {
  getAttendanceAuditLogs,
  getStaffTodayAttendance,
} from '../../services/attendanceService';

const STATUS_LABELS = {
  present: { id: 'Hadir', en: 'Present', cls: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  late: { id: 'Terlambat', en: 'Late', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  excused: { id: 'Izin', en: 'Excused', cls: 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' },
  leave: { id: 'Cuti', en: 'Leave', cls: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' },
  off: { id: 'Libur', en: 'Off', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  absent: { id: 'Tidak Hadir', en: 'Absent', cls: 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' },
};

export default function AttendancePanel({
  initialStaff = null,
  staffList,
  attendanceLogs,
  canEditStatus,
  onCheckIn,
  onBreakAction,
  onCheckOut,
  onManualStatusUpdate,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const todayKey = getTodayWibKey();
  const [tab, setTab] = useState('today'); // 'today' | 'history' | 'audit'
  const [selectedStaffId, setSelectedStaffId] = useState(
    initialStaff?.id || staffList[0]?.id || '',
  );
  const [manualStatus, setManualStatus] = useState('excused');
  const [manualNote, setManualNote] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const activeStaff = useMemo(
    () => staffList.filter((m) => m.status !== 'inactive'),
    [staffList],
  );
  const selectedStaff = useMemo(
    () => staffList.find((m) => m.id === selectedStaffId) || activeStaff[0],
    [staffList, selectedStaffId, activeStaff],
  );
  const auditLogs = tab === 'audit' ? getAttendanceAuditLogs() : [];

  const filteredHistory = useMemo(
    () =>
      attendanceLogs.filter(
        (log) => statusFilter === 'all' || log.status === statusFilter,
      ),
    [attendanceLogs, statusFilter],
  );

  const runAction = async (key, fn) => {
    setFeedback(null);
    setBusyId(key);
    try {
      await fn();
      setFeedback({
        type: 'success',
        text: isId ? 'Catatan presensi WIB berhasil disimpan.' : 'WIB attendance saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mencatat presensi.',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStaff) return;
    await runAction('manual', async () => {
      await onManualStatusUpdate({
        staffMember: selectedStaff,
        workDate: todayKey,
        nextStatus: manualStatus,
        notes: manualNote,
      });
      setManualNote('');
    });
  };

  return (
    <InventoryModalShell
      titleId="attendance-panel-title"
      title={isId ? 'Presensi & Kehadiran Staf (WIB)' : 'Staff Attendance & Timeclock (WIB)'}
      subtitle={
        isId
          ? 'Catat check-in, istirahat, check-out, keterlambatan, dan koreksi kehadiran dengan jejak audit.'
          : 'Log check-in, break intervals, check-out, tardiness, and audited attendance overrides.'
      }
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Honest Demo Notice */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isId
                ? 'Mode Presensi Demo Lokal: pencatatan waktu menggunakan zona waktu WIB tanpa verifikasi GPS atau biometrik perangkat keras.'
                : 'Local Demo Attendance Mode: timestamps logged in WIB without hardware biometric or geolocation verification.'}
            </span>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3 dark:border-slate-800">
          {[
            { id: 'today', label: isId ? 'Sesi Hari Ini' : 'Today Session' },
            { id: 'history', label: isId ? 'Riwayat Presensi' : 'Attendance History' },
            { id: 'audit', label: isId ? 'Audit Koreksi' : 'Audit Trail' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === item.id
                  ? 'bg-[#C24615] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {tab === 'today' && (
          <div className="space-y-4">
            {/* Staff Clock-In/Out Table */}
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {activeStaff.map((member) => {
                const todayLog = getStaffTodayAttendance(member.id, attendanceLogs, todayKey);
                const hasIn = Boolean(todayLog?.checkInAt);
                const hasOut = Boolean(todayLog?.checkOutAt);
                const onBreak = Boolean(todayLog?.breakStartAt && !todayLog?.breakEndAt);
                const statusMeta = todayLog
                  ? STATUS_LABELS[todayLog.status] || STATUS_LABELS.present
                  : member.operationalStatus === 'off'
                    ? STATUS_LABELS.off
                    : null;

                return (
                  <div
                    key={member.id}
                    className={`flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      selectedStaff?.id === member.id
                        ? 'border-[#C24615] bg-orange-50/40 dark:border-orange-500/50 dark:bg-orange-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedStaffId(member.id)}
                      className="text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {member.name}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          #{member.id}
                        </span>
                        {statusMeta && (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusMeta.cls}`}>
                            {isId ? statusMeta.id : statusMeta.en}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {isId ? member.shiftLabelId : member.shiftLabelEn}
                        {hasIn && ` • In: ${formatWibTime(todayLog.checkInAt)}`}
                        {onBreak && ` • ${isId ? 'Sedang Istirahat' : 'On Break'}`}
                        {hasOut && ` • Out: ${formatWibTime(todayLog.checkOutAt)}`}
                        {todayLog?.lateMinutes > 0 && ` • +${todayLog.lateMinutes}m`}
                      </p>
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={hasIn || busyId === member.id}
                        onClick={() =>
                          runAction(member.id, () =>
                            onCheckIn({
                              staffMember: member,
                              shiftStartTime: member.shiftStartTime,
                            }),
                          )
                        }
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                      >
                        <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Check-in</span>
                      </button>

                      {hasIn && !hasOut && (
                        <button
                          type="button"
                          disabled={busyId === member.id}
                          onClick={() =>
                            runAction(member.id, () =>
                              onBreakAction({
                                staffMember: member,
                                action: onBreak ? 'end' : 'start',
                              }),
                            )
                          }
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                        >
                          <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {onBreak
                              ? isId
                                ? 'Selesai Istirahat'
                                : 'End Break'
                              : isId
                                ? 'Mulai Istirahat'
                                : 'Start Break'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={!hasIn || hasOut || busyId === member.id}
                        onClick={() =>
                          runAction(member.id, () =>
                            onCheckOut({ staffMember: member }),
                          )
                        }
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Check-out</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Audited Manual Status Form */}
            {canEditStatus && selectedStaff && (
              <form
                onSubmit={handleManualSubmit}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40"
              >
                <p className="mb-2.5 text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId
                    ? `Koreksi Status Kehadiran Manual: ${selectedStaff.name}`
                    : `Manual Attendance Adjustment: ${selectedStaff.name}`}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <select
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="present">{isId ? 'Hadir' : 'Present'}</option>
                    <option value="late">{isId ? 'Terlambat' : 'Late'}</option>
                    <option value="excused">{isId ? 'Izin' : 'Excused'}</option>
                    <option value="leave">{isId ? 'Cuti' : 'On Leave'}</option>
                    <option value="off">{isId ? 'Libur' : 'Off'}</option>
                    <option value="absent">{isId ? 'Tidak Hadir' : 'Absent'}</option>
                  </select>

                  <input
                    type="text"
                    required
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder={
                      isId
                        ? 'Wajib isi alasan koreksi (audit trail)...'
                        : 'Required adjustment reason (audit trail)...'
                    }
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:col-span-2"
                  />

                  <button
                    type="submit"
                    disabled={busyId === 'manual'}
                    className="h-10 rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E]"
                  >
                    {isId ? 'Simpan Status' : 'Update Status'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Filter Status Kehadiran' : 'Filter Attendance Status'}
              </p>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{isId ? 'Semua Status' : 'All Statuses'}</option>
                <option value="present">{isId ? 'Hadir' : 'Present'}</option>
                <option value="late">{isId ? 'Terlambat' : 'Late'}</option>
                <option value="excused">{isId ? 'Izin' : 'Excused'}</option>
                <option value="leave">{isId ? 'Cuti' : 'Leave'}</option>
                <option value="off">{isId ? 'Libur' : 'Off'}</option>
                <option value="absent">{isId ? 'Tidak Hadir' : 'Absent'}</option>
              </select>
            </div>

            <ul className="space-y-2 max-h-[360px] overflow-y-auto">
              {filteredHistory.map((log) => {
                const st = staffList.find((m) => m.id === log.staffId);
                const badge = STATUS_LABELS[log.status] || STATUS_LABELS.present;
                return (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {st?.name || log.staffId}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                          {isId ? badge.id : badge.en}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {formatWibDate(log.workDate, lang)} • In:{' '}
                        {log.checkInAt ? formatWibTime(log.checkInAt) : '-'} • Out:{' '}
                        {log.checkOutAt ? formatWibTime(log.checkOutAt) : '-'}
                      </p>
                      {log.notes && (
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                          {log.notes}
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] font-medium text-slate-400">
                      {log.source}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {tab === 'audit' && (
          <ul className="space-y-2 max-h-[380px] overflow-y-auto">
            {auditLogs.map((entry) => (
              <li
                key={entry.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div className="flex items-start gap-2">
                  <History className="mt-0.5 h-4 w-4 text-[#C24615]" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {entry.staffName}: {isId ? entry.noteId : entry.noteEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {isId ? 'Dicatat oleh:' : 'Actor:'} {entry.actor}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                  {formatWibDateTime(entry.at, lang)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </InventoryModalShell>
  );
}
