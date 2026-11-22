import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
} from '../../constants/staffData';
import {
  evaluatePasswordStrength,
  validateNewUserAccount,
} from '../../utils/userAccessValidation';

export default function CreateUserModal({
  existingUsers,
  roleMatrix,
  onCreateUser,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    position: '',
    status: 'active',
    permissionRole: 'cashier',
    newPassword: '',
    confirmPassword: '',
    mustChangeOnNextLogin: true,
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const selectedRoleMeta = useMemo(
    () =>
      PERMISSION_ROLES.find((r) => r.id === form.permissionRole) ||
      PERMISSION_ROLES[3],
    [form.permissionRole],
  );

  const defaultRoleCaps = useMemo(
    () => roleMatrix[form.permissionRole] || {},
    [roleMatrix, form.permissionRole],
  );

  const strength = useMemo(
    () => evaluatePasswordStrength(form.newPassword),
    [form.newPassword],
  );

  const handleFieldBlur = (fieldName) => {
    const check = validateNewUserAccount(form, existingUsers, lang);
    setErrors((prev) => ({
      ...prev,
      [fieldName]: check.errors[fieldName] || '',
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    const check = validateNewUserAccount(form, existingUsers, lang);
    if (!check.isValid) {
      setErrors(check.errors);
      setSubmitError(Object.values(check.errors)[0] || '');
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSaving(true);
    try {
      await onCreateUser(form);
      onClose();
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isId
            ? 'Gagal menambahkan akun pengguna baru.'
            : 'Failed to create user account.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const inputCls =
    'h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400';

  return (
    <InventoryModalShell
      titleId="create-user-modal-title"
      title={isId ? 'Tambah Akun Pengguna Baru' : 'Create New User Account'}
      subtitle={
        isId
          ? 'Buat akun login sistem berbasis email, tentukan role akses awal, dan atur password awal.'
          : 'Create an email-based login account, assign an initial role, and set an initial password.'
      }
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* 1. Informasi Dasar */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
            <UserPlus className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
            <span>{isId ? '1. Informasi Dasar' : '1. Basic Information'}</span>
          </h4>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-user-name"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Nama Lengkap' : 'Full Name'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <input
                id="create-user-name"
                type="text"
                value={form.name}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'create-user-name-err' : undefined}
                onChange={(e) => {
                  setForm((p) => ({ ...p, name: e.target.value }));
                  if (errors.name) setErrors((p) => ({ ...p, name: '' }));
                }}
                onBlur={() => handleFieldBlur('name')}
                placeholder={isId ? 'Nama lengkap pengguna' : 'User full name'}
                className={inputCls}
              />
              {errors.name && (
                <p
                  id="create-user-name-err"
                  className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                >
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-user-email"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Email Login Sistem' : 'System Login Email'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <input
                id="create-user-email"
                type="email"
                autoComplete="email"
                value={form.email}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'create-user-email-err' : undefined}
                onChange={(e) => {
                  setForm((p) => ({ ...p, email: e.target.value }));
                  if (errors.email) setErrors((p) => ({ ...p, email: '' }));
                }}
                onBlur={() => handleFieldBlur('email')}
                placeholder="nama@pumpkinutfood.id"
                className={inputCls}
              />
              {errors.email && (
                <p
                  id="create-user-email-err"
                  className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                >
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-user-phone"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Nomor Telepon / WhatsApp' : 'Phone / WhatsApp'}
              </label>
              <input
                id="create-user-phone"
                type="tel"
                value={form.phone}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'create-user-phone-err' : undefined}
                onChange={(e) => {
                  setForm((p) => ({ ...p, phone: e.target.value }));
                  if (errors.phone) setErrors((p) => ({ ...p, phone: '' }));
                }}
                onBlur={() => handleFieldBlur('phone')}
                placeholder="08xx-xxxx-xxxx"
                className={`${inputCls} tabular-nums`}
              />
              {errors.phone && (
                <p
                  id="create-user-phone-err"
                  className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                >
                  {errors.phone}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-user-position"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Jabatan / Posisi' : 'Position / Title'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <input
                id="create-user-position"
                type="text"
                value={form.position}
                aria-invalid={Boolean(errors.position)}
                aria-describedby={
                  errors.position ? 'create-user-position-err' : undefined
                }
                onChange={(e) => {
                  setForm((p) => ({ ...p, position: e.target.value }));
                  if (errors.position) setErrors((p) => ({ ...p, position: '' }));
                }}
                onBlur={() => handleFieldBlur('position')}
                placeholder={isId ? 'Contoh: Supervisor Gerai' : 'e.g. Outlet Supervisor'}
                className={inputCls}
              />
              {errors.position && (
                <p
                  id="create-user-position-err"
                  className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                >
                  {errors.position}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 2. Role & Akses Awal */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
            <span>{isId ? '2. Role & Akses Awal' : '2. Initial Role & Permissions'}</span>
          </h4>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-user-role"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Role RBAC' : 'RBAC Role'}
              </label>
              <select
                id="create-user-role"
                value={form.permissionRole}
                onChange={(e) =>
                  setForm((p) => ({ ...p, permissionRole: e.target.value }))
                }
                className={inputCls}
              >
                {PERMISSION_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isId ? r.labelId : r.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="create-user-status"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Status Akun Awal' : 'Initial Account Status'}
              </label>
              <select
                id="create-user-status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className={inputCls}
              >
                <option value="active">{isId ? 'Aktif' : 'Active'}</option>
                <option value="inactive">{isId ? 'Nonaktif' : 'Inactive'}</option>
              </select>
            </div>
          </div>

          <p className="mt-2.5 text-[11px] text-slate-600 dark:text-slate-300">
            {isId ? selectedRoleMeta.descId : selectedRoleMeta.descEn}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {PERMISSION_CAPABILITIES.filter((cap) => defaultRoleCaps[cap.id]).map(
              (cap) => (
                <span
                  key={cap.id}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>{isId ? cap.labelId : cap.labelEn}</span>
                </span>
              ),
            )}
          </div>
        </section>

        {/* 3. Password Awal */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
            <KeyRound className="h-4 w-4 text-[#C24615]" aria-hidden="true" />
            <span>{isId ? '3. Password Awal Akun' : '3. Initial Account Password'}</span>
          </h4>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-user-password"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Password' : 'Password'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  id="create-user-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.newPassword}
                  aria-invalid={Boolean(errors.newPassword)}
                  aria-describedby={
                    errors.newPassword ? 'create-user-password-err' : undefined
                  }
                  onChange={(e) => {
                    setForm((p) => ({ ...p, newPassword: e.target.value }));
                    if (errors.newPassword) {
                      setErrors((p) => ({ ...p, newPassword: '' }));
                    }
                  }}
                  onBlur={() => handleFieldBlur('newPassword')}
                  placeholder={
                    isId ? 'Minimal 8 karakter dengan huruf dan angka' : 'Min 8 chars, letters & numbers'
                  }
                  className={`${inputCls} pr-11`}
                />
                <button
                  type="button"
                  aria-pressed={showNewPassword}
                  aria-label={
                    showNewPassword
                      ? isId
                        ? 'Sembunyikan password'
                        : 'Hide password'
                      : isId
                        ? 'Tampilkan password'
                        : 'Show password'
                  }
                  onClick={() => setShowNewPassword((v) => !v)}
                  className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.newPassword && (
                <p
                  id="create-user-password-err"
                  className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                >
                  {errors.newPassword}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-user-confirm-password"
                className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isId ? 'Konfirmasi Password' : 'Confirm Password'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  id="create-user-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={
                    errors.confirmPassword
                      ? 'create-user-confirm-password-err'
                      : undefined
                  }
                  onChange={(e) => {
                    setForm((p) => ({ ...p, confirmPassword: e.target.value }));
                    if (errors.confirmPassword) {
                      setErrors((p) => ({ ...p, confirmPassword: '' }));
                    }
                  }}
                  onBlur={() => handleFieldBlur('confirmPassword')}
                  placeholder={isId ? 'Ulangi password' : 'Re-enter password'}
                  className={`${inputCls} pr-11`}
                />
                <button
                  type="button"
                  aria-pressed={showConfirmPassword}
                  aria-label={
                    showConfirmPassword
                      ? isId
                        ? 'Sembunyikan konfirmasi password'
                        : 'Hide password confirmation'
                      : isId
                        ? 'Tampilkan konfirmasi password'
                        : 'Show password confirmation'
                  }
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p
                  id="create-user-confirm-password-err"
                  className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                >
                  {errors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          <ul className="mt-3 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-3">
            {[
              {
                ok: strength.checks.minLength && strength.checks.maxLength,
                label: isId ? '8 hingga 72 karakter' : '8 to 72 characters',
              },
              {
                ok: strength.checks.hasLetter,
                label: isId ? 'Mengandung huruf (A-Z)' : 'Contains letter (A-Z)',
              },
              {
                ok: strength.checks.hasNumber,
                label: isId ? 'Mengandung angka (0-9)' : 'Contains number (0-9)',
              },
            ].map((req) => (
              <li
                key={req.label}
                className={`flex items-center gap-1.5 font-semibold ${
                  req.ok
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {req.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{req.label}</span>
              </li>
            ))}
          </ul>

          <label className="mt-3 flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={form.mustChangeOnNextLogin}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  mustChangeOnNextLogin: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-[#C24615]"
            />
            <span>
              {isId
                ? 'Wajibkan pengguna mengganti password saat login pertama'
                : 'Require user to change password on first login'}
            </span>
          </label>
        </section>

        {submitError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {submitError}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#C24615] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isId ? 'Buat Akun Pengguna' : 'Create User Account'}</span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
