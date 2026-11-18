import React, { useMemo, useState } from 'react';
import { Loader2, Shield, UserPlus } from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  PERMISSION_ROLES,
  STAFF_ROLES,
} from '../../constants/staffData';
import {
  generateNextStaffId,
  validateStaffPayload,
} from '../../services/staffService';
import { getTodayWibKey } from '../../utils/dateFormatter';

const WORKDAY_OPTIONS = [
  { id: 'Sen', labelId: 'Sen', labelEn: 'Mon' },
  { id: 'Sel', labelId: 'Sel', labelEn: 'Tue' },
  { id: 'Rab', labelId: 'Rab', labelEn: 'Wed' },
  { id: 'Kam', labelId: 'Kam', labelEn: 'Thu' },
  { id: 'Jum', labelId: 'Jum', labelEn: 'Fri' },
  { id: 'Sab', labelId: 'Sab', labelEn: 'Sat' },
  { id: 'Min', labelId: 'Min', labelEn: 'Sun' },
];

export default function AddStaffModal({
  editingStaff,
  existingStaff,
  outlets,
  shiftTemplates,
  onSave,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const isEdit = Boolean(editingStaff);

  const [form, setForm] = useState(() => {
    if (editingStaff) {
      return {
        id: editingStaff.id,
        name: editingStaff.name || '',
        phone: editingStaff.phone || '',
        email: editingStaff.email || '',
        outletId: editingStaff.outletId || outlets[0]?.id || 'OUTLET-001',
        assignedOutletIds: editingStaff.assignedOutletIds || [
          editingStaff.outletId || 'OUTLET-001',
        ],
        role: editingStaff.role || 'cashier',
        position: editingStaff.position || '',
        responsibility: editingStaff.responsibilityId || '',
        department: editingStaff.department || 'cashier',
        joinedAt: editingStaff.joinedAt || getTodayWibKey(),
        status: editingStaff.status || 'active',
        operationalStatus: editingStaff.operationalStatus || 'on_duty',
        defaultShiftId: editingStaff.defaultShiftId || 'SHIFT-MORNING',
        workDays: editingStaff.workDays || ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
        shiftStartTime: editingStaff.shiftStartTime || '08:00',
        shiftEndTime: editingStaff.shiftEndTime || '16:00',
        isFlexibleShift: Boolean(editingStaff.isFlexibleShift),
        drawerCode: editingStaff.drawerCode || 'Laci #01',
        permissionRole: editingStaff.permissionRole || 'cashier',
        cashierPin: '',
      };
    }

    return {
      id: generateNextStaffId(existingStaff),
      name: '',
      phone: '',
      email: '',
      outletId: outlets[0]?.id || 'OUTLET-001',
      assignedOutletIds: [outlets[0]?.id || 'OUTLET-001'],
      role: 'cashier',
      position: '',
      responsibility: '',
      department: 'cashier',
      joinedAt: getTodayWibKey(),
      status: 'active',
      operationalStatus: 'on_duty',
      defaultShiftId: 'SHIFT-MORNING',
      workDays: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
      shiftStartTime: '08:00',
      shiftEndTime: '16:00',
      isFlexibleShift: false,
      drawerCode: 'Laci #01',
      permissionRole: 'cashier',
      cashierPin: '',
    };
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const pinAllowedForRole = useMemo(
    () => ['owner', 'manager', 'supervisor', 'cashier'].includes(form.permissionRole),
    [form.permissionRole],
  );

  const handleRoleChange = (nextRole) => {
    const meta = STAFF_ROLES.find((r) => r.id === nextRole);
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      department: meta?.department || prev.department,
      permissionRole: meta?.permissionRole || prev.permissionRole,
      drawerCode:
        meta?.department === 'cashier' ? prev.drawerCode || 'Laci #01' : '-',
      cashierPin:
        ['owner', 'manager', 'supervisor', 'cashier'].includes(
          meta?.permissionRole || '',
        )
          ? prev.cashierPin
          : '',
    }));
  };

  const handleTemplateChange = (templateId) => {
    const tpl = shiftTemplates.find((t) => t.id === templateId);
    setForm((prev) => ({
      ...prev,
      defaultShiftId: templateId,
      shiftStartTime: tpl?.startTime || prev.shiftStartTime,
      shiftEndTime: tpl?.endTime || prev.shiftEndTime,
      isFlexibleShift: tpl?.shiftType === 'flexible',
    }));
  };

  const toggleWorkDay = (dayId) => {
    setForm((prev) => {
      const exists = prev.workDays.includes(dayId);
      const nextDays = exists
        ? prev.workDays.filter((d) => d !== dayId)
        : [...prev.workDays, dayId];
      return { ...prev, workDays: nextDays };
    });
  };

  const toggleSecondaryOutlet = (outletId) => {
    setForm((prev) => {
      if (outletId === prev.outletId) return prev;
      const exists = prev.assignedOutletIds.includes(outletId);
      const nextIds = exists
        ? prev.assignedOutletIds.filter((id) => id !== outletId)
        : [...prev.assignedOutletIds, outletId];
      return { ...prev, assignedOutletIds: nextIds };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    const validation = validateStaffPayload(
      form,
      existingStaff,
      isEdit ? editingStaff.id : null,
      lang,
    );
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSaving(true);
    try {
      await onSave(form, isEdit);
      onClose();
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal menyimpan data anggota staf.'
            : 'Failed to save staff member.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const inputCls =
    'h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400';

  return (
    <InventoryModalShell
      titleId="add-staff-modal-title"
      title={
        isEdit
          ? isId
            ? `Edit Anggota Staf (${editingStaff.name})`
            : `Edit Staff Member (${editingStaff.name})`
          : isId
            ? 'Tambah Anggota Staf Baru'
            : 'Add New Staff Member'
      }
      subtitle={
        isId
          ? 'Lengkapi informasi operasional, pembagian shift, serta peran akses sistem gerai.'
          : 'Configure operational role, shift schedule, and store system access.'
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* 1. Informasi Pribadi */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <UserPlus className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
            <span>{isId ? '1. Informasi Pribadi' : '1. Personal Information'}</span>
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="staff-form-name"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Nama Lengkap' : 'Full Name'} <span className="text-rose-600">*</span>
              </label>
              <input
                id="staff-form-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder={isId ? 'Contoh: Larasati Kusuma' : 'e.g. Larasati Kusuma'}
                className={inputCls}
              />
              {errors.name && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="staff-form-id"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'ID Staf Otomatis' : 'Staff ID'} <span className="text-rose-600">*</span>
              </label>
              <input
                id="staff-form-id"
                type="text"
                value={form.id}
                disabled={isEdit}
                onChange={(e) =>
                  setForm((p) => ({ ...p, id: e.target.value.toUpperCase() }))
                }
                className={`${inputCls} tabular-nums uppercase`}
              />
              {errors.id && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {errors.id}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="staff-form-phone"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Nomor Telepon / WhatsApp' : 'Phone Number'}
              </label>
              <input
                id="staff-form-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="08xx-xxxx-xxxx"
                className={`${inputCls} tabular-nums`}
              />
              {errors.phone && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {errors.phone}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="staff-form-email"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Email Login (Opsional)' : 'Login Email (Optional)'}
              </label>
              <input
                id="staff-form-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="nama@pumpkinutfood.id"
                className={inputCls}
              />
              {errors.email && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {errors.email}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 2. Informasi Pekerjaan & Multi-Outlet */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {isId ? '2. Informasi Pekerjaan & Penempatan Gerai' : '2. Employment & Outlet Placement'}
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="staff-form-outlet"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Gerai Utama' : 'Primary Outlet'} <span className="text-rose-600">*</span>
              </label>
              <select
                id="staff-form-outlet"
                value={form.outletId}
                onChange={(e) => {
                  const nextOutlet = e.target.value;
                  setForm((p) => ({
                    ...p,
                    outletId: nextOutlet,
                    assignedOutletIds: Array.from(
                      new Set([nextOutlet, ...p.assignedOutletIds]),
                    ),
                  }));
                }}
                className={inputCls}
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="staff-form-role"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Role Operasional' : 'Operational Role'} <span className="text-rose-600">*</span>
              </label>
              <select
                id="staff-form-role"
                value={form.role}
                onChange={(e) => handleRoleChange(e.target.value)}
                className={inputCls}
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isId ? r.labelId : r.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="staff-form-dept"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Departemen' : 'Department'}
              </label>
              <select
                id="staff-form-dept"
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                className={inputCls}
              >
                <option value="cashier">{isId ? 'Kasir & Kas' : 'Cashier & Register'}</option>
                <option value="kitchen">{isId ? 'Dapur & Produksi' : 'Kitchen & Production'}</option>
                <option value="logistics">{isId ? 'Logistik & Kurir' : 'Logistics & Courier'}</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="staff-form-position"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Jabatan & Posisi' : 'Job Position'} <span className="text-rose-600">*</span>
              </label>
              <input
                id="staff-form-position"
                type="text"
                value={form.position}
                onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
                placeholder={isId ? 'Contoh: Kasir Shift Pagi & FoH' : 'e.g. Morning Shift Cashier'}
                className={inputCls}
              />
              {errors.position && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {errors.position}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="staff-form-joined"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Tanggal Bergabung' : 'Joined Date'}
              </label>
              <input
                id="staff-form-joined"
                type="date"
                value={form.joinedAt}
                onChange={(e) => setForm((p) => ({ ...p, joinedAt: e.target.value }))}
                className={`${inputCls} tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="staff-form-resp"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Tugas Utama / Area Laci' : 'Primary Focus / Drawer'}
              </label>
              <input
                id="staff-form-resp"
                type="text"
                value={form.responsibility}
                onChange={(e) =>
                  setForm((p) => ({ ...p, responsibility: e.target.value }))
                }
                placeholder={isId ? 'Contoh: Laci Kas #02 & GoFood' : 'e.g. Drawer #02 & GoFood'}
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="staff-form-opstatus"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Status Operasional' : 'Operational Status'}
              </label>
              <select
                id="staff-form-opstatus"
                value={form.operationalStatus}
                onChange={(e) =>
                  setForm((p) => ({ ...p, operationalStatus: e.target.value }))
                }
                className={inputCls}
              >
                <option value="on_duty">{isId ? 'Sedang Bertugas' : 'On Duty'}</option>
                <option value="active_pos">{isId ? 'Aktif POS' : 'Active POS'}</option>
                <option value="off">{isId ? 'Libur / Off' : 'Off Duty'}</option>
                <option value="excused">{isId ? 'Izin' : 'Excused'}</option>
                <option value="leave">{isId ? 'Cuti' : 'On Leave'}</option>
              </select>
            </div>
          </div>

          {outlets.length > 1 && (
            <div className="mt-3 border-t border-slate-200/70 pt-3 dark:border-slate-800">
              <p className="mb-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {isId ? 'Penugasan Gerai Tambahan (Multi-Outlet):' : 'Additional Outlet Assignments:'}
              </p>
              <div className="flex flex-wrap gap-2">
                {outlets.map((o) => {
                  const isPrimary = o.id === form.outletId;
                  const checked = form.assignedOutletIds.includes(o.id);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      disabled={isPrimary}
                      onClick={() => toggleSecondaryOutlet(o.id)}
                      className={`min-h-[34px] rounded-xl border px-3 py-1 text-[11px] font-bold transition-colors ${
                        checked
                          ? 'border-[#C24615] bg-orange-50 text-[#C24615] dark:border-orange-500/50 dark:bg-orange-950/50 dark:text-orange-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {o.shortName} {isPrimary ? (isId ? '(Utama)' : '(Primary)') : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 3. Pengaturan Shift */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {isId ? '3. Pengaturan Shift Default & Hari Kerja' : '3. Default Shift & Work Days'}
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="staff-form-shift"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Shift Default' : 'Default Shift'}
              </label>
              <select
                id="staff-form-shift"
                value={form.defaultShiftId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className={inputCls}
              >
                {shiftTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {isId ? tpl.nameId : tpl.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="staff-form-start"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Jam Mulai' : 'Start Time'}
              </label>
              <input
                id="staff-form-start"
                type="time"
                value={form.shiftStartTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, shiftStartTime: e.target.value }))
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="staff-form-end"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Jam Selesai' : 'End Time'}
              </label>
              <input
                id="staff-form-end"
                type="time"
                value={form.shiftEndTime}
                onChange={(e) =>
                  setForm((p) => ({ ...p, shiftEndTime: e.target.value }))
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>
          </div>

          {errors.shiftTime && (
            <p className="mt-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {errors.shiftTime}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Hari Kerja Aktif' : 'Active Work Days'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {WORKDAY_OPTIONS.map((day) => {
                  const active = form.workDays.includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => toggleWorkDay(day.id)}
                      aria-pressed={active}
                      className={`min-h-[36px] min-w-[42px] rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                        active
                          ? 'border-[#C24615] bg-[#C24615] text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {isId ? day.labelId : day.labelEn}
                    </button>
                  );
                })}
              </div>
              {errors.workDays && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {errors.workDays}
                </p>
              )}
            </div>

            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={form.isFlexibleShift}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isFlexibleShift: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-[#C24615]"
              />
              <span>{isId ? 'Status Shift Fleksibel' : 'Flexible Shift Mode'}</span>
            </label>
          </div>
        </section>

        {/* 4. Akses Sistem & Keamanan PIN */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            <Shield className="h-3.5 w-3.5 text-[#C24615]" aria-hidden="true" />
            <span>{isId ? '4. Akses Sistem & Keamanan PIN' : '4. System Access & PIN Security'}</span>
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="staff-form-permrole"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Role Hak Akses' : 'Permission Role'}
              </label>
              <select
                id="staff-form-permrole"
                value={form.permissionRole}
                onChange={(e) =>
                  setForm((p) => ({ ...p, permissionRole: e.target.value }))
                }
                className={inputCls}
              >
                {PERMISSION_ROLES.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {isId ? pr.labelId : pr.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="staff-form-status"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Status Akun' : 'Account Status'}
              </label>
              <select
                id="staff-form-status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className={inputCls}
              >
                <option value="active">{isId ? 'Aktif' : 'Active'}</option>
                <option value="inactive">{isId ? 'Nonaktif (Arsip)' : 'Inactive (Archived)'}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="staff-form-pin"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'PIN Kasir Baru (4-6 Digit)' : 'New Cashier PIN (4-6 Digits)'}
              </label>
              <input
                id="staff-form-pin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                disabled={!pinAllowedForRole}
                value={form.cashierPin}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    cashierPin: e.target.value.replace(/\D/g, ''),
                  }))
                }
                placeholder={
                  pinAllowedForRole
                    ? isId
                      ? 'Opsional, di-hash aman'
                      : 'Optional, securely hashed'
                    : isId
                      ? 'Tidak aktif untuk peran ini'
                      : 'Disabled for this role'
                }
                className={`${inputCls} tabular-nums`}
              />
              {errors.cashierPin && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {errors.cashierPin}
                </p>
              )}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            {isId
              ? 'Keamanan: PIN kasir tidak pernah disimpan dalam bentuk plaintext atau di localStorage.'
              : 'Security: Cashier PINs are never stored in plaintext or written to localStorage.'}
          </p>
        </section>

        {submitError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {submitError}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] disabled:opacity-60"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>
              {isEdit
                ? isId
                  ? 'Simpan Perubahan Staf'
                  : 'Save Staff Changes'
                : isId
                  ? 'Simpan Anggota Staf'
                  : 'Add Staff Member'}
            </span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
