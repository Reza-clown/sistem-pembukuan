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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
          <p className="text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Uji Alur Ingestion (Simulasi Lokal):' : 'Test Ingestion Pipeline (Local Simulation):'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => runSimulation('valid')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            >
              {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isId ? 'Simulasi Event Baru' : 'Simulate New Event'}</span>
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => runSimulation('duplicate')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--app-warning-text)]" aria-hidden="true" />
              <span>{isId ? 'Uji Event Duplikat' : 'Test Duplicate Guard'}</span>
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => runSimulation('invalid')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--app-danger-text)]" aria-hidden="true" />
              <span>{isId ? 'Uji Payload Invalid' : 'Test Invalid Payload'}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              feedback.outcome === 'validation_error'
                ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                : feedback.outcome === 'duplicate_skipped'
                  ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                  : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Logs List */}
        <div className="max-h-[400px] overflow-y-auto rounded-2xl border border-[var(--app-border)]">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--app-divider)] bg-[var(--app-surface-secondary)] text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
                <th className="py-3 pl-4 pr-3">{isId ? 'WAKTU & EVENT' : 'TIME & EVENT'}</th>
                <th className="px-3 py-3">{isId ? 'KANAL' : 'CHANNEL'}</th>
                <th className="px-3 py-3">{isId ? 'STATUS' : 'STATUS'}</th>
                <th className="px-3 py-3">{isId ? 'KETERANGAN' : 'MESSAGE'}</th>
                <th className="py-3 pl-3 pr-4 text-right">{isId ? 'LATENSI' : 'LATENCY'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-divider)] text-xs">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[var(--app-surface-secondary)]">
                  <td className="py-3 pl-4 pr-3 align-top">
                    <p className="font-bold text-[var(--app-text-primary)] tabular-nums">
                      {log.eventType}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                      {formatWibDateTime(log.receivedAt, lang)}
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <PlatformChip platformId={log.platform} compact />
                    <p className="mt-1 text-[10px] font-mono text-[var(--app-text-muted)]">
                      {log.externalReviewId}
                    </p>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        log.status === 'processed'
                          ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                          : log.status === 'duplicate_skipped'
                            ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                            : 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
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
                  <td className="px-3 py-3 align-top text-[var(--app-text-secondary)]">
                    {isId ? log.messageId : log.messageEn}
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right align-top font-semibold text-[var(--app-text-secondary)] tabular-nums">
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
