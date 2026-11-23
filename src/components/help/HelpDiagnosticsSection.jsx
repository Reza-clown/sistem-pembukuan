import React from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Ticket,
  Volume2,
  Wifi,
} from 'lucide-react';
import { SettingsSectionCard } from '../settings/SettingsPrimitives';

function getStatusMeta(status, isId) {
  if (status === 'error') {
    return {
      icon: AlertCircle,
      label: isId ? 'Gangguan' : 'Action Needed',
      pillClass:
        'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
      iconClass: 'text-[var(--app-danger-text)]',
    };
  }
  if (status === 'warn') {
    return {
      icon: AlertTriangle,
      label: isId ? 'Perlu Perhatian' : 'Needs Review',
      pillClass:
        'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
      iconClass: 'text-[var(--app-warning-text)]',
    };
  }
  return {
    icon: CheckCircle2,
    label: isId ? 'Normal' : 'Healthy',
    pillClass:
      'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
    iconClass: 'text-[var(--app-success-text)]',
  };
}

export default function HelpDiagnosticsSection({
  lang = 'ID',
  diagnostics,
  onRerunDiagnostics,
  onCopyDiagnostics,
  onAttachDiagnosticsToTicket,
  onTestSoundbox,
  soundboxTesting,
  soundboxResult,
  onTestQris,
  qrisTesting,
  qrisResult,
  onRunBackup,
  onNavigateAction,
}) {
  const isId = lang === 'ID';
  const summary = diagnostics?.summary || {
    okCount: 0,
    warnCount: 0,
    errorCount: 0,
    totalCount: 0,
  };
  const checks = diagnostics?.checks || [];

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        id="help-diagnostics-summary"
        icon={Activity}
        title={isId ? 'Pemeriksaan Langsung Status Gerai' : 'Live Outlet Health Diagnostics'}
        subtitle={
          isId
            ? `Membaca kondisi langsung dari konfigurasi Gerai Khas Cepu, laci kasir, Soundbox QRIS, pajak, stok gudang, dan penyimpanan lokal. Terakhir diperiksa: ${diagnostics?.checkedAt || '-'}.`
            : `Reads live configuration across Khas Cepu registers, QRIS Soundbox, tax setup, inventory, and local storage. Last checked: ${diagnostics?.checkedAt || '-'}.`
        }
        rightAction={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onRerunDiagnostics}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Periksa Ulang' : 'Re-run Checks'}</span>
            </button>
            <button
              type="button"
              onClick={onCopyDiagnostics}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Salin Ringkasan' : 'Copy Summary'}</span>
            </button>
            <button
              type="button"
              onClick={onAttachDiagnosticsToTicket}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Lampirkan ke Tiket' : 'Attach to Ticket'}</span>
            </button>
          </div>
        }
      >
        {/* Summary Counters */}
        <dl className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3.5">
            <dt className="text-[11px] font-bold text-[var(--app-success-text)]">
              {isId ? 'Komponen Normal' : 'Healthy Components'}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {summary.okCount} / {summary.totalCount}
            </dd>
          </div>

          <div className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-3.5">
            <dt className="text-[11px] font-bold text-[var(--app-warning-text)]">
              {isId ? 'Perlu Perhatian' : 'Needs Review'}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {summary.warnCount}
            </dd>
          </div>

          <div className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3.5">
            <dt className="text-[11px] font-bold text-[var(--app-danger-text)]">
              {isId ? 'Gangguan Kritis' : 'Critical Issues'}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {summary.errorCount}
            </dd>
          </div>
        </dl>

        {/* Individual Diagnostic Rows */}
        <ul className="space-y-3">
          {checks.map((item) => {
            const meta = getStatusMeta(item.status, isId);
            const StatusIcon = meta.icon;

            return (
              <li
                key={item.id}
                className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${meta.pillClass}`}
                      >
                        <StatusIcon
                          className={`h-3.5 w-3.5 ${meta.iconClass}`}
                          aria-hidden="true"
                        />
                        <span>{meta.label}</span>
                      </span>
                      <h3 className="text-sm font-extrabold text-[var(--app-text-primary)]">
                        {item.title}
                      </h3>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[var(--app-text-secondary)]">
                      {item.detail}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    {item.supportsLiveSoundboxTest && (
                      <button
                        type="button"
                        disabled={soundboxTesting}
                        onClick={onTestSoundbox}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)] disabled:opacity-50"
                      >
                        {soundboxTesting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isId ? 'Uji Soundbox' : 'Test Soundbox'}</span>
                      </button>
                    )}

                    {item.supportsLiveQrisTest && (
                      <button
                        type="button"
                        disabled={qrisTesting}
                        onClick={onTestQris}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)] disabled:opacity-50"
                      >
                        {qrisTesting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isId ? 'Uji Koneksi QRIS' : 'Test QRIS Ping'}</span>
                      </button>
                    )}

                    {item.supportsBackupExport && (
                      <button
                        type="button"
                        onClick={onRunBackup}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-primary-border)] hover:text-[var(--app-primary-accent)]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Backup JSON' : 'Export JSON'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onNavigateAction(item.actionRoute, item.actionState)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)]"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Inline live test output for Soundbox or QRIS */}
                {item.id === 'qris_soundbox' && (soundboxResult || qrisResult) && (
                  <div className="mt-3 space-y-2 border-t border-[var(--app-divider)] pt-3">
                    {soundboxResult && (
                      <p
                        role={soundboxResult.ok ? 'status' : 'alert'}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                          soundboxResult.ok
                            ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                            : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                        }`}
                      >
                        {soundboxResult.message}
                      </p>
                    )}
                    {qrisResult && (
                      <p
                        role={qrisResult.ok ? 'status' : 'alert'}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                          qrisResult.ok
                            ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                            : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                        }`}
                      >
                        {qrisResult.message}
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </SettingsSectionCard>
    </div>
  );
}
