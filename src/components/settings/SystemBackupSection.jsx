import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  Loader2,
  Moon,
  Sun,
  Upload,
  UserCheck,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import { parseBackupFile } from '../../services/backupService';
import { formatWibDateTime } from '../../utils/dateFormatter';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { FieldError, SettingsSectionCard } from './SettingsPrimitives';

function formatCount(value, lang = 'ID') {
  return new Intl.NumberFormat(lang === 'ID' ? 'id-ID' : 'en-US').format(
    Math.max(0, Math.round(Number(value) || 0)),
  );
}

export default function SystemBackupSection({
  owner,
  backupOverview = null,
  isOwnerRole = true,
  errors = {},
  darkMode,
  setDarkMode,
  lang,
  setLang,
  onChangeOwner,
  onChangeSystem,
  onBlurValidate,
  onExportBackup,
  onDownloadTemplate,
  onRestoreBackup,
}) {
  const isId = lang === 'ID';
  const fileInputRef = useRef(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportStatusText, setExportStatusText] = useState('');
  const [exportError, setExportError] = useState('');

  // Restore / Import modal state
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [importError, setImportError] = useState('');
  const [pendingImport, setPendingImport] = useState(null);
  const [selectedModules, setSelectedModules] = useState({
    transactions: true,
    menus: true,
    ingredients: true,
    settings: true,
  });
  const [restoreMode, setRestoreMode] = useState('merge');
  const [replaceConfirmText, setReplaceConfirmText] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState(null);

  const handleOpenRestoreModal = () => {
    if (!isOwnerRole) return;
    setImportError('');
    setPendingImport(null);
    setRestoreMode('merge');
    setReplaceConfirmText('');
    setRestoreProgress(null);
    setRestoreModalOpen(true);
  };

  const handleCloseRestoreModal = () => {
    if (restoring) return;
    setRestoreModalOpen(false);
    setPendingImport(null);
    setImportError('');
    setReplaceConfirmText('');
    setRestoreProgress(null);
  };

  const handleTriggerExport = async () => {
    if (!isOwnerRole || isExporting) return;
    setExportError('');
    setIsExporting(true);
    setExportStatusText(
      isId ? 'Menyiapkan data backup...' : 'Preparing backup data...',
    );
    try {
      await onExportBackup((progress) => {
        if (progress?.label) setExportStatusText(progress.label);
      });
    } catch (err) {
      setExportError(
        translateErrorMessage(err, {
          fallback: 'Gagal mengunduh backup Excel dari database.',
          context: 'Export Backup Excel',
        }),
      );
    } finally {
      setIsExporting(false);
      setExportStatusText('');
    }
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !isOwnerRole) return;

    setImportError('');
    setIsReadingFile(true);
    try {
      const parsed = await parseBackupFile(file, lang);
      setPendingImport(parsed);
      setSelectedModules({
        transactions: parsed.counts.transactions > 0,
        menus: parsed.counts.menus > 0,
        ingredients: parsed.counts.ingredients > 0,
        settings: parsed.counts.settings > 0,
      });
      setRestoreMode('merge');
      setReplaceConfirmText('');
      setRestoreProgress(null);
    } catch (err) {
      setPendingImport(null);
      setImportError(
        translateErrorMessage(err, {
          fallback:
            'Format kolom tidak sesuai. Gunakan file hasil Unduh Backup Excel atau Template Impor.',
          context: 'Parse Backup Import',
        }),
      );
    } finally {
      setIsReadingFile(false);
    }
  };

  const selectedModuleCount = pendingImport
    ? [
        selectedModules.transactions && pendingImport.counts.transactions > 0,
        selectedModules.menus && pendingImport.counts.menus > 0,
        selectedModules.ingredients && pendingImport.counts.ingredients > 0,
        selectedModules.settings && pendingImport.counts.settings > 0,
      ].filter(Boolean).length
    : 0;

  const isReplaceConfirmed =
    restoreMode !== 'replace' ||
    replaceConfirmText.trim().toUpperCase() === 'PULIHKAN';

  const canSubmitRestore =
    Boolean(pendingImport) &&
    selectedModuleCount > 0 &&
    isReplaceConfirmed &&
    !restoring;

  const handleConfirmRestore = async () => {
    if (!canSubmitRestore) return;
    setRestoring(true);
    setImportError('');
    setRestoreProgress({
      processed: 0,
      total: 1,
      label: isId ? 'Memulai pemulihan data...' : 'Starting data restore...',
    });

    try {
      await onRestoreBackup(pendingImport, {
        mode: restoreMode,
        selectedModules,
        onProgress: (prog) => setRestoreProgress(prog),
      });
      setRestoreModalOpen(false);
      setPendingImport(null);
      setRestoreProgress(null);
      setReplaceConfirmText('');
    } catch (err) {
      setImportError(
        translateErrorMessage(err, {
          fallback: 'Gagal memulihkan data ke database.',
          context: 'Restore Backup Data',
        }),
      );
      setRestoreProgress(null);
    } finally {
      setRestoring(false);
    }
  };

  const progressPct =
    restoreProgress && restoreProgress.total > 0
      ? Math.min(
          100,
          Math.round((restoreProgress.processed / restoreProgress.total) * 100),
        )
      : 0;

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="space-y-6 pb-2">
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
              placeholder={isId ? 'Pemilik Toko' : 'Store Owner'}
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

      {/* Card 2: Theme & Language (Symmetric 2-row layout synced with Topbar) */}
      <SettingsSectionCard
        id="settings-card-appearance"
        icon={darkMode ? Moon : Sun}
        title={isId ? 'Tema & Bahasa' : 'Theme & Language'}
      >
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-bold text-[var(--app-text-secondary)]">
              {isId ? 'Mode Tampilan' : 'Display Mode'}
            </p>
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
                  desc: isId
                    ? 'Nyaman untuk mata di malam hari'
                    : 'Comfortable dark palette',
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
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold text-[var(--app-text-secondary)]">
              {isId ? 'Bahasa' : 'Language'}
            </p>
            <div className="grid grid-cols-2 gap-3">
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
        </div>
      </SettingsSectionCard>

      {/* Card 3: Backup & Pulihkan Data (Owner Only) */}
      {isOwnerRole && (
        <SettingsSectionCard
          id="settings-card-backup"
          icon={Database}
          title={isId ? 'Backup & Pulihkan Data' : 'Backup & Restore Data'}
          subtitle={
            isId
              ? 'Simpan salinan data toko ke Excel atau pulihkan dari file cadangan.'
              : 'Save a copy of your store data to Excel or restore from a backup file.'
          }
        >
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/75 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
              <p className="font-medium text-[var(--app-text-primary)] tabular-nums">
                {backupOverview ? (
                  isId ? (
                    <>
                      <span className="font-bold">
                        {formatCount(backupOverview.transactions, lang)} transaksi
                      </span>{' '}
                      •{' '}
                      <span className="font-bold">
                        {formatCount(backupOverview.menus, lang)} menu
                      </span>{' '}
                      •{' '}
                      <span className="font-bold">
                        {formatCount(backupOverview.ingredients, lang)} bahan
                      </span>{' '}
                      • Pengaturan toko
                    </>
                  ) : (
                    <>
                      <span className="font-bold">
                        {formatCount(backupOverview.transactions, lang)} transactions
                      </span>{' '}
                      •{' '}
                      <span className="font-bold">
                        {formatCount(backupOverview.menus, lang)} menus
                      </span>{' '}
                      •{' '}
                      <span className="font-bold">
                        {formatCount(backupOverview.ingredients, lang)} ingredients
                      </span>{' '}
                      • Store settings
                    </>
                  )
                ) : isId ? (
                  'Memuat ringkasan data database...'
                ) : (
                  'Loading database summary...'
                )}
              </p>

              <span className="shrink-0 text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {backupOverview?.lastBackupAt
                  ? isId
                    ? `Backup terakhir: ${formatWibDateTime(backupOverview.lastBackupAt, lang)}`
                    : `Last backup: ${formatWibDateTime(backupOverview.lastBackupAt, lang)}`
                  : isId
                    ? 'Belum pernah dicadangkan'
                    : 'Not backed up yet'}
              </span>
            </div>

            {exportError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{exportError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleTriggerExport}
                disabled={isExporting}
                className="btn-press inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isExporting
                    ? exportStatusText || (isId ? 'Menyiapkan Excel...' : 'Preparing Excel...')
                    : isId
                      ? 'Unduh Backup Excel (.xlsx)'
                      : 'Download Excel Backup (.xlsx)'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleOpenRestoreModal}
                disabled={isExporting}
                className="btn-press inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-60"
              >
                <Upload className="h-4 w-4 text-[var(--app-text-muted)]" aria-hidden="true" />
                <span>{isId ? 'Pulihkan Data' : 'Restore Data'}</span>
              </button>
            </div>
          </div>
        </SettingsSectionCard>
      )}

      {/* Import / Restore Modal */}
      {restoreModalOpen && (
        <InventoryModalShell
          titleId="restore-backup-modal-title"
          title={isId ? 'Impor / Pulihkan Data' : 'Import / Restore Data'}
          subtitle={
            pendingImport
              ? pendingImport.fileName
              : isId
                ? 'Pilih file Excel (.xlsx) atau CSV cadangan untuk melihat pratinjau data.'
                : 'Select an Excel (.xlsx) or CSV backup file to preview records before importing.'
          }
          maxWidthClass="max-w-lg"
          disableEscapeClose={restoring}
          onClose={handleCloseRestoreModal}
          footer={
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={restoring}
                onClick={handleCloseRestoreModal}
                className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] disabled:opacity-50"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              {pendingImport && (
                <button
                  type="button"
                  disabled={!canSubmitRestore}
                  onClick={handleConfirmRestore}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold text-white shadow-xs transition-colors disabled:opacity-50 ${
                    restoreMode === 'replace'
                      ? 'bg-[var(--app-danger-solid)] hover:bg-[var(--app-danger-solid-hover)]'
                      : 'bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)]'
                  }`}
                >
                  {restoring && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {restoring
                      ? isId
                        ? 'Memulihkan...'
                        : 'Restoring...'
                      : restoreMode === 'replace'
                        ? isId
                          ? 'Ganti & Pulihkan Data'
                          : 'Replace & Restore'
                        : isId
                          ? 'Mulai Pulihkan Data'
                          : 'Start Restore'}
                  </span>
                </button>
              )}
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={handleFileChange}
              disabled={restoring || isReadingFile}
              className="hidden"
              aria-label={
                isId
                  ? 'Pilih file Excel atau CSV untuk dipulihkan'
                  : 'Choose Excel or CSV file to restore'
              }
            />

            {importError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 font-semibold text-[var(--app-danger-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{importError}</span>
              </div>
            )}

            {!pendingImport ? (
              <div className="space-y-3">
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/65 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--app-text-primary)]">
                      {isId ? 'Pilih file cadangan (.xlsx atau .csv)' : 'Choose backup file (.xlsx or .csv)'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                      {isId
                        ? 'Mendukung file hasil Unduh Backup Excel maupun file CSV transaksi/menu.'
                        : 'Supports exported Excel Backups as well as transaction or menu CSV files.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isReadingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-press inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
                  >
                    {isReadingFile ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {isReadingFile
                        ? isId
                          ? 'Membaca file...'
                          : 'Reading file...'
                        : isId
                          ? 'Pilih File'
                          : 'Choose File'}
                    </span>
                  </button>
                </div>

                <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--app-text-secondary)]">
                  <span>
                    {isId ? 'Belum punya format file?' : "Don't have a template yet?"}
                  </span>
                  <button
                    type="button"
                    onClick={onDownloadTemplate}
                    className="inline-flex items-center gap-1 font-bold text-[var(--app-primary-accent)] hover:underline"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Unduh Template Excel' : 'Download Excel Template'}</span>
                  </button>
                </p>
              </div>
            ) : (
              <>
                {/* File Badge + Change File + Selectable Modules */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-[var(--app-text-primary)]">
                        {isId ? 'Data terbaca dari file' : 'Detected data sections'}
                      </p>
                      <span className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--app-text-secondary)]">
                        {pendingImport.format === 'csv' ? 'CSV' : 'Excel (.xlsx)'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={restoring || isReadingFile}
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-bold text-[var(--app-primary-accent)] hover:underline disabled:opacity-50"
                    >
                      {isId ? 'Ganti File' : 'Change File'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[
                      {
                        key: 'transactions',
                        label: isId ? 'Transaksi' : 'Transactions',
                        count: pendingImport.counts.transactions,
                        unit: isId ? 'baris' : 'rows',
                      },
                      {
                        key: 'menus',
                        label: isId ? 'Menu Produk' : 'Menu Products',
                        count: pendingImport.counts.menus,
                        unit: isId ? 'menu' : 'items',
                      },
                      {
                        key: 'ingredients',
                        label: isId ? 'Bahan & Stok' : 'Ingredients',
                        count: pendingImport.counts.ingredients,
                        unit: isId ? 'item' : 'items',
                      },
                      {
                        key: 'settings',
                        label: isId ? 'Pengaturan Toko' : 'Store Settings',
                        count: pendingImport.counts.settings,
                        unit: isId ? 'profil aktif' : 'active config',
                      },
                    ]
                      .filter((mod) => mod.count > 0)
                      .map((mod) => {
                        const checked = Boolean(selectedModules[mod.key]);
                        return (
                          <button
                            key={mod.key}
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            disabled={restoring}
                            onClick={() =>
                              setSelectedModules((prev) => ({
                                ...prev,
                                [mod.key]: !prev[mod.key],
                              }))
                            }
                            className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                              checked
                                ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]/75'
                                : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 opacity-70'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  checked
                                    ? 'border-[var(--app-primary)] bg-[var(--app-primary)] text-white'
                                    : 'border-[var(--app-border-hover)] bg-[var(--app-card-bg)]'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                              <span className="font-bold text-[var(--app-text-primary)]">
                                {mod.label}
                              </span>
                            </div>
                            <span className="font-semibold text-[var(--app-text-secondary)] tabular-nums">
                              {mod.key === 'settings'
                                ? mod.unit
                                : `${formatCount(mod.count, lang)} ${mod.unit}`}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Skipped / Invalid Rows Warning */}
                {pendingImport.errors.length > 0 && (
                  <div className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3 text-[var(--app-warning-text)]">
                    <p className="font-bold">
                      {isId
                        ? `${pendingImport.totalSkipped} baris dilewati karena tidak valid:`
                        : `${pendingImport.totalSkipped} invalid rows will be skipped:`}
                    </p>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
                      {pendingImport.errors.slice(0, 5).map((errText, idx) => (
                        <li key={idx}>{errText}</li>
                      ))}
                      {pendingImport.errors.length > 5 && (
                        <li>
                          {isId
                            ? `...dan ${pendingImport.errors.length - 5} catatan lainnya.`
                            : `...and ${pendingImport.errors.length - 5} more rows.`}
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {/* 2 Clear Restore Mode Radio Options */}
                <div className="space-y-2">
                  <p className="font-bold text-[var(--app-text-primary)]">
                    {isId ? 'Pilih cara pemulihan' : 'Restore mode'}
                  </p>

                  <div role="radiogroup" className="space-y-2">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={restoreMode === 'merge'}
                      disabled={restoring}
                      onClick={() => setRestoreMode('merge')}
                      className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                        restoreMode === 'merge'
                          ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)]/70'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]/55 hover:bg-[var(--app-card-bg)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          restoreMode === 'merge'
                            ? 'border-[var(--app-primary)] bg-[var(--app-primary)]'
                            : 'border-[var(--app-border-hover)] bg-[var(--app-card-bg)]'
                        }`}
                      >
                        {restoreMode === 'merge' && (
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--app-text-primary)]">
                          {isId
                            ? 'Gabungkan dengan data saat ini (Aman)'
                            : 'Merge with current data (Safe)'}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                          {isId
                            ? 'Menambah data baru dan memperbarui data yang sama tanpa menghapus data lain.'
                            : 'Adds new records and updates matching records without deleting existing data.'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={restoreMode === 'replace'}
                      disabled={restoring}
                      onClick={() => setRestoreMode('replace')}
                      className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                        restoreMode === 'replace'
                          ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)]/75'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)]/55 hover:bg-[var(--app-card-bg)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          restoreMode === 'replace'
                            ? 'border-[var(--app-danger)] bg-[var(--app-danger)]'
                            : 'border-[var(--app-border-hover)] bg-[var(--app-card-bg)]'
                        }`}
                      >
                        {restoreMode === 'replace' && (
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--app-text-primary)]">
                          {isId
                            ? 'Ganti seluruh data terpilih'
                            : 'Replace all selected data'}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                          {isId
                            ? 'Menghapus data lama pada bagian terpilih lalu menggantinya dengan isi file backup.'
                            : 'Clears existing records in selected sections and replaces them with this file.'}
                        </p>
                      </div>
                    </button>
                  </div>

                  {restoreMode === 'replace' && (
                    <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)]/60 p-3">
                      <label
                        htmlFor="replace-confirm-input"
                        className="block text-[11px] font-bold text-[var(--app-danger-text)]"
                      >
                        {isId
                          ? 'Ketik PULIHKAN untuk mengonfirmasi penggantian data:'
                          : 'Type PULIHKAN to confirm replacing existing data:'}
                      </label>
                      <input
                        id="replace-confirm-input"
                        type="text"
                        value={replaceConfirmText}
                        disabled={restoring}
                        onChange={(e) => setReplaceConfirmText(e.target.value)}
                        placeholder="PULIHKAN"
                        className="mt-1.5 h-10 w-full rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-input-bg)] px-3 text-xs font-bold tracking-wide text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-danger)] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Live Progress Bar During Restore */}
                {restoring && restoreProgress && (
                  <div className="space-y-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-[var(--app-text-primary)]">
                        {restoreProgress.label}
                      </span>
                      <span className="font-bold text-[var(--app-primary-accent)] tabular-nums">
                        {progressPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--app-border)]">
                      <div
                        className="h-full rounded-full bg-[var(--app-primary)] transition-all duration-200"
                        style={{ width: `${Math.max(4, progressPct)}%` }}
                      />
                    </div>
                  </div>
                )}

                <p className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-[var(--app-text-secondary)]">
                  <span>
                    {isId ? 'Belum punya format file?' : "Don't have a template yet?"}
                  </span>
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={onDownloadTemplate}
                    className="inline-flex items-center gap-1 font-bold text-[var(--app-primary-accent)] hover:underline disabled:opacity-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Unduh Template Excel' : 'Download Excel Template'}</span>
                  </button>
                </p>
              </>
            )}
          </div>
        </InventoryModalShell>
      )}
    </div>
  );
}
