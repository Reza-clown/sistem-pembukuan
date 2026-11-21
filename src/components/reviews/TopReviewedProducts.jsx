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
          <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <ProductThumbnail
              product={product.product}
              iconKey={product.product?.iconKey || 'pie'}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                {product.product.name}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                #{product.product.sku}
              </p>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              {isId ? 'Total Ulasan' : 'Total Reviews'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
              {product.totalReviews}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              {isId ? 'Rating Rata-Rata' : 'Avg Rating'}
            </p>
            <p className="mt-1 flex items-center gap-1 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span>{product.avgRating.toFixed(1)}</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              {isId ? 'Sentimen Positif' : 'Positive %'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
              {product.positivePct}%
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              {isId ? 'Ulasan Negatif' : 'Negative'}
            </p>
            <p className="mt-1 text-lg font-extrabold text-rose-700 tabular-nums dark:text-rose-400">
              {product.negativeCount}
            </p>
          </div>
        </div>

        {/* Rating Trend */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-2.5 text-xs dark:border-slate-800">
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {isId ? 'Tren Rating Ulasan Terbaru vs Terdahulu:' : 'Recent vs Prior Rating Trend:'}
          </span>
          {product.trendDelta === null ? (
            <span className="text-slate-500 dark:text-slate-400">
              {isId ? 'Belum cukup data' : 'Insufficient data'}
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1 font-extrabold tabular-nums ${
                product.trendDelta >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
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
          <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {isId ? 'Aspek & Topik yang Sering Disebut' : 'Frequently Mentioned Topics'}
          </h4>
          {product.topicInsights.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isId ? 'Belum ada topik aspek yang terpetakan.' : 'No topic insights yet.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {product.topicInsights.map((t) => (
                <li
                  key={t.label}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {t.label} ({t.total})
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      t.negative > 0
                        ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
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
          <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {isId ? 'Keluhan / Catatan Perbaikan' : 'Reported Issues / Complaints'}
          </h4>
          {product.complaints.length === 0 ? (
            <p className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              {isId
                ? 'Tidak ada keluhan tercatat untuk produk ini pada dataset aktif.'
                : 'No complaints recorded for this product in the active dataset.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {product.complaints.map((cmp) => (
                <li
                  key={cmp.id}
                  className="rounded-xl border border-rose-200/70 bg-rose-50/60 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/30"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <PlatformChip platformId={cmp.platform} compact />
                    <span className="font-bold text-rose-700 tabular-nums dark:text-rose-300">
                      Rating {cmp.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">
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
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
            >
              <Award className="h-4 w-4" />
            </div>
            <h2
              id="top-reviewed-products-heading"
              className="truncate text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white"
            >
              {copy.highlightsTitle}
            </h2>
          </div>

          <span className="shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {periodShortLabel}
          </span>
        </div>

        {topTwo.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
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
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
                      isFirst
                        ? 'border-amber-200/70 bg-amber-50/50 hover:border-orange-300 hover:bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/20 dark:hover:bg-amber-950/40'
                        : 'border-slate-100 bg-slate-50/80 hover:border-orange-200 hover:bg-orange-50/40 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-orange-500/30 dark:hover:bg-slate-800/70'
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
                          className={`absolute -left-1.5 -top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-white text-[9px] font-extrabold tabular-nums dark:border-slate-800 ${
                            isFirst
                              ? 'bg-[#C24615] text-white'
                              : 'bg-slate-700 text-white dark:bg-slate-600'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          {prod.productName}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {isId ? prod.categoryLabelId : prod.categoryLabelEn}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-xs font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        +{prod.positiveCount} {isId ? 'Positif' : 'Positive'}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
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
        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {copy.satisfactionTargetLabel}
            </span>
            <span className="font-extrabold text-slate-900 tabular-nums dark:text-white">
              {sentimentPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={Math.round(sentimentPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={copy.satisfactionTargetLabel}
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full bg-[#C24615] transition-all dark:bg-[#D9531E]"
              style={{ width: `${Math.min(100, Math.max(0, sentimentPct))}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
