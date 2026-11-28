import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RotateCcw,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  PERMISSION_CAPABILITIES,
  PERMISSION_ROLES,
} from '../../constants/staffData';
import {
  getStaffEffectivePermissions,
  getUserPasswordPolicyState,
  resolvePermissionRoleForStaff,
} from '../../services/permissionService';
import { formatWibDateTime } from '../../utils/dateFormatter';
import {
  evaluatePasswordStrength,
  validateBasicUserInfo,
  validatePasswordChange,
} from '../../utils/userAccessValidation';

const TABS = [
  { id: 'basic', labelId: 'Informasi Dasar', labelEn: 'Basic Info', Icon: UserCog },
  {
    id: 'permissions',
    labelId: 'Role & Permissions',
    labelEn: 'Role & Permissions',
    Icon: ShieldCheck,
  },
  { id: 'password', labelId: 'Ganti Password', labelEn: 'Change Password', Icon: KeyRound },
];

export default function UserAccountEditorModal({
  user,
  allUsers,
  initialTab = 'basic',
  roleMatrix,
  primaryOutlet,
  onSaveBasicInfo,
  onSavePermissions,
  onResetPermissionsToDefault,
  onUpdatePassword,
  onSendPasswordResetEmail = null,
  onClose,
  lang,
}) {
  const isId = lang === 'ID';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [policyVersion, setPolicyVersion] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const tabButtonRefs = useRef({});

  // Tab 1: Basic Info state
  const [basicForm, setBasicForm] = useState(() => ({
    name: user.name || '',
    email: user.email || '',
    phone: user.phone || '',
    position: user.position || '',
    status: user.status === 'inactive' ? 'inactive' : 'active',
  }));
  const [basicErrors, setBasicErrors] = useState({});
  const [savingBasic, setSavingBasic] = useState(false);

  // Tab 2: Role & Permissions state
  const initialRole = resolvePermissionRoleForStaff(user);
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [capabilities, setCapabilities] = useState(() =>
    getStaffEffectivePermissions(user),
  );
  const [savingPerms, setSavingPerms] = useState(false);

  // Tab 3: Password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [mustChangeOnNextLogin, setMustChangeOnNextLogin] = useState(
    () => getUserPasswordPolicyState(user).mustChangeOnNextLogin,
  );
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordResetFallback, setPasswordResetFallback] = useState(null);
  const [sendingResetEmail, setSendingResetEmail] = useState(false);

  const passwordPolicy = useMemo(() => {
    void policyVersion;
    return getUserPasswordPolicyState(user);
  }, [user, policyVersion]);

  const roleMeta = useMemo(
    () => PERMISSION_ROLES.find((r) => r.id === selectedRole) || PERMISSION_ROLES[3],
    [selectedRole],
  );

  const roleDefaults = useMemo(
    () => roleMatrix[selectedRole] || {},
    [roleMatrix, selectedRole],
  );

  const customOverrideSummary = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const cap of PERMISSION_CAPABILITIES) {
      const curr = Boolean(capabilities[cap.id]);
      const def = Boolean(roleDefaults[cap.id]);
      if (curr && !def) added += 1;
      else if (!curr && def) removed += 1;
    }
    return {
      isCustom: added + removed > 0,
      added,
      removed,
    };
  }, [capabilities, roleDefaults]);

  const strength = useMemo(
    () => evaluatePasswordStrength(newPassword),
    [newPassword],
  );

  const isPrimaryOwner =
    user.permissionRole === 'owner' || user.role === 'owner';

  const handleTabKeyDown = (event, currentIndex) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIndex =
      event.key === 'ArrowRight'
        ? (currentIndex + 1) % TABS.length
        : (currentIndex - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    setFeedback(null);
    tabButtonRefs.current[nextTab.id]?.focus();
  };

  const handleBasicBlur = (fieldName) => {
    const check = validateBasicUserInfo(basicForm, allUsers, user.id, lang);
    setBasicErrors((prev) => ({
      ...prev,
      [fieldName]: check.errors[fieldName] || '',
    }));
  };

  const handleBasicSubmit = async (event) => {
    event.preventDefault();
    if (savingBasic) return;
    const check = validateBasicUserInfo(basicForm, allUsers, user.id, lang);
    if (!check.isValid) {
      setBasicErrors(check.errors);
      setFeedback({
        type: 'error',
        text: Object.values(check.errors)[0],
      });
      return;
    }

    setBasicErrors({});
    setFeedback(null);
    setSavingBasic(true);
    try {
      await onSaveBasicInfo(user.id, basicForm);
      setFeedback({
        type: 'success',
        text: isId
          ? `Informasi dasar untuk ${basicForm.name.trim()} berhasil diperbarui.`
          : `Basic info updated for ${basicForm.name.trim()}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || (isId ? 'Gagal menyimpan informasi dasar.' : 'Failed to save basic info.'),
      });
    } finally {
      setSavingBasic(false);
    }
  };

  const handleRoleChange = (nextRole) => {
    if (isPrimaryOwner) return;
    setSelectedRole(nextRole);
    setCapabilities({ ...(roleMatrix[nextRole] || {}) });
    setFeedback(null);
  };

  const handleSavePermissions = async (event) => {
    event.preventDefault();
    if (savingPerms) return;
    setSavingPerms(true);
    setFeedback(null);
    try {
      await onSavePermissions({
        staffId: user.id,
        staffName: basicForm.name.trim() || user.name,
        permissionRole: selectedRole,
        capabilities,
        authorizedOutlets: [primaryOutlet.id],
      });
      setPolicyVersion((v) => v + 1);
      setFeedback({
        type: 'success',
        text: isId
          ? `Role & permissions untuk ${user.name} berhasil disimpan.`
          : `Role & permissions saved for ${user.name}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err?.message ||
          (isId ? 'Gagal menyimpan role dan permissions.' : 'Failed to save permissions.'),
      });
    } finally {
      setSavingPerms(false);
    }
  };

  const handleResetToDefault = async () => {
    if (savingPerms) return;
    setSavingPerms(true);
    setFeedback(null);
    try {
      await onResetPermissionsToDefault(user.id, user.name, selectedRole);
      setCapabilities({ ...(roleMatrix[selectedRole] || {}) });
      setPolicyVersion((v) => v + 1);
      setFeedback({
        type: 'success',
        text: isId
          ? `Izin ${user.name} dikembalikan ke default role ${roleMeta.labelId}.`
          : `Permissions reset to ${roleMeta.labelEn} defaults.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mereset izin ke default role.',
      });
    } finally {
      setSavingPerms(false);
    }
  };

  const handlePasswordBlur = (fieldName) => {
    if (!newPassword && !confirmPassword) return;
    const check = validatePasswordChange({ newPassword, confirmPassword }, lang);
    setPasswordErrors((prev) => ({
      ...prev,
      [fieldName]: check.errors[fieldName] || '',
    }));
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (savingPassword) return;
    const check = validatePasswordChange({ newPassword, confirmPassword }, lang);
    if (!check.isValid) {
      setPasswordErrors(check.errors);
      setFeedback({
        type: 'error',
        text: Object.values(check.errors)[0],
      });
      return;
    }

    setPasswordErrors({});
    setPasswordResetFallback(null);
    setFeedback(null);
    setSavingPassword(true);
    try {
      await onUpdatePassword({
        staffId: user.id,
        staffName: basicForm.name.trim() || user.name,
        email: basicForm.email.trim() || user.email,
        newPassword,
        confirmPassword,
        mustChangeOnNextLogin,
      });
      setNewPassword('');
      setConfirmPassword('');
      setPolicyVersion((v) => v + 1);
      setFeedback({
        type: 'success',
        text: isId
          ? `Password login untuk ${user.name} berhasil diperbarui.`
          : `Login password updated for ${user.name}.`,
      });
    } catch (err) {
      if (err?.canFallbackResetEmail && err?.targetEmail && onSendPasswordResetEmail) {
        setPasswordResetFallback({ email: err.targetEmail });
      }
      setFeedback({
        type: 'error',
        text: err?.message || (isId ? 'Gagal memperbarui password.' : 'Failed to update password.'),
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    const targetEmail = passwordResetFallback?.email || basicForm.email.trim() || user.email;
    if (!targetEmail || !onSendPasswordResetEmail || sendingResetEmail) return;
    setSendingResetEmail(true);
    setFeedback(null);
    try {
      await onSendPasswordResetEmail({
        email: targetEmail,
        staffName: basicForm.name.trim() || user.name,
        targetUserId: user.authUserId || null,
      });
      setPasswordResetFallback(null);
      setFeedback({
        type: 'success',
        text: isId
          ? `Tautan reset password berhasil dikirim ke ${targetEmail}.`
          : `Password reset link sent to ${targetEmail}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || (isId ? 'Gagal mengirim email reset password.' : 'Failed to send reset email.'),
      });
    } finally {
      setSendingResetEmail(false);
    }
  };

  const inputCls =
    'h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/20 disabled:cursor-not-allowed disabled:bg-[var(--app-surface-secondary)] disabled:text-[var(--app-text-muted)]';

  const dataCaps = PERMISSION_CAPABILITIES.filter((c) => c.group === 'data');
  const managementCaps = PERMISSION_CAPABILITIES.filter(
    (c) => c.group !== 'data',
  );

  const strengthLabel =
    strength.level === 'strong'
      ? isId
        ? 'Kuat'
        : 'Strong'
      : strength.level === 'fair'
        ? isId
          ? 'Cukup'
          : 'Fair'
        : strength.level === 'weak'
          ? isId
            ? 'Lemah'
            : 'Weak'
          : isId
            ? 'Belum diisi'
            : 'Empty';

  return (
    <InventoryModalShell
      titleId="user-account-editor-title"
      title={isId ? `Pengaturan Akun: ${user.name}` : `Account Settings: ${user.name}`}
      subtitle={
        isId
          ? 'Kelola informasi dasar pengguna, role dan permissions RBAC, serta ganti password login.'
          : 'Manage user basic information, RBAC role and permissions, and account password.'
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* User Identity Summary Strip */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-primary-light)] text-xs font-extrabold text-[var(--app-primary-accent)]"
            >
              {user.initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-sm font-extrabold text-[var(--app-text-primary)]">
                  {basicForm.name || user.name}
                </p>
                <span className="rounded-md border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-text-secondary)] tabular-nums">
                  #{user.id}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[var(--app-text-secondary)]">
                {basicForm.email || (isId ? 'Email belum diatur' : 'Email not set')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-primary-accent)]">
              {isId ? roleMeta.labelId : roleMeta.labelEn}
            </span>
            <span
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                basicForm.status === 'inactive'
                  ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                  : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              }`}
            >
              {basicForm.status === 'inactive'
                ? isId
                  ? 'Nonaktif'
                  : 'Inactive'
                : isId
                  ? 'Aktif'
                  : 'Active'}
            </span>
          </div>
        </div>

        {/* 3-Tab Navigation */}
        <div
          role="tablist"
          aria-label={isId ? 'Bagian pengaturan akun' : 'Account settings sections'}
          className="flex flex-wrap gap-1.5 border-b border-[var(--app-divider)] pb-3"
        >
          {TABS.map((item, idx) => {
            const IconComp = item.Icon;
            const selected = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabButtonRefs.current[item.id] = el;
                }}
                id={`editor-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`editor-panel-${item.id}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setFeedback(null);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                  selected
                    ? 'bg-[var(--app-primary)] text-white'
                    : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]'
                }`}
              >
                <IconComp className="h-4 w-4" aria-hidden="true" />
                <span>{isId ? item.labelId : item.labelEn}</span>
              </button>
            );
          })}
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

        {/* Tab 1: Informasi Dasar */}
        {activeTab === 'basic' && (
          <form
            id="editor-panel-basic"
            role="tabpanel"
            aria-labelledby="editor-tab-basic"
            onSubmit={handleBasicSubmit}
            noValidate
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="editor-basic-name"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Nama Lengkap' : 'Full Name'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <input
                  id="editor-basic-name"
                  type="text"
                  value={basicForm.name}
                  aria-invalid={Boolean(basicErrors.name)}
                  aria-describedby={
                    basicErrors.name ? 'editor-basic-name-err' : undefined
                  }
                  onChange={(e) => {
                    setBasicForm((p) => ({ ...p, name: e.target.value }));
                    if (basicErrors.name) {
                      setBasicErrors((p) => ({ ...p, name: '' }));
                    }
                  }}
                  onBlur={() => handleBasicBlur('name')}
                  placeholder={isId ? 'Nama lengkap pengguna' : 'User full name'}
                  className={inputCls}
                />
                {basicErrors.name && (
                  <p
                    id="editor-basic-name-err"
                    className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
                  >
                    {basicErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="editor-basic-email"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Email Login Sistem' : 'Login Email'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <input
                  id="editor-basic-email"
                  type="email"
                  autoComplete="email"
                  value={basicForm.email}
                  aria-invalid={Boolean(basicErrors.email)}
                  aria-describedby={
                    basicErrors.email ? 'editor-basic-email-err' : undefined
                  }
                  onChange={(e) => {
                    setBasicForm((p) => ({ ...p, email: e.target.value }));
                    if (basicErrors.email) {
                      setBasicErrors((p) => ({ ...p, email: '' }));
                    }
                  }}
                  onBlur={() => handleBasicBlur('email')}
                  placeholder="nama@pumpkinutfood.id"
                  className={inputCls}
                />
                {basicErrors.email && (
                  <p
                    id="editor-basic-email-err"
                    className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
                  >
                    {basicErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="editor-basic-phone"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Nomor Telepon / WhatsApp' : 'Phone / WhatsApp'}
                </label>
                <input
                  id="editor-basic-phone"
                  type="tel"
                  value={basicForm.phone}
                  aria-invalid={Boolean(basicErrors.phone)}
                  aria-describedby={
                    basicErrors.phone ? 'editor-basic-phone-err' : undefined
                  }
                  onChange={(e) => {
                    setBasicForm((p) => ({ ...p, phone: e.target.value }));
                    if (basicErrors.phone) {
                      setBasicErrors((p) => ({ ...p, phone: '' }));
                    }
                  }}
                  onBlur={() => handleBasicBlur('phone')}
                  placeholder="08xx-xxxx-xxxx"
                  className={`${inputCls} tabular-nums`}
                />
                {basicErrors.phone && (
                  <p
                    id="editor-basic-phone-err"
                    className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
                  >
                    {basicErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="editor-basic-position"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Jabatan / Posisi' : 'Position / Title'}{' '}
                  <span className="text-[var(--app-danger-text)]">*</span>
                </label>
                <input
                  id="editor-basic-position"
                  type="text"
                  value={basicForm.position}
                  aria-invalid={Boolean(basicErrors.position)}
                  aria-describedby={
                    basicErrors.position ? 'editor-basic-position-err' : undefined
                  }
                  onChange={(e) => {
                    setBasicForm((p) => ({ ...p, position: e.target.value }));
                    if (basicErrors.position) {
                      setBasicErrors((p) => ({ ...p, position: '' }));
                    }
                  }}
                  onBlur={() => handleBasicBlur('position')}
                  placeholder={isId ? 'Contoh: Kasir Utama' : 'e.g. Lead Cashier'}
                  className={inputCls}
                />
                {basicErrors.position && (
                  <p
                    id="editor-basic-position-err"
                    className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
                  >
                    {basicErrors.position}
                  </p>
                )}
              </div>
            </div>

            {/* Account Status Radio Group */}
            <fieldset className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
              <legend className="px-1 text-xs font-bold text-[var(--app-text-primary)]">
                {isId ? 'Status Akun Sistem' : 'System Account Status'}
              </legend>
              <div className="mt-1.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {[
                  {
                    value: 'active',
                    label: isId ? 'Aktif (Dapat masuk ke sistem)' : 'Active (Can sign in)',
                  },
                  {
                    value: 'inactive',
                    label: isId
                      ? 'Nonaktif (Akses masuk diblokir)'
                      : 'Inactive (Sign-in blocked)',
                  },
                ].map((opt) => {
                  const checked = basicForm.status === opt.value;
                  const disabled = isPrimaryOwner && opt.value === 'inactive';
                  return (
                    <label
                      key={opt.value}
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        disabled
                          ? 'cursor-not-allowed border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-muted)]'
                          : checked
                            ? 'cursor-pointer border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-text-primary)]'
                            : 'cursor-pointer border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="editor-account-status"
                        value={opt.value}
                        checked={checked}
                        disabled={disabled}
                        onChange={() =>
                          setBasicForm((p) => ({ ...p, status: opt.value }))
                        }
                        className="h-4 w-4 accent-[var(--app-primary)]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
              {isPrimaryOwner && (
                <p className="mt-2 text-[11px] font-medium text-[var(--app-text-muted)]">
                  {isId
                    ? 'Akun Owner utama dikunci tetap aktif agar sistem tidak kehilangan otorisasi administrator.'
                    : 'Primary Owner account remains active to prevent system lockout.'}
                </p>
              )}
              {basicErrors.status && (
                <p className="mt-1.5 text-[11px] font-semibold text-[var(--app-danger-text)]">
                  {basicErrors.status}
                </p>
              )}
            </fieldset>

            {/* Read-only System Metadata */}
            <dl className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--app-border)] px-4 py-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[11px] font-medium text-[var(--app-text-muted)]">
                  {isId ? 'ID Akun / Staf' : 'Account / Staff ID'}
                </dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                  #{user.id}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-[var(--app-text-muted)]">
                  {isId ? 'Gerai Penempatan' : 'Assigned Outlet'}
                </dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                  {primaryOutlet.name}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-[var(--app-text-muted)]">
                  {isId ? 'Login Terakhir' : 'Last Login'}
                </dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)] tabular-nums">
                  {user.lastLoginAt
                    ? formatWibDateTime(user.lastLoginAt, lang)
                    : isId
                      ? 'Belum tercatat'
                      : 'Not recorded'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
              <button
                type="submit"
                disabled={savingBasic}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
              >
                {savingBasic && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{isId ? 'Simpan Informasi Dasar' : 'Save Basic Info'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: Role & Permissions */}
        {activeTab === 'permissions' && (
          <form
            id="editor-panel-permissions"
            role="tabpanel"
            aria-labelledby="editor-tab-permissions"
            onSubmit={handleSavePermissions}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="editor-permission-role"
                  className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                >
                  {isId ? 'Role Akses Utama' : 'Primary Access Role'}
                </label>
                <select
                  id="editor-permission-role"
                  value={selectedRole}
                  disabled={isPrimaryOwner}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className={inputCls}
                >
                  {PERMISSION_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {isId ? r.labelId : r.labelEn}
                    </option>
                  ))}
                </select>
                {isPrimaryOwner && (
                  <p className="mt-1 text-[11px] font-medium text-[var(--app-text-muted)]">
                    {isId
                      ? 'Role Owner utama tidak dapat diturunkan.'
                      : 'Primary Owner role cannot be downgraded.'}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--app-text-primary)]">
                    {isId ? 'Cakupan & Status Override' : 'Scope & Override Status'}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      customOverrideSummary.isCustom
                        ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                        : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                    }`}
                  >
                    {customOverrideSummary.isCustom
                      ? isId
                        ? `Kustom (+${customOverrideSummary.added} / -${customOverrideSummary.removed})`
                        : `Custom (+${customOverrideSummary.added} / -${customOverrideSummary.removed})`
                      : isId
                        ? 'Mengikuti default role'
                        : 'Matches role default'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                  {isId ? roleMeta.descId : roleMeta.descEn}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5 text-xs">
              <span>
                <span className="font-bold text-[var(--app-text-secondary)]">
                  {isId ? 'Cakupan Gerai:' : 'Outlet Scope:'}{' '}
                </span>
                <span className="font-bold text-[var(--app-primary-accent)]">
                  {primaryOutlet.name}
                </span>
              </span>

              {customOverrideSummary.isCustom && (
                <button
                  type="button"
                  onClick={handleResetToDefault}
                  disabled={savingPerms}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 text-xs font-bold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Reset ke Default Role' : 'Reset to Role Default'}</span>
                </button>
              )}
            </div>

            {/* Grouped Granular Permissions */}
            {[
              {
                key: 'data',
                title: isId ? 'Operasional Data' : 'Data Operations',
                items: dataCaps,
              },
              {
                key: 'management',
                title: isId ? 'Manajemen & Keuangan' : 'Management & Finance',
                items: managementCaps,
              },
            ].map((group) => (
              <div key={group.key} className="space-y-2">
                <h4 className="text-xs font-extrabold text-[var(--app-text-primary)]">
                  {group.title}
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.items.map((cap) => {
                    const checked = Boolean(capabilities[cap.id]);
                    const isDefault = Boolean(roleDefaults[cap.id]);
                    const isDiff = checked !== isDefault;
                    const isLocked =
                      selectedRole === 'owner' &&
                      (cap.id === 'view' || cap.id === 'staff_management');

                    return (
                      <label
                        key={cap.id}
                        className={`flex min-h-[56px] items-start justify-between gap-3 rounded-xl border p-3 text-xs transition-colors ${
                          isLocked
                            ? 'cursor-not-allowed border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                            : checked
                              ? 'cursor-pointer border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-text-primary)]'
                              : 'cursor-pointer border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold">
                              {isId ? cap.labelId : cap.labelEn}
                            </span>
                            {isLocked && (
                              <span className="inline-flex items-center gap-1 rounded bg-[var(--app-card-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-text-secondary)]">
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>{isId ? 'Terkunci' : 'Locked'}</span>
                              </span>
                            )}
                            {!isLocked && isDiff && (
                              <span className="rounded bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-warning-text)]">
                                {checked
                                  ? isId
                                    ? 'Tambahan'
                                    : 'Added'
                                  : isId
                                    ? 'Dicabut'
                                    : 'Removed'}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[var(--app-text-muted)]">
                            {isId ? cap.descId : cap.descEn}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isLocked}
                          onChange={(e) =>
                            setCapabilities((p) => ({
                              ...p,
                              [cap.id]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--app-primary)]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
              <button
                type="submit"
                disabled={savingPerms}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
              >
                {savingPerms && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{isId ? 'Simpan Role & Permissions' : 'Save Role & Permissions'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: Ganti Password */}
        {activeTab === 'password' && (
          <div
            id="editor-panel-password"
            role="tabpanel"
            aria-labelledby="editor-tab-password"
            className="space-y-5"
          >
            {/* Email Target & Password Policy Status */}
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <Mail className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
                  <span className="font-bold text-[var(--app-text-secondary)]">
                    {isId ? 'Akun Login Email:' : 'Login Email:'}
                  </span>
                  {basicForm.email ? (
                    <span className="font-semibold text-[var(--app-text-primary)]">
                      {basicForm.email}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('basic')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2.5 py-1 text-xs font-bold text-[var(--app-warning-text)] hover:opacity-90"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isId
                          ? 'Lengkapi Email di Informasi Dasar'
                          : 'Set Email in Basic Info'}
                      </span>
                    </button>
                  )}
                </div>

                {passwordPolicy.mustChangeOnNextLogin && (
                  <span className="rounded-md bg-[var(--app-warning-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-warning-text)]">
                    {isId ? 'Wajib ganti saat login' : 'Must change on next login'}
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-[var(--app-text-secondary)]">
                <span>
                  {isId ? 'Status kredensial:' : 'Credential status:'}{' '}
                  <strong className="text-[var(--app-text-primary)]">
                    {user.hasAuthAccount
                      ? isId
                        ? 'Aktif di Supabase Auth'
                        : 'Active in Supabase Auth'
                      : passwordPolicy.passwordConfigured
                        ? isId
                          ? 'Terkonfigurasi'
                          : 'Configured'
                        : isId
                          ? 'Belum tertaut Auth'
                          : 'Not linked to Auth'}
                  </strong>
                </span>
                {passwordPolicy.updatedAt && (
                  <span className="tabular-nums">
                    {isId ? 'Diperbarui:' : 'Updated:'}{' '}
                    {formatWibDateTime(passwordPolicy.updatedAt, lang)}
                  </span>
                )}
              </div>
            </div>

            {/* Password Change Form */}
            <form onSubmit={handlePasswordSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="editor-new-password"
                    className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                  >
                    {isId ? 'Password Baru' : 'New Password'}{' '}
                    <span className="text-[var(--app-danger-text)]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="editor-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      aria-invalid={Boolean(passwordErrors.newPassword)}
                      aria-describedby={
                        passwordErrors.newPassword
                          ? 'editor-new-password-err'
                          : undefined
                      }
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordErrors.newPassword) {
                          setPasswordErrors((p) => ({ ...p, newPassword: '' }));
                        }
                      }}
                      onBlur={() => handlePasswordBlur('newPassword')}
                      placeholder={
                        isId
                          ? 'Minimal 8 karakter, huruf dan angka'
                          : 'Min 8 chars, letters and numbers'
                      }
                      className={`${inputCls} pr-11`}
                    />
                    <button
                      type="button"
                      aria-pressed={showNewPassword}
                      aria-label={
                        showNewPassword
                          ? isId
                            ? 'Sembunyikan password baru'
                            : 'Hide new password'
                          : isId
                            ? 'Tampilkan password baru'
                            : 'Show new password'
                      }
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.newPassword && (
                    <p
                      id="editor-new-password-err"
                      className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
                    >
                      {passwordErrors.newPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="editor-confirm-password"
                    className="mb-1.5 block text-xs font-bold text-[var(--app-text-primary)]"
                  >
                    {isId ? 'Konfirmasi Password Baru' : 'Confirm New Password'}{' '}
                    <span className="text-[var(--app-danger-text)]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="editor-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      aria-invalid={Boolean(passwordErrors.confirmPassword)}
                      aria-describedby={
                        passwordErrors.confirmPassword
                          ? 'editor-confirm-password-err'
                          : undefined
                      }
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordErrors.confirmPassword) {
                          setPasswordErrors((p) => ({
                            ...p,
                            confirmPassword: '',
                          }));
                        }
                      }}
                      onBlur={() => handlePasswordBlur('confirmPassword')}
                      placeholder={
                        isId ? 'Ulangi password baru' : 'Re-enter new password'
                      }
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
                      className="absolute right-0.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.confirmPassword && (
                    <p
                      id="editor-confirm-password-err"
                      className="mt-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
                    >
                      {passwordErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              {/* Password Strength & Requirement Checklist */}
              <div className="rounded-2xl border border-[var(--app-border)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--app-text-secondary)]">
                    {isId ? 'Kekuatan Password:' : 'Password Strength:'}
                  </span>
                  <span
                    className={`font-extrabold ${
                      strength.level === 'strong'
                        ? 'text-[var(--app-success-text)]'
                        : strength.level === 'fair'
                          ? 'text-[var(--app-warning-text)]'
                          : 'text-[var(--app-text-secondary)]'
                    }`}
                  >
                    {strengthLabel}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
                  {[1, 2, 3].map((step) => {
                    const active =
                      (strength.level === 'weak' && step === 1) ||
                      (strength.level === 'fair' && step <= 2) ||
                      strength.level === 'strong';
                    const colorCls =
                      strength.level === 'strong'
                        ? 'bg-[var(--app-success)]'
                        : strength.level === 'fair'
                          ? 'bg-[var(--app-warning)]'
                          : 'bg-[var(--app-danger)]';
                    return (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full ${
                          active ? colorCls : 'bg-[var(--app-surface-secondary)]'
                        }`}
                      />
                    );
                  })}
                </div>
                <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-3">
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
                          ? 'text-[var(--app-success-text)]'
                          : 'text-[var(--app-text-muted)]'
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
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--app-border)] px-3.5 py-2 text-xs font-semibold text-[var(--app-text-primary)] hover:bg-[var(--app-surface-secondary)]">
                <input
                  type="checkbox"
                  checked={mustChangeOnNextLogin}
                  onChange={(e) => setMustChangeOnNextLogin(e.target.checked)}
                  className="h-4 w-4 accent-[var(--app-primary)]"
                />
                <span>
                  {isId
                    ? 'Wajibkan pengguna mengganti password saat login berikutnya'
                    : 'Require user to change password on next login'}
                </span>
              </label>

              {passwordResetFallback?.email && onSendPasswordResetEmail && (
                <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-[var(--app-warning-text)]">
                    <p className="font-bold">
                      {isId
                        ? 'Alternatif: Kirim Link Reset Password via Email'
                        : 'Alternative: Send Password Reset Email'}
                    </p>
                    <p className="mt-0.5 text-[11px] opacity-90">
                      {isId
                        ? `Gunakan email pemulihan resmi Supabase Auth ke ${passwordResetFallback.email} tanpa Edge Function.`
                        : `Send an official Supabase Auth recovery email to ${passwordResetFallback.email}.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={sendingResetEmail}
                    onClick={handleSendResetEmail}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-card-bg)] px-3.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)] disabled:opacity-60"
                  >
                    {sendingResetEmail ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isId ? 'Kirim Link Reset Password' : 'Send Reset Password Link'}
                    </span>
                  </button>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  {isId ? 'Tutup' : 'Close'}
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
                >
                  {savingPassword && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {isId ? 'Perbarui Password Akun' : 'Update Account Password'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </InventoryModalShell>
  );
}
