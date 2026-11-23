import React, { useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  Radio,
  Smile,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatWibTime } from '../../utils/dateFormatter';

export default function ReviewSummaryCards({
  kpis,
  comparisonLabel,
  onAnalyzeUnanalyzed,
  isAnalyzingBatch,
  onOpenWebhookLogs,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [showChannelRatings, setShowChannelRatings] = useState(false);

  const fmtPct = (num, dec = 1) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(Number(num) || 0);

  const fmtNum = (num) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(Number(num) || 0);

  const totalDelta = kpis.totalDeltaPct;
  const totalUp = totalDelta === null || totalDelta >= 0;

  const sentDelta = kpis.sentimentDeltaPct;
  const sentUp = sentDelta === null || sentDelta >= 0;

  const ratingDelta = kpis.ratingDelta;
  const intStats = kpis.integrationStats || {};
  const lastSyncTime = intStats.latestSyncedAt
    ? formatWibTime(intStats.latestSyncedAt)
    : '-';

  const ratingQualLabel =
    kpis.totalVerified === 0
      ? isId
        ? 'Belum Ada Data'
        : 'No Data'
      : kpis.weightedAvgRating >= 4.5
        ? isId
          ? 'Sangat Baik'
          : 'Excellent'
        : kpis.weightedAvgRating >= 3.5
          ? isId
            ? 'Baik'
            : 'Good'
          : isId
            ? 'Perlu Perhatian'
            : 'Needs Attention';

  const webhookHeadline =
    intStats.isDemoMode
      ? isId
        ? `${intStats.simulatedCount} Simulasi`
        : `${intStats.simulatedCount} Simulated`
      : isId
        ? `${intStats.connectedCount} Terhubung`
        : `${intStats.connectedCount} Connected`;

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Ulasan Pelanggan' : 'Customer Review KPI Summary'}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Total Ulasan Terverifikasi */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiTotalTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
            >
              <BadgeCheck className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline gap-1.5">
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {fmtNum(kpis.totalVerified)}
              </p>
              <span className="text-sm font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Ulasan' : 'Reviews'}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {fmtNum(kpis.satisfiedCount)} {isId ? 'Puas' : 'Satisfied'} •{' '}
              {fmtNum(kpis.needsResponseCount)}{' '}
              {isId ? 'Perlu Respons' : 'Needs Reply'}
            </p>
            {kpis.spamQuarantinedCount > 0 && (
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                {kpis.spamQuarantinedCount}{' '}
                {isId
                  ? 'indikasi spam dikecualikan'
                  : 'suspected spam excluded'}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  totalUp
                    ? 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                    : 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                }`}
              >
                {totalUp ? (
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-3 w-3" aria-hidden="true" />
                )}
                <span>
                  {totalDelta === null
                    ? isId
                      ? 'Periode Dasar'
                      : 'Baseline'
                    : `${totalDelta >= 0 ? '+' : ''}${fmtPct(totalDelta, 1)}% ${comparisonLabel}`}
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {isId ? `Sync ${lastSyncTime}` : `Sync ${lastSyncTime}`}
              </span>
            </div>
          </div>
        </article>

        {/* 2. Rating Rata-Rata Toko (Weighted Average) */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiRatingTitle}
            </h2>
            <button
              type="button"
              onClick={() => setShowChannelRatings((p) => !p)}
              aria-expanded={showChannelRatings}
              aria-label={
                isId
                  ? 'Tampilkan rincian rating tertimbang per kanal'
                  : 'Toggle weighted channel rating breakdown'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-warning-bg)] text-[var(--app-warning-text)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Star className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline gap-1">
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {fmtPct(kpis.weightedAvgRating, 1)}
              </p>
              <span className="text-sm font-bold text-[var(--app-text-muted)] tabular-nums">
                / 5.0
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `Rata-rata tertimbang dari ${fmtNum(kpis.totalVerified)} ulasan valid`
                : `Weighted mean across ${fmtNum(kpis.totalVerified)} valid reviews`}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowChannelRatings((p) => !p)}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--app-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-success-text)] transition-colors hover:opacity-90"
              >
                <span>{ratingQualLabel}</span>
                {showChannelRatings ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
              <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {ratingDelta === null
                  ? isId
                    ? 'Semua Kanal'
                    : 'All Channels'
                  : `${ratingDelta >= 0 ? '+' : ''}${fmtPct(ratingDelta, 1)} vs bln lalu`}
              </span>
            </div>
          </div>
        </article>

        {/* 3. Sentimen Positif Bulan Ini */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiSentimentTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
            >
              <Smile className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {kpis.analyzedCount > 0 ? `${fmtPct(kpis.positivePct, 1)}%` : '-'}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)] tabular-nums">
              {isId
                ? `Target Kepuasan Rasa ${kpis.satisfactionTargetPct}% (${kpis.positiveCount}/${kpis.analyzedCount} teranalisis)`
                : `Taste Target ${kpis.satisfactionTargetPct}% (${kpis.positiveCount}/${kpis.analyzedCount} analyzed)`}
            </p>
            {kpis.unanalyzedCount > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-[var(--app-warning-text)] tabular-nums">
                  {kpis.unanalyzedCount}{' '}
                  {isId ? 'belum dianalisis' : 'unanalyzed'}
                </span>
                {onAnalyzeUnanalyzed && (
                  <button
                    type="button"
                    disabled={isAnalyzingBatch}
                    onClick={onAnalyzeUnanalyzed}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--app-warning-text)] hover:opacity-90 disabled:opacity-50"
                  >
                    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>{isId ? 'Analisis Demo' : 'Run Demo'}</span>
                  </button>
                )}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  sentUp
                    ? 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                    : 'bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                }`}
              >
                {sentUp ? (
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-3 w-3" aria-hidden="true" />
                )}
                <span>
                  {sentDelta === null
                    ? isId
                      ? 'Analisis Demo'
                      : 'Demo Analysis'
                    : `${sentDelta >= 0 ? '+' : ''}${fmtPct(sentDelta, 1)}% ${comparisonLabel}`}
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {kpis.negativeCount} {isId ? 'negatif' : 'negative'}
              </span>
            </div>
          </div>
        </article>

        {/* 4. Status Webhook & Kanal */}
        <article className="flex flex-col justify-between rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {copy.kpiWebhookTitle}
            </h2>
            <button
              type="button"
              onClick={onOpenWebhookLogs}
              aria-label={
                isId
                  ? 'Buka log webhook & simulasi integrasi'
                  : 'Open webhook logs & simulation'
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-info-bg)] text-[var(--app-info-text)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Radio className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
              {webhookHeadline}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--app-text-secondary)]">
              {isId
                ? `Google Maps, GoFood, GrabFood (${intStats.manualCount} Impor Manual)`
                : `Google Maps, GoFood, GrabFood (${intStats.manualCount} Manual CSV)`}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenWebhookLogs}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                  intStats.isDemoMode
                    ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)] hover:opacity-90'
                    : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)] hover:opacity-90'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    intStats.isDemoMode ? 'bg-[var(--app-warning)]' : 'bg-[var(--app-success)]'
                  }`}
                />
                <span>
                  {intStats.isDemoMode
                    ? isId
                      ? 'Simulasi Integrasi'
                      : 'Integration Simulation'
                    : isId
                      ? 'Live Siaga'
                      : 'Live Ready'}
                </span>
              </button>
              <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                {intStats.errorCount > 0
                  ? `${intStats.errorCount} ${isId ? 'gangguan' : 'errors'}`
                  : isId
                    ? 'Mode Demo Lokal'
                    : 'Local Demo Mode'}
              </span>
            </div>
          </div>
        </article>
      </div>

      {/* Expandable Weighted Rating Breakdown by Channel */}
      {showChannelRatings && (
        <div className="rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
                {isId
                  ? 'Rating Rata-Rata Tertimbang Per Kanal'
                  : 'Weighted Average Rating by Channel'}
              </h3>
              <p className="text-[11px] text-[var(--app-text-secondary)]">
                {isId
                  ? 'Dihitung dari Total Nilai Rating dibagi Jumlah Ulasan Valid di tiap kanal (bukan rata-rata sederhana).'
                  : 'Calculated from Total Rating Score divided by Valid Reviews per channel (true weighted average).'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowChannelRatings(false)}
              className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-light)]"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
          </div>

          {kpis.channelRatings.length === 0 ? (
            <p className="text-xs text-[var(--app-text-muted)]">
              {isId ? 'Belum ada data rating pada periode ini.' : 'No ratings in this period yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {kpis.channelRatings.map((ch) => (
                <div
                  key={ch.platformId}
                  className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2.5"
                >
                  <p className="text-[11px] font-bold text-[var(--app-text-secondary)]">
                    {ch.label}
                  </p>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-extrabold text-[var(--app-text-primary)] tabular-nums">
                      {fmtPct(ch.avgRating, 1)} / 5.0
                    </span>
                    <span className="text-[11px] font-medium text-[var(--app-text-muted)] tabular-nums">
                      {ch.count} {isId ? 'ulasan' : 'reviews'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
