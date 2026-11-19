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
import {
  getPinMetadataMap,
  getRolePermissionsMatrix,
} from '../../services/permissionService';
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
  onNavigatePayments,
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
    const pinMap = getPinMetadataMap();
    const pinConfiguredCount = staff.filter((m) =>
      Boolean(pinMap[m.id]?.pinConfigured ?? m.pinConfigured),
    ).length;
    const roleMatrix = getRolePermissionsMatrix();
    return {
      activeStaff,
      pinConfiguredCount,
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
    `h-11 w-full rounded-xl border bg-[#F8FAFC] px-3.5 text-sm font-semibold text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 dark:bg-[#0F1420] dark:text-slate-100 dark:focus:bg-slate-900 ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-600'
        : 'border-slate-200 focus:border-[#C24615] focus:ring-[#C24615]/15 dark:border-slate-700 dark:focus:border-orange-400'
    }`;

  return (
    <div className="space-y-6">
      {/* Card 1: Owner Profile */}
      <SettingsSectionCard
        id="settings-card-owner"
        icon={UserCheck}
        title={isId ? 'Profil Pemilik & Penanggung Jawab' : 'Owner & Account Profile'}
        subtitle={
          isId
            ? 'Nama dan email ini ditampilkan pada menu profil Topbar, sapaan Dashboard, serta jejak audit perubahan.'
            : 'Shown in the Topbar account menu, Dashboard greeting, and configuration audit trails.'
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-owner-name"
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Nama Lengkap Owner / Admin' : 'Owner / Admin Full Name'}{' '}
              <span className="text-rose-600">*</span>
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
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Label Jabatan / Peran' : 'Account Role Title'}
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
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Email Akun Utama' : 'Primary Account Email'}{' '}
              <span className="text-rose-600">*</span>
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
              className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isId ? 'Nomor WhatsApp Penanggung Jawab' : 'Owner WhatsApp Number'}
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
        title={isId ? 'Tampilan, Bahasa & Preferensi Lokal' : 'Appearance, Language & Locale'}
        subtitle={
          isId
            ? 'Perubahan tema dan bahasa langsung diterapkan ke seluruh halaman dan disimpan otomatis di browser.'
            : 'Theme and language choices apply immediately across all pages and persist automatically.'
        }
      >
        <div className="space-y-5">
          {/* Theme Mode Picker */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                id: 'light',
                isDark: false,
                icon: Sun,
                label: isId ? 'Mode Terang (Siang)' : 'Light Mode',
                desc: isId
                  ? 'Latar cerah kontras tinggi untuk pencahayaan toko siang hari.'
                  : 'High-contrast daylight surfaces for bright counter environments.',
              },
              {
                id: 'dark',
                isDark: true,
                icon: Moon,
                label: isId ? 'Mode Gelap (Malam)' : 'Dark Mode',
                desc: isId
                  ? 'Mengurangi silau layar saat rekap kasir malam hari.'
                  : 'Reduces screen glare during evening shift closing.',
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
                  className={`flex min-h-[48px] items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                    selected
                      ? 'border-[#C24615] bg-orange-50/70 dark:border-orange-500 dark:bg-orange-950/35'
                      : 'border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0F1420] dark:hover:bg-slate-800'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      selected
                        ? 'bg-[#C24615] text-white'
                        : 'bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <IconComp className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {modeOpt.label}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {modeOpt.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Language Switcher */}
            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                {isId ? 'Bahasa Antarmuka' : 'Interface Language'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { code: 'ID', label: 'Bahasa Indonesia' },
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
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                        active
                          ? 'border-[#C24615] bg-orange-50/70 text-[#C24615] dark:border-orange-500 dark:bg-orange-950/40 dark:text-orange-300'
                          : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-200'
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
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Batas Waktu Kunci Sesi Kasir' : 'Cashier Idle Lock Timeout'}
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
            label={
              isId
                ? 'Gunakan Spasi Setelah Simbol Mata Uang (Rp 245.000)'
                : 'Include Space After Currency Prefix (Rp 245,000)'
            }
            description={
              isId
                ? 'Berlaku untuk preferensi tampilan angka pada laporan dan struk baru.'
                : 'Applies to newly formatted currency values on reports and slips.'
            }
            checked={system.currencyWithSpace}
            onChange={(val) => onChangeSystem({ currencyWithSpace: val })}
            lang={lang}
          />
        </div>
      </SettingsSectionCard>

      {/* Card 3: Security & Connected Module Shortcuts */}
      <SettingsSectionCard
        id="settings-card-security"
        icon={ShieldCheck}
        title={isId ? 'Keamanan Akses & Pintasan Modul' : 'Access Security & Module Links'}
        subtitle={
          isId
            ? 'Ringkasan staf aktif dan otorisasi PIN kasir dari modul Tim Gerai & Hak Akses.'
            : 'Live staff access and cashier PIN coverage pulled from Team & Access Control.'
        }
      >
        <div className="space-y-4">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0F1420]">
              <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isId ? 'Anggota Tim Aktif' : 'Active Team Members'}
              </dt>
              <dd className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                {securityStats.activeStaff} {isId ? 'Personel' : 'Staff'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0F1420]">
              <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isId ? 'Staf Dengan PIN Kasir' : 'PIN-Protected Accounts'}
              </dt>
              <dd className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                {securityStats.pinConfiguredCount} {isId ? 'Akun' : 'Accounts'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0F1420]">
              <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isId ? 'Role RBAC Terdaftar' : 'Configured RBAC Roles'}
              </dt>
              <dd className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                {securityStats.rolesCount} {isId ? 'Role' : 'Roles'}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onNavigateAccessControl}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#121621] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
            >
              <span>{isId ? 'Kelola Hak Akses & PIN' : 'Manage Roles & PINs'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNavigatePayments}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <span>{isId ? 'Kredensial API & QRIS' : 'API & QRIS Credentials'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNavigateSupport}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <span>{isId ? 'Hubungi Admin Support' : 'Contact Admin Support'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* Card 4: Local Backup & Restore */}
      <SettingsSectionCard
        id="settings-card-backup"
        icon={Download}
        title={isId ? 'Cadangan & Pemulihan Data Lokal (JSON)' : 'Local Backup & Restore (JSON)'}
        subtitle={
          isId
            ? 'Unduh salinan lengkap seluruh pengaturan, transaksi, inventaris, dan data staf dari browser perangkat ini.'
            : 'Download or restore a full JSON snapshot of outlet settings, ledger entries, inventory, and staff data.'
        }
      >
        <div className="space-y-4">
          {backupError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{backupError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-[#C24615]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? 'Unduh Backup Lengkap (.json)' : 'Download Full Backup (.json)'}</span>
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
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>{isId ? 'Pulihkan dari File (.json)' : 'Restore from File (.json)'}</span>
            </button>
          </div>
        </div>
      </SettingsSectionCard>

      {/* Card 5: Audit Trail */}
      <SettingsSectionCard
        id="settings-card-audit"
        icon={History}
        title={isId ? 'Riwayat Perubahan Pengaturan' : 'Settings Audit Trail'}
        subtitle={
          isId
            ? 'Catatan perubahan terakhir yang tersimpan di perangkat ini.'
            : 'Recent configuration updates recorded on this outlet.'
        }
      >
        {auditLogs.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
            {isId ? 'Belum ada catatan perubahan.' : 'No audit entries recorded yet.'}
          </p>
        ) : (
          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {auditLogs.slice(0, 15).map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col justify-between gap-1 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-[#0F1420] sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {isId ? entry.summaryId : entry.summaryEn}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {entry.actor}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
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
        title={isId ? 'Kembalikan Pengaturan ke Standar Awal' : 'Reset Configuration to Baseline'}
        subtitle={
          isId
            ? 'Mengembalikan profil gerai, aturan kasir, pajak PB1, dan format struk ke standar Gerai Produksi Khas Cepu. Riwayat transaksi, staf, dan stok gudang tetap aman.'
            : 'Restores outlet profile, POS rules, PB1 tax, and receipt layout to Khas Cepu baseline. Transactions, staff, and inventory stock remain intact.'
        }
      >
        <button
          type="button"
          onClick={() => setResetConfirmOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-extrabold text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-900/50"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{isId ? 'Reset Pengaturan Gerai' : 'Reset Outlet Settings'}</span>
        </button>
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
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <p className="leading-relaxed">
              {isId
                ? 'Arsip cadangan valid ditemukan. Memulihkan file ini akan menimpa pengaturan dan data lokal di browser saat ini dengan isi arsip berikut:'
                : 'Valid backup archive verified. Restoring will replace current local browser state with this snapshot:'}
            </p>
            <dl className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">{isId ? 'Gerai' : 'Outlet'}</dt>
                <dd className="font-bold text-slate-900 dark:text-white">
                  {pendingBackup.summary.outletName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">{isId ? 'Jumlah Modul' : 'Modules'}</dt>
                <dd className="font-bold tabular-nums text-slate-900 dark:text-white">
                  {pendingBackup.summary.keyCount}
                </dd>
              </div>
              {pendingBackup.summary.exportedAt && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{isId ? 'Diekspor Pada' : 'Exported At'}</dt>
                  <dd className="font-semibold text-slate-700 dark:text-slate-200">
                    {formatWibDateTime(pendingBackup.summary.exportedAt, lang)}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={handleConfirmRestore}
                className="min-h-[42px] rounded-xl bg-[#C24615] px-4 font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
              >
                {restoring
                  ? isId
                    ? 'Memulihkan...'
                    : 'Restoring...'
                  : isId
                    ? 'Ya, Pulihkan Data'
                    : 'Restore Snapshot'}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}

      {/* Reset Settings Confirmation Modal */}
      {resetConfirmOpen && (
        <InventoryModalShell
          titleId="reset-settings-modal-title"
          title={isId ? 'Reset Pengaturan ke Default?' : 'Reset Settings to Baseline?'}
          maxWidthClass="max-w-md"
          onClose={() => setResetConfirmOpen(false)}
        >
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <p className="leading-relaxed">
              {isId
                ? 'Seluruh pengaturan profil gerai, jam buka, konfigurasi struk, tarif pajak PB1 (10%), dan preferensi perangkat akan dikembalikan ke standar Khas Cepu.'
                : 'Outlet profile, operating hours, receipt format, PB1 tax rate (10%), and hardware settings will return to the Khas Cepu baseline.'}
            </p>
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-semibold text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              {isId
                ? 'Catatan: Data transaksi kasir, daftar staf, dan stok inventaris bahan baku tidak akan terhapus.'
                : 'Note: Cashier transactions, staff records, and inventory stock remain intact.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleConfirmReset}
                className="min-h-[42px] rounded-xl bg-rose-600 px-4 font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {resetting
                  ? isId
                    ? 'Mereset...'
                    : 'Resetting...'
                  : isId
                    ? 'Ya, Reset Pengaturan'
                    : 'Confirm Reset'}
              </button>
            </div>
          </div>
        </InventoryModalShell>
      )}
    </div>
  );
}
