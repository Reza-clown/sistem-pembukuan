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
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiTotalTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
            >
              <BadgeCheck className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline gap-1.5">
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {fmtNum(kpis.totalVerified)}
              </p>
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {isId ? 'Ulasan' : 'Reviews'}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {fmtNum(kpis.satisfiedCount)} {isId ? 'Puas' : 'Satisfied'} •{' '}
              {fmtNum(kpis.needsResponseCount)}{' '}
              {isId ? 'Perlu Respons' : 'Needs Reply'}
            </p>
            {kpis.spamQuarantinedCount > 0 && (
              <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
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
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {isId ? `Sync ${lastSyncTime}` : `Sync ${lastSyncTime}`}
              </span>
            </div>
          </div>
        </article>

        {/* 2. Rating Rata-Rata Toko (Weighted Average) */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60"
            >
              <Star className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline gap-1">
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {fmtPct(kpis.weightedAvgRating, 1)}
              </p>
              <span className="text-sm font-bold text-slate-500 tabular-nums dark:text-slate-400">
                / 5.0
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {isId
                ? `Rata-rata tertimbang dari ${fmtNum(kpis.totalVerified)} ulasan valid`
                : `Weighted mean across ${fmtNum(kpis.totalVerified)} valid reviews`}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowChannelRatings((p) => !p)}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 transition-colors hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <span>{ratingQualLabel}</span>
                {showChannelRatings ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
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
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.kpiSentimentTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <Smile className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {kpis.analyzedCount > 0 ? `${fmtPct(kpis.positivePct, 1)}%` : '-'}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
              {isId
                ? `Target Kepuasan Rasa ${kpis.satisfactionTargetPct}% (${kpis.positiveCount}/${kpis.analyzedCount} teranalisis)`
                : `Taste Target ${kpis.satisfactionTargetPct}% (${kpis.positiveCount}/${kpis.analyzedCount} analyzed)`}
            </p>
            {kpis.unanalyzedCount > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                  {kpis.unanalyzedCount}{' '}
                  {isId ? 'belum dianalisis' : 'unanalyzed'}
                </span>
                {onAnalyzeUnanalyzed && (
                  <button
                    type="button"
                    disabled={isAnalyzingBatch}
                    onClick={onAnalyzeUnanalyzed}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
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
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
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
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {kpis.negativeCount} {isId ? 'negatif' : 'negative'}
              </span>
            </div>
          </div>
        </article>

        {/* 4. Status Webhook & Kanal */}
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition-colors hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60"
            >
              <Radio className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5">
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {webhookHeadline}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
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
                    ? 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    intStats.isDemoMode ? 'bg-amber-500' : 'bg-emerald-500'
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
              <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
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
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                {isId
                  ? 'Rating Rata-Rata Tertimbang Per Kanal'
                  : 'Weighted Average Rating by Channel'}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {isId
                  ? 'Dihitung dari Total Nilai Rating dibagi Jumlah Ulasan Valid di tiap kanal (bukan rata-rata sederhana).'
                  : 'Calculated from Total Rating Score divided by Valid Reviews per channel (true weighted average).'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowChannelRatings(false)}
              className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#C24615] hover:bg-amber-100 dark:text-orange-300 dark:hover:bg-amber-900/50"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
          </div>

          {kpis.channelRatings.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isId ? 'Belum ada data rating pada periode ini.' : 'No ratings in this period yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {kpis.channelRatings.map((ch) => (
                <div
                  key={ch.platformId}
                  className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-[#151B28]"
                >
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {ch.label}
                  </p>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {fmtPct(ch.avgRating, 1)} / 5.0
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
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
