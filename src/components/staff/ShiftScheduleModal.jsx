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
    'h-9 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none';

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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-divider)] pb-3">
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
                    ? 'bg-[var(--app-primary)] text-white hover:bg-[var(--app-primary-hover)]'
                    : 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {coverageWarnings.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-1.5 text-[11px] font-bold text-[var(--app-warning-text)]">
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
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Quick Assignment & Duplicate Bar */}
        {(viewMode === 'weekly' || viewMode === 'monthly') && (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 lg:grid-cols-12">
            <form
              onSubmit={handleSubmitAssignment}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-5 lg:col-span-9"
            >
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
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
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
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
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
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
                <label className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]">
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
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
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
            <div className="flex flex-col justify-between gap-2 border-t border-[var(--app-divider)] pt-3 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
              <label className="block text-[11px] font-bold text-[var(--app-text-secondary)]">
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
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]"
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
          <div className="overflow-x-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)]">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold text-[var(--app-text-secondary)]">
                  <th className="py-3 pl-4 pr-3">{isId ? 'STAF' : 'STAFF'}</th>
                  {weekDates.map((dk) => (
                    <th
                      key={dk}
                      className={`px-2 py-3 text-center tabular-nums ${
                        dk === todayKey ? 'text-[var(--app-primary-accent)]' : ''
                      }`}
                    >
                      <div>{formatWeekdayShort(dk, lang)}</div>
                      <div className="text-[10px] font-semibold opacity-75">{dk.slice(5)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-divider)]">
                {activeStaff.slice(0, 10).map((member) => (
                  <tr key={member.id} className="hover:bg-[var(--app-surface-secondary)]">
                    <td className="py-2.5 pl-4 pr-3">
                      <p className="text-xs font-bold text-[var(--app-text-primary)]">
                        {member.name}
                      </p>
                      <p className="text-[10px] text-[var(--app-text-secondary)]">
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
                                  ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]'
                                  : 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] hover:opacity-90'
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
                              className="w-full rounded-lg border border-dashed border-[var(--app-border)] py-1 text-[10px] font-medium text-[var(--app-text-muted)] hover:border-[var(--app-primary-accent)] hover:text-[var(--app-primary-accent)]"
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
              <h4 className="flex items-center gap-2 text-sm font-extrabold text-[var(--app-text-primary)]">
                <CalendarDays className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
                <span>{formatMonthYearLabel(activeMonth, lang)}</span>
              </h4>
              <input
                type="month"
                value={activeMonth}
                onChange={(e) => setActiveMonth(e.target.value)}
                className="h-9 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold text-[var(--app-text-primary)]"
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
                        ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]'
                        : 'border-[var(--app-border)] bg-[var(--app-card-bg)] hover:bg-[var(--app-surface-secondary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
                        {formatDayNumber(dk)}
                      </span>
                      <span className="text-[10px] text-[var(--app-text-secondary)]">
                        {formatWeekdayShort(dk, lang)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-[var(--app-primary-accent)] tabular-nums">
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
              className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 lg:col-span-5"
            >
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {editingTemplateId
                  ? isId
                    ? 'Edit Template Shift'
                    : 'Edit Shift Template'
                  : isId
                    ? 'Tambah Template Shift Baru'
                    : 'Add New Shift Template'}
              </h4>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]">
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
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]">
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
                  <span className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]">
                    {isId ? 'Gerai' : 'Outlet'}
                  </span>
                  <div className="flex h-10 items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)]">
                    <span className="truncate">{outlets[0]?.shortName || 'Khas Cepu'}</span>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]">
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
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]">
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
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]">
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
                  <label className="mb-1 block text-xs font-bold text-[var(--app-text-primary)]">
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
                    className="min-h-[38px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-xs font-bold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isBusy}
                  className="min-h-[38px] flex-1 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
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
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                          {isId ? tpl.nameId : tpl.nameEn}
                        </p>
                        <span className="rounded-md bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                          {tpl.id}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--app-text-secondary)] tabular-nums">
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
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        aria-label={`${isId ? 'Hapus shift' : 'Delete shift'} ${tpl.nameId}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-danger-border)] text-[var(--app-danger-text)] hover:bg-[var(--app-danger-bg)]"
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
                className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3.5 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <History className="mt-0.5 h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-[var(--app-text-primary)]">
                      {isId ? log.noteId : log.noteEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                      {log.actor}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-[var(--app-text-muted)] tabular-nums">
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
