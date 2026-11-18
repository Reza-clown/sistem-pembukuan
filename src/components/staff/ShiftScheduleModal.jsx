import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Copy,
  History,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  addDaysToDateKey,
  calculateShiftDurationHours,
  formatDayNumber,
  formatMonthYearLabel,
  formatWeekdayShort,
  formatWibDateTime,
  getCurrentMonthPeriodKey,
  getMonthDateKeys,
  getTodayWibKey,
  getWeekDateKeys,
} from '../../utils/dateFormatter';
import {
  getShiftAuditLogs,
  getTodayShiftCoverageWarnings,
} from '../../services/shiftService';

export default function ShiftScheduleModal({
  initialStaff = null,
  staffList,
  outlets,
  shiftTemplates,
  shiftAssignments,
  onAssignOrMoveShift,
  onDuplicateSchedule,
  onSaveShiftTemplate,
  onDeleteUnusedTemplate,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const todayKey = getTodayWibKey();

  const [viewMode, setViewMode] = useState('weekly'); // 'weekly' | 'monthly' | 'templates' | 'audit'
  const [anchorDate, setAnchorDate] = useState(todayKey);
  const [activeMonth, setActiveMonth] = useState(() => getCurrentMonthPeriodKey());
  const [selectedStaffId, setSelectedStaffId] = useState(
    initialStaff?.id || staffList[0]?.id || '',
  );
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    initialStaff?.defaultShiftId || shiftTemplates[1]?.id || shiftTemplates[0]?.id || '',
  );
  const [assignStatus, setAssignStatus] = useState('scheduled');
  const [editingAssignmentId, setEditingAssignmentId] = useState(null);
  const [duplicateTargetDate, setDuplicateTargetDate] = useState(() =>
    addDaysToDateKey(todayKey, 1),
  );

  // Template form state
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [tplForm, setTplForm] = useState({
    nameId: '',
    shiftType: 'day',
    startTime: '11:00',
    endTime: '19:00',
    breakMinutes: 45,
    minStaff: 1,
    outletId: outlets[0]?.id || 'OUTLET-001',
    status: 'active',
  });

  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const weekDates = useMemo(() => getWeekDateKeys(anchorDate), [anchorDate]);
  const monthDates = useMemo(() => getMonthDateKeys(activeMonth), [activeMonth]);
  const coverageWarnings = useMemo(
    () =>
      getTodayShiftCoverageWarnings(
        shiftTemplates,
        shiftAssignments,
        selectedDate,
        'all',
      ),
    [shiftTemplates, shiftAssignments, selectedDate],
  );
  const auditLogs = viewMode === 'audit' ? getShiftAuditLogs() : [];

  const activeStaff = useMemo(
    () => staffList.filter((m) => m.status !== 'inactive'),
    [staffList],
  );

  const handleSubmitAssignment = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      const targetStaff = staffList.find((s) => s.id === selectedStaffId);
      await onAssignOrMoveShift({
        assignmentId: editingAssignmentId,
        staffId: selectedStaffId,
        staffName: targetStaff?.name || selectedStaffId,
        outletId: targetStaff?.outletId || 'OUTLET-001',
        templateId: selectedTemplateId,
        workDate: selectedDate,
        status: assignStatus,
      });
      setEditingAssignmentId(null);
      setFeedback({
        type: 'success',
        text: isId
          ? `Jadwal shift ${targetStaff?.name || ''} pada ${selectedDate} berhasil diperbarui.`
          : `Shift schedule for ${targetStaff?.name || ''} on ${selectedDate} saved.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan jadwal shift.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDuplicateDay = async () => {
    if (isBusy) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      const res = await onDuplicateSchedule(selectedDate, duplicateTargetDate, 'all');
      setFeedback({
        type: 'success',
        text: isId
          ? `${res.copiedCount} jadwal shift disalin dari ${selectedDate} ke ${duplicateTargetDate}.`
          : `Copied ${res.copiedCount} shifts from ${selectedDate} to ${duplicateTargetDate}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menduplikasi jadwal.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setFeedback(null);
    setIsBusy(true);
    try {
      await onSaveShiftTemplate(tplForm, editingTemplateId);
      setEditingTemplateId(null);
      setTplForm({
        nameId: '',
        shiftType: 'day',
        startTime: '11:00',
        endTime: '19:00',
        breakMinutes: 45,
        minStaff: 1,
        outletId: outlets[0]?.id || 'OUTLET-001',
        status: 'active',
      });
      setFeedback({
        type: 'success',
        text: isId
          ? 'Master shift berhasil disimpan.'
          : 'Shift template saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan master shift.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteTemplate = async (tplId) => {
    setFeedback(null);
    try {
      await onDeleteUnusedTemplate(tplId);
      setFeedback({
        type: 'success',
        text: isId
          ? 'Template shift yang belum digunakan berhasil dihapus.'
          : 'Unused shift template deleted.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Template shift tidak dapat dihapus.',
      });
    }
  };

  const inputCls =
    'h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-900 focus:border-[#C24615] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <InventoryModalShell
      titleId="shift-schedule-modal-title"
      title={isId ? 'Manajemen Jadwal Shift Tim' : 'Team Shift Schedule Manager'}
      subtitle={
        isId
          ? 'Atur penugasan shift mingguan & bulanan, cegah bentrok jam kerja, dan pantau kecukupan staf.'
          : 'Assign weekly & monthly shifts, block overlapping schedules, and monitor minimum staffing.'
      }
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Top Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {[
              { id: 'weekly', label: isId ? 'Jadwal Mingguan' : 'Weekly View' },
              { id: 'monthly', label: isId ? 'Jadwal Bulanan' : 'Monthly View' },
              { id: 'templates', label: isId ? 'Master Shift' : 'Shift Templates' },
              { id: 'audit', label: isId ? 'Audit Jadwal' : 'Audit Trail' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                onClick={() => setViewMode(tab.id)}
                className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === tab.id
                    ? 'bg-[#C24615] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {coverageWarnings.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isId
                  ? `${coverageWarnings.length} shift belum memenuhi staf minimum pada ${selectedDate}`
                  : `${coverageWarnings.length} shifts below minimum staffing on ${selectedDate}`}
              </span>
            </div>
          )}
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

        {/* Quick Assignment & Duplicate Bar */}
        {(viewMode === 'weekly' || viewMode === 'monthly') && (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40 lg:grid-cols-12">
            <form
              onSubmit={handleSubmitAssignment}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-5 lg:col-span-9"
            >
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Anggota Staf' : 'Staff Member'}
                </label>
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className={inputCls}
                >
                  {activeStaff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.roleId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Tanggal Kerja' : 'Work Date'}
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setAnchorDate(e.target.value);
                  }}
                  className={`${inputCls} tabular-nums`}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Pilih Shift' : 'Shift Template'}
                </label>
                <select
                  value={selectedTemplateId}
                  disabled={assignStatus === 'off'}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className={inputCls}
                >
                  {shiftTemplates
                    .filter((t) => t.status === 'active')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {isId ? t.nameId : t.nameEn}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isId ? 'Status Penugasan' : 'Status'}
                </label>
                <select
                  value={assignStatus}
                  onChange={(e) => setAssignStatus(e.target.value)}
                  className={inputCls}
                >
                  <option value="scheduled">{isId ? 'Terjadwal' : 'Scheduled'}</option>
                  <option value="active">{isId ? 'Aktif Bertugas' : 'Active'}</option>
                  <option value="off">{isId ? 'Libur / Off' : 'Off Duty'}</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#C24615] px-3 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-60"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {editingAssignmentId
                      ? isId
                        ? 'Pindah Shift'
                        : 'Move Shift'
                      : isId
                        ? 'Assign Shift'
                        : 'Assign Shift'}
                  </span>
                </button>
              </div>
            </form>

            {/* Duplicate Day Schedule */}
            <div className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {isId ? `Duplikasi Jadwal (${selectedDate}) ke:` : `Duplicate (${selectedDate}) to:`}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={duplicateTargetDate}
                  onChange={(e) => setDuplicateTargetDate(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
                <button
                  type="button"
                  onClick={handleDuplicateDay}
                  disabled={isBusy}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Salin' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Weekly Matrix */}
        {viewMode === 'weekly' && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                  <th className="py-3 pl-4 pr-3">{isId ? 'STAF' : 'STAFF'}</th>
                  {weekDates.map((dk) => (
                    <th
                      key={dk}
                      className={`px-2 py-3 text-center tabular-nums ${
                        dk === todayKey ? 'text-[#C24615] dark:text-orange-400' : ''
                      }`}
                    >
                      <div>{formatWeekdayShort(dk, lang)}</div>
                      <div className="text-[10px] font-semibold opacity-75">{dk.slice(5)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeStaff.slice(0, 10).map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                    <td className="py-2.5 pl-4 pr-3">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {member.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {isId ? member.roleId : member.roleEn}
                      </p>
                    </td>
                    {weekDates.map((dk) => {
                      const assigned = shiftAssignments.find(
                        (a) => a.staffId === member.id && a.workDate === dk,
                      );
                      return (
                        <td key={dk} className="p-1.5 text-center align-middle">
                          {assigned ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAssignmentId(assigned.id);
                                setSelectedStaffId(member.id);
                                setSelectedDate(dk);
                                if (assigned.templateId !== 'OFF') {
                                  setSelectedTemplateId(assigned.templateId);
                                }
                                setAssignStatus(assigned.status);
                              }}
                              className={`w-full rounded-lg border px-1.5 py-1 text-[10px] font-bold transition-colors ${
                                assigned.status === 'off'
                                  ? 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                  : 'border-orange-200 bg-orange-50 text-[#C24615] hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-950/50 dark:text-orange-300'
                              }`}
                            >
                              {assigned.status === 'off'
                                ? 'OFF'
                                : `${assigned.startTime}-${assigned.endTime}`}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAssignmentId(null);
                                setSelectedStaffId(member.id);
                                setSelectedDate(dk);
                                setSelectedTemplateId(member.defaultShiftId);
                                setAssignStatus('scheduled');
                              }}
                              className="w-full rounded-lg border border-dashed border-slate-200 py-1 text-[10px] font-medium text-slate-400 hover:border-[#C24615] hover:text-[#C24615] dark:border-slate-700 dark:hover:border-orange-400"
                            >
                              +
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Monthly Calendar Grid */}
        {viewMode === 'monthly' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <CalendarDays className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
                <span>{formatMonthYearLabel(activeMonth, lang)}</span>
              </h4>
              <input
                type="month"
                value={activeMonth}
                onChange={(e) => setActiveMonth(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
              {monthDates.map((dk) => {
                const dayShifts = shiftAssignments.filter(
                  (a) => a.workDate === dk && a.status !== 'off',
                );
                const isSelected = dk === selectedDate;
                return (
                  <button
                    key={dk}
                    type="button"
                    onClick={() => setSelectedDate(dk)}
                    className={`flex min-h-[74px] flex-col justify-between rounded-xl border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#C24615] bg-orange-50/70 dark:border-orange-500 dark:bg-orange-950/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatDayNumber(dk)}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        {formatWeekdayShort(dk, lang)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-[#C24615] tabular-nums dark:text-orange-300">
                      {dayShifts.length} {isId ? 'Shift' : 'Shifts'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Master Shift Templates CRUD */}
        {viewMode === 'templates' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <form
              onSubmit={handleSaveTemplate}
              className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40 lg:col-span-5"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {editingTemplateId
                  ? isId
                    ? 'Edit Template Shift'
                    : 'Edit Shift Template'
                  : isId
                    ? 'Tambah Template Shift Baru'
                    : 'Add New Shift Template'}
              </h4>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Nama Shift' : 'Shift Name'}
                </label>
                <input
                  type="text"
                  required
                  value={tplForm.nameId}
                  onChange={(e) => setTplForm((p) => ({ ...p, nameId: e.target.value }))}
                  placeholder={isId ? 'Contoh: Shift Malam (21:00-02:00)' : 'e.g. Night Shift'}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Jenis Shift' : 'Shift Type'}
                  </label>
                  <select
                    value={tplForm.shiftType}
                    onChange={(e) =>
                      setTplForm((p) => ({ ...p, shiftType: e.target.value }))
                    }
                    className={inputCls}
                  >
                    <option value="morning">{isId ? 'Shift Pagi' : 'Morning'}</option>
                    <option value="day">{isId ? 'Shift Siang' : 'Midday'}</option>
                    <option value="afternoon">{isId ? 'Shift Sore' : 'Afternoon'}</option>
                    <option value="night">{isId ? 'Shift Malam' : 'Night'}</option>
                    <option value="flexible">{isId ? 'Shift Fleksibel' : 'Flexible'}</option>
                    <option value="on_call">On-Call</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Gerai' : 'Outlet'}
                  </label>
                  <select
                    value={tplForm.outletId}
                    onChange={(e) =>
                      setTplForm((p) => ({ ...p, outletId: e.target.value }))
                    }
                    className={inputCls}
                  >
                    {outlets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.shortName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Jam Mulai' : 'Start'}
                  </label>
                  <input
                    type="time"
                    value={tplForm.startTime}
                    onChange={(e) =>
                      setTplForm((p) => ({ ...p, startTime: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Jam Selesai' : 'End'}
                  </label>
                  <input
                    type="time"
                    value={tplForm.endTime}
                    onChange={(e) =>
                      setTplForm((p) => ({ ...p, endTime: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Break (Menit)' : 'Break (Min)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={tplForm.breakMinutes}
                    onChange={(e) =>
                      setTplForm((p) => ({ ...p, breakMinutes: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Min. Staf' : 'Min Staff'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={tplForm.minStaff}
                    onChange={(e) =>
                      setTplForm((p) => ({ ...p, minStaff: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                {editingTemplateId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTemplateId(null);
                      setTplForm({
                        nameId: '',
                        shiftType: 'day',
                        startTime: '11:00',
                        endTime: '19:00',
                        breakMinutes: 45,
                        minStaff: 1,
                        outletId: outlets[0]?.id || 'OUTLET-001',
                        status: 'active',
                      });
                    }}
                    className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isBusy}
                  className="min-h-[38px] flex-1 rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E]"
                >
                  {editingTemplateId
                    ? isId
                      ? 'Perbarui Shift'
                      : 'Update Shift'
                    : isId
                      ? 'Tambah Shift'
                      : 'Add Shift'}
                </button>
              </div>
            </form>

            <div className="space-y-2 lg:col-span-7">
              {shiftTemplates.map((tpl) => {
                const netHours = calculateShiftDurationHours(
                  tpl.startTime,
                  tpl.endTime,
                  tpl.breakMinutes,
                );
                return (
                  <div
                    key={tpl.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 p-3.5 dark:border-slate-800"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {isId ? tpl.nameId : tpl.nameEn}
                        </p>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                          {tpl.id}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {tpl.startTime} - {tpl.endTime} • Break {tpl.breakMinutes}m ({netHours}j efektif) • Min {tpl.minStaff}{' '}
                        {isId ? 'staf' : 'staff'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTemplateId(tpl.id);
                          setTplForm({
                            nameId: tpl.nameId,
                            shiftType: tpl.shiftType,
                            startTime: tpl.startTime,
                            endTime: tpl.endTime,
                            breakMinutes: tpl.breakMinutes,
                            minStaff: tpl.minStaff,
                            outletId: tpl.outletId,
                            status: tpl.status,
                          });
                        }}
                        aria-label={`${isId ? 'Edit shift' : 'Edit shift'} ${tpl.nameId}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        aria-label={`${isId ? 'Hapus shift' : 'Delete shift'} ${tpl.nameId}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Shift Audit Trail */}
        {viewMode === 'audit' && (
          <ul className="space-y-2">
            {auditLogs.map((log) => (
              <li
                key={log.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 p-3.5 text-xs dark:border-slate-800"
              >
                <div className="flex items-start gap-2.5">
                  <History className="mt-0.5 h-4 w-4 text-[#C24615]" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {isId ? log.noteId : log.noteEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {log.actor}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {formatWibDateTime(log.at, lang)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </InventoryModalShell>
  );
}
