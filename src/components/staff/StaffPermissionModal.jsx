import React, { useMemo, useState } from 'react';
import {
  Check,
  History,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
} from '../../constants/staffData';
import {
  getPermissionAuditLogs,
  getRolePermissionsMatrix,
  getStaffAuthorizedOutlets,
  getStaffEffectivePermissions,
  getStaffPinPolicyState,
  resolvePermissionRoleForStaff,
} from '../../services/permissionService';
import { formatWibDateTime } from '../../utils/dateFormatter';

export function SopSecurityCard({ onOpenPermissions, lang, copy }) {
  const isId = lang === 'ID';
  return (
    <section
      aria-labelledby="sop-pin-heading"
      className="rounded-2xl border border-[#FDE2CE] bg-[#FFF8F2] p-5 shadow-xs transition-colors dark:border-orange-500/30 dark:bg-[#1C1815]"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFE7D6] text-[#C24615] dark:bg-orange-950/80 dark:text-orange-300"
        >
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2
            id="sop-pin-heading"
            className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {copy.sopTitle}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {copy.sopDesc}
          </p>
          <div className="mt-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenPermissions}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C24615] transition-colors hover:text-[#D9531E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-orange-300"
            >
              <span>{copy.sopButton}</span>
              <span aria-hidden="true">&rarr;</span>
            </button>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {isId ? 'v2.4 SOP' : 'SOP v2.4'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function StaffPermissionModal({
  initialStaff = null,
  staffList,
  outlets,
  onToggleRoleCapability,
  onSaveStaffPermissions,
  onRotateStaffPin,
  onVerifyPinDemo,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [tab, setTab] = useState(initialStaff ? 'staff' : 'matrix'); // 'matrix' | 'staff' | 'audit'
  const [matrixVersion, setMatrixVersion] = useState(0);
  const [selectedStaffId, setSelectedStaffId] = useState(
    initialStaff?.id || staffList[1]?.id || staffList[0]?.id || '',
  );

  const selectedStaff = useMemo(
    () => staffList.find((s) => s.id === selectedStaffId) || staffList[0],
    [staffList, selectedStaffId],
  );

  const [staffRoleOverride, setStaffRoleOverride] = useState(() =>
    resolvePermissionRoleForStaff(selectedStaff),
  );
  const [staffCaps, setStaffCaps] = useState(() =>
    getStaffEffectivePermissions(selectedStaff),
  );
  const [staffOutlets, setStaffOutlets] = useState(() =>
    getStaffAuthorizedOutlets(selectedStaff),
  );

  const [newPin, setNewPin] = useState('');
  const [testPin, setTestPin] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const roleMatrix = useMemo(() => {
    void matrixVersion;
    return getRolePermissionsMatrix();
  }, [matrixVersion]);

  const pinPolicy = useMemo(() => {
    void matrixVersion;
    return getStaffPinPolicyState(selectedStaff);
  }, [selectedStaff, matrixVersion]);

  const auditLogs = useMemo(() => {
    void matrixVersion;
    return getPermissionAuditLogs();
  }, [matrixVersion]);

  const handleSelectStaff = (staffId) => {
    const target = staffList.find((s) => s.id === staffId);
    setSelectedStaffId(staffId);
    setStaffRoleOverride(resolvePermissionRoleForStaff(target));
    setStaffCaps(getStaffEffectivePermissions(target));
    setStaffOutlets(getStaffAuthorizedOutlets(target));
    setNewPin('');
    setTestPin('');
    setFeedback(null);
  };

  const handleRoleToggle = async (roleId, capId) => {
    if (roleId === 'owner' && (capId === 'view' || capId === 'staff_management')) {
      setFeedback({
        type: 'error',
        text: isId
          ? 'Role Owner tidak dapat dicabut izin manajemen utamanya.'
          : 'Core Owner permissions cannot be revoked.',
      });
      return;
    }
    setFeedback(null);
    const currentVal = Boolean(roleMatrix[roleId]?.[capId]);
    try {
      await onToggleRoleCapability(roleId, { [capId]: !currentVal });
      setMatrixVersion((v) => v + 1);
      setFeedback({
        type: 'success',
        text: isId
          ? `Matriks izin role "${roleId}" berhasil diperbarui.`
          : `Role "${roleId}" permission updated.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal memperbarui matriks role.',
      });
    }
  };

  const handleSaveStaffAccess = async (e) => {
    e.preventDefault();
    if (!selectedStaff || isSaving) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      await onSaveStaffPermissions({
        staffId: selectedStaff.id,
        staffName: selectedStaff.name,
        permissionRole: staffRoleOverride,
        capabilities: staffCaps,
        authorizedOutlets: staffOutlets,
      });
      setMatrixVersion((v) => v + 1);
      setFeedback({
        type: 'success',
        text: isId
          ? `Hak akses & batas gerai untuk ${selectedStaff.name} berhasil disimpan.`
          : `Permissions & outlet scope saved for ${selectedStaff.name}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan hak akses staf.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetPin = async (e) => {
    e.preventDefault();
    if (!selectedStaff) return;
    setFeedback(null);
    try {
      await onRotateStaffPin(selectedStaff.id, selectedStaff.name, newPin);
      setNewPin('');
      setMatrixVersion((v) => v + 1);
      setFeedback({
        type: 'success',
        text: isId
          ? `PIN kasir ${selectedStaff.name} berhasil di-hash dan diperbarui untuk sesi aktif.`
          : `Cashier PIN hashed and updated for ${selectedStaff.name}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mengatur PIN kasir.',
      });
    }
  };

  const handleTestPin = async (e) => {
    e.preventDefault();
    if (!selectedStaff) return;
    setFeedback(null);
    try {
      await onVerifyPinDemo(selectedStaff.id, selectedStaff.name, testPin);
      setTestPin('');
      setMatrixVersion((v) => v + 1);
      setFeedback({
        type: 'success',
        text: isId
          ? `Verifikasi PIN kasir ${selectedStaff.name} berhasil.`
          : `Cashier PIN verified for ${selectedStaff.name}.`,
      });
    } catch (err) {
      setTestPin('');
      setMatrixVersion((v) => v + 1);
      setFeedback({
        type: 'error',
        text: err?.message || 'Verifikasi PIN gagal.',
      });
    }
  };

  return (
    <InventoryModalShell
      titleId="permission-modal-title"
      title={isId ? 'Kelola Hak Akses (RBAC) & Keamanan PIN' : 'Access Control (RBAC) & PIN Security'}
      subtitle={
        isId
          ? 'Atur otorisasi per peran, batasan akses multi-gerai, dan rotasi hash PIN kasir.'
          : 'Configure role permissions, multi-outlet data isolation, and hashed cashier PINs.'
      }
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Security Policy Banner */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#C24615]" aria-hidden="true" />
          <p>
            {isId
              ? 'Prinsip Least Privilege: validasi izin wajib ditegakkan pada API backend saat integrasi produksi. Mode demo ini memvalidasi izin melalui service layer serta tidak pernah menyimpan PIN atau token di localStorage.'
              : 'Least Privilege: backend API enforces all permissions in production. Demo mode validates via service layer and never persists raw PINs or tokens in localStorage.'}
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3 dark:border-slate-800">
          {[
            { id: 'matrix', label: isId ? 'Matriks Role (6 Peran)' : 'Role Matrix (6 Roles)' },
            { id: 'staff', label: isId ? 'Izin & PIN Per Staf' : 'Staff Access & PIN' },
            { id: 'audit', label: isId ? 'Audit Trail Keamanan' : 'Security Audit' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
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

        {/* Tab 1: Role Permission Matrix */}
        {tab === 'matrix' && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                  <th className="py-3 pl-4 pr-3">{isId ? 'KEMAMPUAN AKSES' : 'CAPABILITY'}</th>
                  {PERMISSION_ROLES.map((role) => (
                    <th key={role.id} className="px-2.5 py-3 text-center">
                      {isId ? role.labelId : role.labelEn}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {PERMISSION_CAPABILITIES.map((cap) => (
                  <tr key={cap.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                    <td className="py-2.5 pl-4 pr-3 text-xs font-bold text-slate-800 dark:text-slate-200">
                      {isId ? cap.labelId : cap.labelEn}
                    </td>
                    {PERMISSION_ROLES.map((role) => {
                      const enabled = Boolean(roleMatrix[role.id]?.[cap.id]);
                      return (
                        <td key={`${role.id}-${cap.id}`} className="px-2.5 py-2.5 text-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            aria-label={`${role.labelId}: ${cap.labelId}`}
                            onClick={() => handleRoleToggle(role.id, cap.id)}
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                              enabled
                                ? 'border-[#C24615] bg-[#C24615] text-white'
                                : 'border-slate-200 bg-slate-50 text-transparent hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Per-Staff Permission Overrides, Outlet Scope & PIN */}
        {tab === 'staff' && selectedStaff && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <form
              onSubmit={handleSaveStaffAccess}
              className="space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800 lg:col-span-7"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Pilih Anggota Staf' : 'Select Staff'}
                  </label>
                  <select
                    value={selectedStaffId}
                    onChange={(e) => handleSelectStaff(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (#{s.id} - {s.position})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isId ? 'Role Akses' : 'Access Role'}
                  </label>
                  <select
                    value={staffRoleOverride}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setStaffRoleOverride(nextRole);
                      setStaffCaps({ ...(roleMatrix[nextRole] || {}) });
                    }}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {PERMISSION_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {isId ? r.labelId : r.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Batas Akses Data Gerai (Multi-Outlet Scope)' : 'Authorized Outlet Data Scope'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {outlets.map((o) => {
                    const checked = staffOutlets.includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setStaffOutlets((prev) => {
                            if (prev.includes(o.id)) {
                              return prev.length > 1 ? prev.filter((id) => id !== o.id) : prev;
                            }
                            return [...prev, o.id];
                          });
                        }}
                        className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold ${
                          checked
                            ? 'border-[#C24615] bg-orange-50 text-[#C24615] dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300'
                            : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {o.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isId ? 'Izin Spesifik Akun' : 'Account Specific Capabilities'}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PERMISSION_CAPABILITIES.map((cap) => {
                    const checked = Boolean(staffCaps[cap.id]);
                    return (
                      <label
                        key={cap.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:text-slate-200"
                      >
                        <span>{isId ? cap.labelId : cap.labelEn}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setStaffCaps((p) => ({ ...p, [cap.id]: e.target.checked }))
                          }
                          className="h-4 w-4 accent-[#C24615]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[40px] w-full rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                {isId ? 'Simpan Hak Akses Staf' : 'Save Staff Permissions'}
              </button>
            </form>

            {/* PIN Rotation & Rate-Limited Verification */}
            <div className="space-y-4 lg:col-span-5">
              <form
                onSubmit={handleSetPin}
                className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
                    {isId ? 'Atur / Rotasi PIN Kasir' : 'Set / Rotate Cashier PIN'}
                  </h4>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {pinPolicy.pinConfigured
                    ? isId
                      ? 'Status: PIN terkonfigurasi sebagai hash satu arah.'
                      : 'Status: PIN configured as one-way hash.'
                    : isId
                      ? 'Status: Belum ada PIN kasir diatur pada sesi ini.'
                      : 'Status: No PIN hash active in this session.'}
                </p>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="new-password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder={isId ? 'Masukkan 4-6 digit PIN baru' : 'Enter 4-6 digit new PIN'}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="min-h-[38px] w-full rounded-xl bg-[#121621] px-4 text-xs font-bold text-white hover:bg-[#1E2436] dark:bg-[#C24615]"
                >
                  {isId ? 'Hash & Simpan PIN Baru' : 'Hash & Save PIN'}
                </button>
              </form>

              <form
                onSubmit={handleTestPin}
                className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isId ? 'Uji Verifikasi PIN & Batas Percobaan (Max 3x)' : 'Test PIN Verification & Rate Limit'}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId
                    ? `Percobaan gagal saat ini: ${pinPolicy.failedAttempts}/3${pinPolicy.isLocked ? ' (DIKUNCI 15 MENIT)' : ''}`
                    : `Failed attempts: ${pinPolicy.failedAttempts}/3${pinPolicy.isLocked ? ' (LOCKED 15M)' : ''}`}
                </p>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="off"
                  value={testPin}
                  onChange={(e) => setTestPin(e.target.value.replace(/\D/g, ''))}
                  placeholder={isId ? 'Uji PIN kasir' : 'Verify cashier PIN'}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {isId ? 'Verifikasi PIN' : 'Verify PIN'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Tab 3: Audit Trail */}
        {tab === 'audit' && (
          <ul className="space-y-2 max-h-[380px] overflow-y-auto">
            {auditLogs.map((log) => (
              <li
                key={log.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div className="flex items-start gap-2">
                  <History className="mt-0.5 h-4 w-4 text-[#C24615]" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {isId ? log.summaryId : log.summaryEn}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {log.actor} • {log.target}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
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
