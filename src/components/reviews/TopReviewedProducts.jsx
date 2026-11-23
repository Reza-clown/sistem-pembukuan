import React, { useState } from 'react';
import { Award, Star, TrendingDown, TrendingUp } from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';
import { PlatformChip } from './SentimentBadge';

function ProductInsightModal({ product, onClose, lang }) {
  const isId = lang === 'ID';
  if (!product) return null;

  return (
    <InventoryModalShell
      titleId="product-satisfaction-insight-title"
      title={product.productName}
      subtitle={isId ? product.categoryLabelId : product.categoryLabelEn}
      maxWidthClass="max-w-lg"
      onClose={onClose}
    >
      <div className="space-y-4">
        {product.product && (
          <div className="flex items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <ProductThumbnail
              product={product.product}
              iconKey={product.product?.iconKey || 'pie'}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                {product.product.name}
              </p>
              <p className="text-[11px] text-[var(--app-text-muted)] tabular-nums">
                #{product.product.sku}
              </p>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <p className="text-[10px] font-bold uppercase text-[var(--app-text-muted)]">
              {isId ? 'Total Ulasan' : 'Total Reviews'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {product.totalReviews}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <p className="text-[10px] font-bold uppercase text-[var(--app-text-muted)]">
              {isId ? 'Rating Rata-Rata' : 'Avg Rating'}
            </p>
            <p className="mt-1 flex items-center gap-1 text-lg font-extrabold text-[var(--app-text-primary)] tabular-nums">
              <Star className="h-4 w-4 fill-[var(--app-warning)] text-[var(--app-warning)]" aria-hidden="true" />
              <span>{product.avgRating.toFixed(1)}</span>
            </p>
          </div>
          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <p className="text-[10px] font-bold uppercase text-[var(--app-text-muted)]">
              {isId ? 'Sentimen Positif' : 'Positive %'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-[var(--app-success-text)] tabular-nums">
              {product.positivePct}%
            </p>
          </div>
          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
            <p className="text-[10px] font-bold uppercase text-[var(--app-text-muted)]">
              {isId ? 'Ulasan Negatif' : 'Negative'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-[var(--app-danger-text)] tabular-nums">
              {product.negativeCount}
            </p>
          </div>
        </div>

        {/* Rating Trend */}
        <div className="flex items-center justify-between rounded-xl border border-[var(--app-border)] px-3.5 py-2.5 text-xs">
          <span className="font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Tren Rating Ulasan Terbaru vs Terdahulu:' : 'Recent vs Prior Rating Trend:'}
          </span>
          {product.trendDelta === null ? (
            <span className="text-[var(--app-text-muted)]">
              {isId ? 'Belum cukup data' : 'Insufficient data'}
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1 font-extrabold tabular-nums ${
                product.trendDelta >= 0
                  ? 'text-[var(--app-success-text)]'
                  : 'text-[var(--app-danger-text)]'
              }`}
            >
              {product.trendDelta >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {product.trendDelta >= 0 ? '+' : ''}
                {product.trendDelta.toFixed(1)} {isId ? 'poin' : 'pts'}
              </span>
            </span>
          )}
        </div>

        {/* Topic Breakdown */}
        <div>
          <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {isId ? 'Aspek & Topik yang Sering Disebut' : 'Frequently Mentioned Topics'}
          </h4>
          {product.topicInsights.length === 0 ? (
            <p className="text-xs text-[var(--app-text-muted)]">
              {isId ? 'Belum ada topik aspek yang terpetakan.' : 'No topic insights yet.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {product.topicInsights.map((t) => (
                <li
                  key={t.label}
                  className="flex items-center justify-between rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs"
                >
                  <span className="font-bold text-[var(--app-text-primary)]">
                    {t.label} ({t.total})
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      t.negative > 0
                        ? 'bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                        : 'bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                    }`}
                  >
                    {isId ? t.verdictId : t.verdictEn}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Common Complaints */}
        <div>
          <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-secondary)]">
            {isId ? 'Keluhan / Catatan Perbaikan' : 'Reported Issues / Complaints'}
          </h4>
          {product.complaints.length === 0 ? (
            <p className="rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-3 py-2.5 text-xs font-medium text-[var(--app-success-text)]">
              {isId
                ? 'Tidak ada keluhan tercatat untuk produk ini pada dataset aktif.'
                : 'No complaints recorded for this product in the active dataset.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {product.complaints.map((cmp) => (
                <li
                  key={cmp.id}
                  className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <PlatformChip platformId={cmp.platform} compact />
                    <span className="font-bold text-[var(--app-danger-text)] tabular-nums">
                      Rating {cmp.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[var(--app-text-secondary)]">
                    &ldquo;{cmp.text}&rdquo;
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </InventoryModalShell>
  );
}

export default function TopReviewedProducts({
  productHighlights = [],
  kpis,
  periodShortLabel,
  lang = 'ID',
  copy,
}) {
  const isId = lang === 'ID';
  const [selectedProduct, setSelectedProduct] = useState(null);

  const topTwo = productHighlights.slice(0, 2);
  const sentimentPct = kpis?.positivePct ?? 0;
  const targetPct = kpis?.satisfactionTargetPct ?? 92;
  const weightedRating = kpis?.weightedAvgRating ?? 0;

  return (
    <>
      <section
        aria-labelledby="top-reviewed-products-heading"
        className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]"
            >
              <Award className="h-4 w-4" />
            </div>
            <h2
              id="top-reviewed-products-heading"
              className="truncate text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]"
            >
              {copy.highlightsTitle}
            </h2>
          </div>

          <span className="shrink-0 text-[11px] font-semibold text-[var(--app-text-muted)]">
            {periodShortLabel}
          </span>
        </div>

        {topTwo.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--app-border)] px-3 py-6 text-center text-xs text-[var(--app-text-muted)]">
            {isId
              ? 'Belum ada ulasan terhubung produk pada periode ini.'
              : 'No product-linked reviews found in this period.'}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {topTwo.map((prod, idx) => {
              const isFirst = idx === 0;
              return (
                <li key={prod.key}>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(prod)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
                      isFirst
                        ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] hover:bg-[var(--app-primary-subtle)]'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <ProductThumbnail
                          product={prod.product}
                          iconKey={prod.product?.iconKey || 'pie'}
                          size="sm"
                        />
                        <span
                          className={`absolute -left-1.5 -top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[var(--app-card-bg)] text-[9px] font-extrabold tabular-nums ${
                            isFirst
                              ? 'bg-[var(--app-primary)] text-white'
                              : 'bg-[var(--app-text-secondary)] text-[var(--app-card-bg)]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                          {prod.productName}
                        </p>
                        <p className="truncate text-[11px] text-[var(--app-text-muted)]">
                          {isId ? prod.categoryLabelId : prod.categoryLabelEn}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-xs font-extrabold text-[var(--app-success-text)] tabular-nums">
                        +{prod.positiveCount} {isId ? 'Positif' : 'Positive'}
                      </p>
                      <p className="text-[10px] font-semibold text-[var(--app-text-muted)] tabular-nums">
                        {prod.avgRating.toFixed(1)}/5 ({prod.totalReviews})
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* Satisfaction Target Progress (distinct from Rating & Sentiment) */}
        <div className="mt-4 border-t border-[var(--app-divider)] pt-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--app-text-secondary)]">
              {copy.satisfactionTargetLabel}
            </span>
            <span className="font-extrabold text-[var(--app-text-primary)] tabular-nums">
              {sentimentPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={Math.round(sentimentPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={copy.satisfactionTargetLabel}
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--app-surface-secondary)]"
          >
            <div
              className="h-full rounded-full bg-[var(--app-primary)] transition-all"
              style={{ width: `${Math.min(100, Math.max(0, sentimentPct))}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[var(--app-text-muted)] tabular-nums">
            {isId
              ? `Target minimal: ${targetPct}% sentimen positif • Rating rata-rata: ${weightedRating.toFixed(1)}/5.0`
              : `Target: ${targetPct}% positive sentiment • Avg rating: ${weightedRating.toFixed(1)}/5.0`}
          </p>
        </div>
      </section>

      {selectedProduct && (
        <ProductInsightModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          lang={lang}
        />
      )}
    </>
  );
}
