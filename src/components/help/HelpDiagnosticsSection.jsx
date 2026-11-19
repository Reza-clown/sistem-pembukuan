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
        'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200',
      iconClass: 'text-rose-600 dark:text-rose-400',
    };
  }
  if (status === 'warn') {
    return {
      icon: AlertTriangle,
      label: isId ? 'Perlu Perhatian' : 'Needs Review',
      pillClass:
        'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200',
      iconClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    icon: CheckCircle2,
    label: isId ? 'Normal' : 'Healthy',
    pillClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Periksa Ulang' : 'Re-run Checks'}</span>
            </button>
            <button
              type="button"
              onClick={onCopyDiagnostics}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Salin Ringkasan' : 'Copy Summary'}</span>
            </button>
            <button
              type="button"
              onClick={onAttachDiagnosticsToTicket}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Lampirkan ke Tiket' : 'Attach to Ticket'}</span>
            </button>
          </div>
        }
      >
        {/* Summary Counters */}
        <dl className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 dark:border-emerald-800/50 dark:bg-emerald-950/25">
            <dt className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              {isId ? 'Komponen Normal' : 'Healthy Components'}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-emerald-900 tabular-nums dark:text-white">
              {summary.okCount} / {summary.totalCount}
            </dd>
          </div>

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 dark:border-amber-800/50 dark:bg-amber-950/25">
            <dt className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
              {isId ? 'Perlu Perhatian' : 'Needs Review'}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-amber-950 tabular-nums dark:text-white">
              {summary.warnCount}
            </dd>
          </div>

          <div className="rounded-xl border border-rose-200/80 bg-rose-50/50 p-3.5 dark:border-rose-800/50 dark:bg-rose-950/25">
            <dt className="text-[11px] font-bold text-rose-800 dark:text-rose-300">
              {isId ? 'Gangguan Kritis' : 'Critical Issues'}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-rose-950 tabular-nums dark:text-white">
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
                className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-[#0F1420]"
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
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.detail}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    {item.supportsLiveSoundboxTest && (
                      <button
                        type="button"
                        disabled={soundboxTesting}
                        onClick={onTestSoundbox}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#C24615]/60 hover:text-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:text-orange-300"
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
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#C24615]/60 hover:text-[#C24615] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:text-orange-300"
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
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#C24615]/60 hover:text-[#C24615] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:text-orange-300"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Backup JSON' : 'Export JSON'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onNavigateAction(item.actionRoute, item.actionState)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#121621] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1E2436] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Inline live test output for Soundbox or QRIS */}
                {item.id === 'qris_soundbox' && (soundboxResult || qrisResult) && (
                  <div className="mt-3 space-y-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                    {soundboxResult && (
                      <p
                        role={soundboxResult.ok ? 'status' : 'alert'}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                          soundboxResult.ok
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200'
                            : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200'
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
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200'
                            : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200'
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
