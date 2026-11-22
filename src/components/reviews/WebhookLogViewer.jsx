import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Play,
  ShieldCheck,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { formatWibDateTime } from '../../utils/dateFormatter';
import { PlatformChip } from './SentimentBadge';

export default function WebhookLogViewer({
  logs = [],
  onSimulateWebhookEvent,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [isRunning, setIsRunning] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const runSimulation = async (scenario) => {
    if (isRunning) return;
    setIsRunning(true);
    setFeedback(null);
    try {
      const randSuffix = Math.floor(100 + Math.random() * 899);
      let payload;
      if (scenario === 'duplicate') {
        payload = {
          platform: 'google_maps',
          externalReviewId: 'GMAPS-20261119-001',
          reviewerName: 'Nadia Larasati',
          rating: 5,
          productId: 'PRD-001',
          productName: 'Pie Labu Keju Melt',
          reviewText: 'Pie labu madu sangat enak, rasanya lembut dan tidak terlalu manis.',
        };
      } else if (scenario === 'invalid') {
        payload = {
          platform: 'gofood',
          externalReviewId: '',
          reviewerName: '',
          rating: 9,
          reviewText: '',
        };
      } else {
        payload = {
          platform: 'gofood',
          externalReviewId: `GOFOOD-SIM-${randSuffix}`,
          reviewerName: `Pelanggan Uji #${randSuffix}`,
          rating: 5,
          productId: 'PRD-001',
          productName: 'Pie Labu Keju Melt',
          reviewText: 'Pie labu keju melt hangat dan teksturnya lembut sekali.',
        };
      }

      const res = await onSimulateWebhookEvent(payload);
      setFeedback({
        outcome: res.outcome,
        message: isId ? res.log.messageId : res.log.messageEn,
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="webhook-log-viewer-title"
      title={isId ? 'Log Ingestion Webhook & Uji Idempotency' : 'Webhook Ingestion Logs & Idempotency Test'}
      subtitle={
        isId
          ? 'Pantau simulasi validasi payload, deduplikasi (platform + externalReviewId), dan riwayat event webhook.'
          : 'Inspect simulated payload validation, deduplication (platform + externalReviewId), and event logs.'
      }
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Simulation Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {isId ? 'Uji Alur Ingestion (Simulasi Lokal):' : 'Test Ingestion Pipeline (Local Simulation):'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => runSimulation('valid')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#C24615] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
            >
              {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isId ? 'Simulasi Event Baru' : 'Simulate New Event'}</span>
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => runSimulation('duplicate')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>{isId ? 'Uji Event Duplikat' : 'Test Duplicate Guard'}</span>
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => runSimulation('invalid')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              <span>{isId ? 'Uji Payload Invalid' : 'Test Invalid Payload'}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              feedback.outcome === 'validation_error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200'
                : feedback.outcome === 'duplicate_skipped'
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Logs List */}
        <div className="max-h-[400px] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                <th className="py-3 pl-4 pr-3">{isId ? 'WAKTU & EVENT' : 'TIME & EVENT'}</th>
                <th className="px-3 py-3">{isId ? 'KANAL' : 'CHANNEL'}</th>
                <th className="px-3 py-3">{isId ? 'STATUS' : 'STATUS'}</th>
                <th className="px-3 py-3">{isId ? 'KETERANGAN' : 'MESSAGE'}</th>
                <th className="py-3 pl-3 pr-4 text-right">{isId ? 'LATENSI' : 'LATENCY'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                  <td className="py-3 pl-4 pr-3 align-top">
                    <p className="font-bold text-slate-900 tabular-nums dark:text-white">
                      {log.eventType}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      {formatWibDateTime(log.receivedAt, lang)}
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <PlatformChip platformId={log.platform} compact />
                    <p className="mt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {log.externalReviewId}
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        log.status === 'processed'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : log.status === 'duplicate_skipped'
                            ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      {log.status === 'processed'
                        ? isId
                          ? 'Diproses (Simulasi)'
                          : 'Processed (Sim)'
                        : log.status === 'duplicate_skipped'
                          ? isId
                            ? 'Duplikat Dilewati'
                            : 'Duplicate Skipped'
                          : isId
                            ? 'Validasi Gagal'
                            : 'Validation Error'}
                    </span>
                  </td>
                  <td className="px-3 py-3 align-top text-slate-700 dark:text-slate-200">
                    {isId ? log.messageId : log.messageEn}
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right align-top font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                    {log.latencyMs ? `${log.latencyMs} ms` : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </InventoryModalShell>
  );
}
