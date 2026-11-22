import React, { useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Loader2,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { formatWibTime } from '../../utils/dateFormatter';
import { getIntegrationStatusMeta, getPlatformMeta } from '../../utils/sentimentFormatter';

export default function WebhookStatusCard({
  integrations = [],
  integrationStats,
  onRunHealthCheck,
  onOpenWebhookLogs,
  onToggleIntegration,
  lang = 'ID',
  copy,
}) {
  const isId = lang === 'ID';
  const [copied, setCopied] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const isDemo = integrationStats?.isDemoMode !== false;
  const displayEndpoint = 'api.pumpkinit.com/v1/reviews';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${displayEndpoint}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleTestSync = async () => {
    if (isTesting) return;
    setIsTesting(true);
    try {
      const res = await onRunHealthCheck();
      setTestResult(res);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <section
      aria-labelledby="webhook-status-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Header */}
      <div className="mb-3.5 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <Radio className="h-4 w-4" />
          </div>
          <h2
            id="webhook-status-heading"
            className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
          >
            {copy.webhookRightTitle}
          </h2>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
            isDemo
              ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              isDemo ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
          />
          <span>
            {isDemo
              ? isId
                ? 'Simulasi Integrasi'
                : 'Simulated'
              : 'Live • 200 OK'}
          </span>
        </span>
      </div>

      {/* Endpoint Copy Box (Clearly labeled as reference design address when in demo mode) */}
      <div className="mb-3.5">
        <p className="mb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {isId
            ? 'Contoh Endpoint Webhook Ingest (Siap Backend):'
            : 'Sample Webhook Ingest Endpoint (Backend Ready):'}
        </p>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/60">
          <code className="truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            {displayEndpoint}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={isId ? 'Salin alamat contoh endpoint' : 'Copy sample endpoint URL'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Integration Channels List */}
      <div className="mb-4 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            {isId ? 'Status Kanal Integrasi:' : 'Channel Integration Status:'}
          </p>
          <button
            type="button"
            onClick={onOpenWebhookLogs}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C24615] hover:underline dark:text-orange-300"
          >
            <FileText className="h-3 w-3" aria-hidden="true" />
            <span>{isId ? 'Lihat Log' : 'View Logs'}</span>
          </button>
        </div>

        <ul className="space-y-1.5">
          {integrations.map((intItem) => {
            const pMeta = getPlatformMeta(intItem.platform);
            const sMeta = getIntegrationStatusMeta(intItem.status, lang);
            return (
              <li
                key={intItem.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${sMeta.dotClass}`}
                    />
                    <span className="truncate font-bold text-slate-800 dark:text-slate-100">
                      {pMeta.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                    {intItem.receivedCount || 0} {isId ? 'diterima' : 'received'} •{' '}
                    {intItem.failedCount || 0} {isId ? 'gagal' : 'failed'} •{' '}
                    {intItem.lastSyncedAt ? formatWibTime(intItem.lastSyncedAt) : '-'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleIntegration(intItem.id)}
                  title={isId ? 'Aktifkan atau jeda kanal simulasi' : 'Toggle channel active state'}
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors ${sMeta.classes}`}
                >
                  {sMeta.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Test Result Banner */}
      {testResult && (
        <div
          role="status"
          className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {isId
            ? `Uji Simulasi: ${testResult.processedCount} kanal merespons (${testResult.avgLatencyMs} ms), ${testResult.failedCount} gangguan.`
            : `Simulation Test: ${testResult.processedCount} channels responded (${testResult.avgLatencyMs} ms), ${testResult.failedCount} errors.`}
        </div>
      )}

      {/* Manual Sync / Test Action */}
      <button
        type="button"
        onClick={handleTestSync}
        disabled={isTesting}
        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] disabled:opacity-50"
      >
        {isTesting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{copy.testSyncBtn}</span>
      </button>
    </section>
  );
}
