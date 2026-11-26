import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  History,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
  UserCheck,
} from 'lucide-react';
import { SESSION_TIMEOUT_OPTIONS } from '../../constants/outletSettingsData';
import { getRolePermissionsMatrix } from '../../services/permissionService';
import { getStaffMembers } from '../../services/staffService';
import { formatWibDateTime } from '../../utils/dateFormatter';
import { validateBackupPayload } from '../../utils/outletSettingsValidation';
import InventoryModalShell from '../inventory/InventoryModalShell';
import {
  FieldError,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

export default function SystemBackupSection({
  owner,
  system,
  auditLogs = [],
  errors = {},
  darkMode,
  setDarkMode,
  lang,
  setLang,
  onChangeOwner,
  onChangeSystem,
  onBlurValidate,
  onExportBackup,
  onRestoreBackup,
  onResetDefaults,
  onNavigateAccessControl,
  onNavigateSupport,
}) {
  const isId = lang === 'ID';
  const fileInputRef = useRef(null);

  const [pendingBackup, setPendingBackup] = useState(null);
  const [backupError, setBackupError] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const securityStats = useMemo(() => {
    const staff = getStaffMembers();
    const activeStaff = staff.filter((m) => m.status === 'active').length;
    const emailConfiguredCount = staff.filter(
      (m) => String(m.email || '').trim().length > 0,
    ).length;
    const roleMatrix = getRolePermissionsMatrix();
    return {
      activeStaff,
      emailConfiguredCount,
      rolesCount: Object.keys(roleMatrix).length,
    };
  }, []);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBackupError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed, lang);
      if (!check.isValid) {
        setBackupError(check.error);
        return;
      }
      setPendingBackup({
        filename: file.name,
        parsed,
        summary: check.summary,
      });
    } catch {
      setBackupError(
        isId
          ? 'File tidak dapat dibaca sebagai JSON yang valid.'
          : 'Unable to parse file as valid JSON.',
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup || restoring) return;
    setRestoring(true);
    try {
      await onRestoreBackup(pendingBackup.parsed);
      setPendingBackup(null);
    } catch (err) {
      setBackupError(err?.message || 'Pemulihan gagal.');
      setPendingBackup(null);
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await onResetDefaults();
      setResetConfirmOpen(false);
    } finally {
      setResetting(false);
    }
  };

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="space-y-5">
      {/* Card 1: Owner Profile */}
      <SettingsSectionCard
        id="settings-card-owner"
        icon={UserCheck}
        title={isId ? 'Profil Pemilik' : 'Owner Profile'}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-owner-name"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Nama Lengkap' : 'Full Name'}{' '}
              <span className="text-[var(--app-danger-text)]">*</span>
            </label>
            <input
              id="settings-owner-name"
              type="text"
              value={owner.name}
              onChange={(e) => onChangeOwner({ name: e.target.value })}
              onBlur={onBlurValidate}
              className={inputClass(Boolean(errors.ownerName))}
            />
            <FieldError id="err-owner-name" message={errors.ownerName} />
          </div>

          <div>
            <label
              htmlFor="settings-owner-role"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Jabatan' : 'Role Title'}
            </label>
            <input
              id="settings-owner-role"
              type="text"
              value={isId ? owner.roleId : owner.roleEn}
              onChange={(e) =>
                onChangeOwner(
                  isId ? { roleId: e.target.value } : { roleEn: e.target.value },
                )
              }
              onBlur={onBlurValidate}
              className={inputClass(Boolean(errors.ownerRole))}
            />
            <FieldError id="err-owner-role" message={errors.ownerRole} />
          </div>

          <div>
            <label
              htmlFor="settings-owner-email"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Email Akun' : 'Account Email'}{' '}
              <span className="text-[var(--app-danger-text)]">*</span>
            </label>
            <input
              id="settings-owner-email"
              type="email"
              value={owner.email}
              onChange={(e) => onChangeOwner({ email: e.target.value })}
              onBlur={onBlurValidate}
              className={inputClass(Boolean(errors.ownerEmail))}
            />
            <FieldError id="err-owner-email" message={errors.ownerEmail} />
          </div>

          <div>
            <label
              htmlFor="settings-owner-phone"
              className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
            >
              {isId ? 'Nomor WhatsApp' : 'WhatsApp Number'}
            </label>
            <input
              id="settings-owner-phone"
              type="tel"
              value={owner.phone}
              onChange={(e) => onChangeOwner({ phone: e.target.value })}
              className={inputClass(false)}
            />
          </div>
        </div>
      </SettingsSectionCard>

      {/* Card 2: Theme, Language & Session */}
      <SettingsSectionCard
        id="settings-card-appearance"
        icon={darkMode ? Moon : Sun}
        title={isId ? 'Tema & Bahasa' : 'Theme & Language'}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                id: 'light',
                isDark: false,
                icon: Sun,
                label: isId ? 'Mode Terang' : 'Light Mode',
                desc: isId ? 'Tampilan cerah siang hari' : 'Bright daylight palette',
              },
              {
                id: 'dark',
                isDark: true,
                icon: Moon,
                label: isId ? 'Mode Gelap' : 'Dark Mode',
                desc: isId ? 'Nyaman untuk mata di malam hari' : 'Comfortable dark palette',
              },
            ].map((modeOpt) => {
              const IconComp = modeOpt.icon;
              const selected = darkMode === modeOpt.isDark;
              return (
                <button
                  key={modeOpt.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setDarkMode(modeOpt.isDark);
                    onChangeSystem({ darkMode: modeOpt.isDark });
                  }}
                  className={`btn-press flex min-h-[48px] items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                    selected
                      ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]'
                      : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] hover:bg-[var(--app-card-bg)]'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      selected
                        ? 'bg-[var(--app-primary)] text-white'
                        : 'bg-[var(--app-card-bg)] text-[var(--app-text-secondary)]'
                    }`}
                  >
                    <IconComp className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                      {modeOpt.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                      {modeOpt.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-bold text-[var(--app-text-secondary)]">
                {isId ? 'Bahasa' : 'Language'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { code: 'ID', label: 'Indonesia' },
                  { code: 'EN', label: 'English' },
                ].map((opt) => {
                  const active = lang === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setLang(opt.code);
                        onChangeSystem({ lang: opt.code });
                      }}
                      className={`btn-press min-h-[44px] rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                        active
                          ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:bg-[var(--app-card-bg)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-system-idle-timeout"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Kunci Otomatis Sesi' : 'Session Timeout'}
              </label>
              <select
                id="settings-system-idle-timeout"
                value={system.sessionIdleTimeoutMin}
                onChange={(e) =>
                  onChangeSystem({
                    sessionIdleTimeoutMin: Number.parseInt(e.target.value, 10),
                  })
                }
                className={inputClass(false)}
              >
                {SESSION_TIMEOUT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {isId ? opt.labelId : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <SettingsToggleSwitch
            id="settings-system-currency-space"
            label={isId ? 'Spasi simbol mata uang (Rp 245.000)' : 'Currency symbol spacing'}
            checked={system.currencyWithSpace}
            onChange={(val) => onChangeSystem({ currencyWithSpace: val })}
          />
        </div>
      </SettingsSectionCard>

      {/* Card 3: Security & Connected Module Shortcuts */}
      <SettingsSectionCard
        id="settings-card-security"
        icon={ShieldCheck}
        title={isId ? 'Hak Akses & Bantuan' : 'Access & Support'}
      >
        <div className="space-y-4">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
              <dt className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                {isId ? 'Staf Aktif' : 'Active Staff'}
              </dt>
              <dd className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {securityStats.activeStaff} {isId ? 'Orang' : 'Staff'}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
              <dt className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                {isId ? 'Akun Email' : 'Email Accounts'}
              </dt>
              <dd className="mt-1 text-base font-extrabold text-[var(--app-success-text)] tabular-nums">
                {securityStats.emailConfiguredCount} {isId ? 'Akun' : 'Accounts'}
              </dd>
            </div>
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
              <dt className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                {isId ? 'Peran (Role)' : 'Roles'}
              </dt>
              <dd className="mt-1 text-base font-extrabold text-[var(--app-text-primary)] tabular-nums">
                {securityStats.rolesCount} Role
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onNavigateAccessControl}
              className="btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
            >
              <span>{isId ? 'Kelola Hak Akses' : 'Manage Access'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNavigateSupport}
              className="btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
            >
              <span>{isId ? 'Pusat Bantuan' : 'Help Center'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* Card 4: Local Backup & Restore */}
      <SettingsSectionCard
        id="settings-card-backup"
        icon={Download}
        title={isId ? 'Backup & Pulihkan Data' : 'Backup & Restore'}
      >
        <div className="space-y-4">
          {backupError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{backupError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="btn-press inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? 'Unduh Backup (.json)' : 'Download Backup (.json)'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              aria-label={isId ? 'Pilih file backup JSON' : 'Choose backup JSON file'}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-press inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Upload className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
              <span>{isId ? 'Pulihkan File (.json)' : 'Restore File (.json)'}</span>
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* Card 5: Audit Trail */}
      <SettingsSectionCard
        id="settings-card-audit"
        icon={History}
        title={isId ? 'Riwayat Perubahan' : 'Change History'}
      >
        {auditLogs.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--app-text-muted)]">
            {isId ? 'Belum ada catatan perubahan.' : 'No audit entries yet.'}
          </p>
        ) : (
          <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
            {auditLogs.slice(0, 15).map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col justify-between gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[var(--app-text-primary)]">
                    {isId ? entry.summaryId : entry.summaryEn}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                    {entry.actor}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-[var(--app-text-muted)] tabular-nums">
                  {formatWibDateTime(entry.at, lang)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SettingsSectionCard>

      {/* Card 6: Reset Defaults Danger Zone */}
      <SettingsSectionCard
        id="settings-card-reset"
        tone="danger"
        icon={RotateCcw}
        title={isId ? 'Reset Pengaturan Awal' : 'Reset Settings'}
        subtitle={
          isId
            ? 'Data transaksi, staf, dan stok gudang tetap aman.'
            : 'Transactions, staff, and inventory remain safe.'
        }
        rightAction={
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="btn-press inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-2 text-xs font-extrabold text-[var(--app-danger-text)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-rose-600"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Reset Standar' : 'Reset Defaults'}</span>
          </button>
        }
      >
        <p className="text-xs text-[var(--app-text-secondary)]">
          {isId
            ? 'Mengembalikan profil, aturan kasir, pajak PB1, dan struk ke pengaturan awal Khas Cepu.'
            : 'Restores profile, POS rules, PB1 tax, and receipt layout to Khas Cepu defaults.'}
        </p>
      </SettingsSectionCard>

      {/* Restore Backup Confirmation Modal */}
      {pendingBackup && (
        <InventoryModalShell
          titleId="restore-backup-modal-title"
          title={isId ? 'Konfirmasi Pemulihan Data' : 'Confirm Backup Restore'}
          subtitle={pendingBackup.filename}
          maxWidthClass="max-w-md"
          onClose={() => setPendingBackup(null)}
        >
          <div className="space-y-4 text-xs text-[var(--app-text-secondary)]">
            <p className="leading-relaxed">
              {isId
                ? 'Arsip cadangan valid ditemukan. Memulihkan file ini akan menimpa pengaturan dan data lokal saat ini:'
                : 'Valid backup archive verified. Restoring will replace current local state:'}
            </p>
            <dl className="space-y-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">{isId ? 'Gerai' : 'Outlet'}</dt>
                <dd className="font-bold text-[var(--app-text-primary)]">
                  {pendingBackup.summary.outletName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--app-text-muted)]">{isId ? 'Jumlah Modul' : 'Modules'}</dt>
                <dd className="font-bold tabular-nums text-[var(--app-text-primary)]">
                  {pendingBackup.summary.keyCount}
                </dd>
              </div>
              {pendingBackup.summary.exportedAt && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--app-text-muted)]">{isId ? 'Diekspor Pada' : 'Exported At'}</dt>
                  <dd className="font-semibold text-[var(--app-text-secondary)]">
                    {formatWibDateTime(pendingBackup.summary.exportedAt, lang)}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={handleConfirmRestore}
                className="min-h-[42px] rounded-xl bg-[var(--app-primary)] px-4 font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              >
                {restoring
                  ? isId
                    ? 'Memulihkan...'
                    : 'Restoring...'
                  : isId
                    ? 'Ya, Pulihkan'
                    : 'Restore'}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}

      {/* Reset Settings Confirmation Modal */}
      {resetConfirmOpen && (
        <InventoryModalShell
          titleId="reset-settings-modal-title"
          title={isId ? 'Reset Pengaturan?' : 'Reset Settings?'}
          maxWidthClass="max-w-md"
          onClose={() => setResetConfirmOpen(false)}
        >
          <div className="space-y-4 text-xs text-[var(--app-text-secondary)]">
            <p className="leading-relaxed">
              {isId
                ? 'Profil gerai, jam buka, struk, pajak PB1, dan perangkat akan dikembalikan ke standar awal.'
                : 'Outlet profile, hours, receipt, PB1 tax, and hardware will return to defaults.'}
            </p>
            <p className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3 font-semibold text-[var(--app-success-text)]">
              {isId
                ? 'Data transaksi kasir, daftar staf, dan stok inventaris tetap aman.'
                : 'Transactions, staff records, and inventory stock remain intact.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-4 font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmReset}
                className="min-h-[42px] rounded-xl bg-[var(--app-danger-solid)] px-4 font-bold text-white hover:bg-[var(--app-danger-solid-hover)] disabled:opacity-50"
              >
                {resetting
                  ? isId
                    ? 'Mereset...'
                    : 'Resetting...'
                  : isId
                    ? 'Ya, Reset'
                    : 'Confirm Reset'}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}
    </div>
  );
}
