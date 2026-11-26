import React, { useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  MessageSquareWarning,
  Smile,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';

export default function ReviewSummaryCards({
  kpis,
  comparisonLabel,
  onAnalyzeUnanalyzed,
  isAnalyzingBatch,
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

  const ratingDelta = kpis.ratingDelta;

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

  const analyzedTotal = Math.max(1, kpis.analyzedCount || 0);
  const posShare = kpis.analyzedCount > 0 ? Math.round(((kpis.positiveCount || 0) / analyzedTotal) * 100) : 0;
  const negShare = kpis.analyzedCount > 0 ? Math.round(((kpis.negativeCount || 0) / analyzedTotal) * 100) : 0;
  const neuShare = kpis.analyzedCount > 0 ? Math.max(0, 100 - posShare - negShare) : 0;

  return (
    <section
      aria-label={isId ? 'Ringkasan KPI Ulasan Pelanggan' : 'Customer Review KPI Summary'}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Rating Rata-Rata Toko (Primary KPI) */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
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
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-warning-bg)] text-[var(--app-warning-text)] transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <Star className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline gap-1">
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {fmtPct(kpis.weightedAvgRating, 1)}
              </p>
              <span className="text-sm font-bold text-[var(--app-text-muted)] tabular-nums">
                / 5.0
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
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
                    ? 'Semua kanal'
                    : 'All channels'
                  : `${ratingDelta >= 0 ? '+' : ''}${fmtPct(ratingDelta, 1)}`}
              </span>
            </div>
          </div>
        </article>

        {/* 2. Sentimen Pelanggan dengan Visualisasi Sederhana */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
              {copy.kpiSentimentTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-success-bg)] text-[var(--app-success-text)]"
            >
              <Smile className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {kpis.analyzedCount > 0 ? `${fmtPct(kpis.positivePct, 1)}%` : '-'}
              </p>
              {kpis.unanalyzedCount > 0 && onAnalyzeUnanalyzed && (
                <button
                  type="button"
                  disabled={isAnalyzingBatch}
                  onClick={onAnalyzeUnanalyzed}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-warning-text)] hover:opacity-90 disabled:opacity-50"
                >
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{isId ? `Analisis (${kpis.unanalyzedCount})` : `Analyze (${kpis.unanalyzedCount})`}</span>
                </button>
              )}
            </div>

            {/* Simple 3-Part Sentiment Visualization Bar */}
            <div
              aria-hidden="true"
              className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]"
            >
              <div
                className="bg-[var(--app-success)] transition-[width]"
                style={{ width: `${posShare}%` }}
              />
              <div
                className="bg-[var(--app-warning)] transition-[width]"
                style={{ width: `${neuShare}%` }}
              />
              <div
                className="bg-[var(--app-danger)] transition-[width]"
                style={{ width: `${negShare}%` }}
              />
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--app-text-muted)] tabular-nums">
              <span className="text-[var(--app-success-text)]">
                {kpis.positiveCount} {isId ? 'Positif' : 'Pos'}
              </span>
              <span>
                {Math.max(0, (kpis.analyzedCount || 0) - (kpis.positiveCount || 0) - (kpis.negativeCount || 0))}{' '}
                {isId ? 'Netral' : 'Neu'}
              </span>
              <span className={kpis.negativeCount > 0 ? 'text-[var(--app-danger-text)]' : ''}>
                {kpis.negativeCount} {isId ? 'Negatif' : 'Neg'}
              </span>
            </div>
          </div>
        </article>

        {/* 3. Total Ulasan Terverifikasi */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
              {copy.kpiTotalTitle}
            </h2>
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
            >
              <BadgeCheck className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {fmtNum(kpis.totalVerified)}
              </p>
              <span className="text-sm font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Ulasan' : 'Reviews'}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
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
                    ? comparisonLabel
                    : `${totalDelta >= 0 ? '+' : ''}${fmtPct(totalDelta, 1)}%`}
                </span>
              </span>
            </div>
          </div>
        </article>

        {/* 4. Ulasan Perlu Balasan / Tindak Lanjut */}
        <article className="surface-card-interactive flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xs font-bold text-[var(--app-text-secondary)]">
              {isId ? 'Perlu Balasan' : 'Awaiting Reply'}
            </h2>
            <div
              aria-hidden="true"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                kpis.needsResponseCount > 0
                  ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                  : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              }`}
            >
              <MessageSquareWarning className="h-4 w-4" />
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <p className="text-2xl font-extrabold tracking-tight text-[var(--app-text-primary)] tabular-nums">
                {fmtNum(kpis.needsResponseCount)}
              </p>
              <span className="text-sm font-semibold text-[var(--app-text-secondary)]">
                {isId ? 'Ulasan' : 'Pending'}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  kpis.needsResponseCount > 0
                    ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                    : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                }`}
              >
                {kpis.needsResponseCount > 0
                  ? isId
                    ? 'Belum dibalas'
                    : 'Needs Reply'
                  : isId
                    ? 'Semua terbalas'
                    : 'All Replied'}
              </span>
            </div>
          </div>
        </article>
      </div>

      {/* Expandable Weighted Rating Breakdown by Channel */}
      {showChannelRatings && (
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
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
