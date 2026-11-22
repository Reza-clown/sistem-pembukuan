import React, { useMemo, useState } from 'react';
import { AlertCircle, Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { REVIEW_PLATFORMS } from '../../constants/reviewData';
import { filterReviews, getReviewPeriodOptions, sortReviews } from '../../utils/reviewFilters';

export default function ReviewExportModal({
  allReviews = [],
  filteredReviews = [],
  activeFiltersLabel = '',
  outletsMap = {},
  kpis = null,
  productHighlights = [],
  canExport = true,
  onRunExport,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [scope, setScope] = useState('active_filters'); // 'active_filters' | 'custom_criteria' | 'all'
  const [platform, setPlatform] = useState('all');
  const [period, setPeriod] = useState('month');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [sentimentFilter, setSentimentFilter] = useState('all');
  const [responseStatusFilter, setResponseStatusFilter] = useState('all');
  const [format, setFormat] = useState('xlsx');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');

  const periodOptions = useMemo(() => getReviewPeriodOptions(lang), [lang]);

  const targetReviews = useMemo(() => {
    if (scope === 'active_filters') {
      return filteredReviews;
    }
    if (scope === 'all') {
      return sortReviews(
        allReviews.filter((r) => !r.isArchived),
        'newest',
      );
    }
    const filtered = filterReviews(
      allReviews,
      {
        channelFilter: platform,
        period,
        ratingFilter,
        sentimentFilter,
        responseStatusFilter,
      },
      outletsMap,
    );
    return sortReviews(filtered, 'newest');
  }, [
    scope,
    filteredReviews,
    allReviews,
    platform,
    period,
    ratingFilter,
    sentimentFilter,
    responseStatusFilter,
    outletsMap,
  ]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isExporting) return;
    setError('');
    setIsExporting(true);
    try {
      const periodMeta = periodOptions.find((p) => p.id === period);
      await onRunExport({
        reviews: targetReviews,
        format,
        periodLabel:
          scope === 'active_filters'
            ? activeFiltersLabel
            : scope === 'all'
              ? isId
                ? 'Seluruh Ulasan'
                : 'All Reviews'
              : periodMeta?.label || period,
        kpis,
        productHighlights,
      });
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          (isId ? 'Gagal mengekspor rekap ulasan.' : 'Failed to export review recap.'),
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="review-export-modal-title"
      title={isId ? 'Unduh Rekap Ulasan Pelanggan' : 'Export Customer Reviews Recap'}
      subtitle={
        isId
          ? 'Ekspor laporan ulasan lengkap dalam format Excel (.xlsx) asli atau CSV berdasarkan filter pilihan Anda.'
          : 'Export customer review records into genuine Excel (.xlsx) or CSV format with your chosen filters.'
      }
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Scope Selection */}
        <div>
          <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            {isId ? 'Cakupan Data Ekspor' : 'Export Data Scope'}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              {
                id: 'active_filters',
                labelId: `Sesuai Filter Aktif (${filteredReviews.length})`,
                labelEn: `Active Filters (${filteredReviews.length})`,
              },
              {
                id: 'all',
                labelId: `Seluruh Ulasan (${allReviews.filter((r) => !r.isArchived).length})`,
                labelEn: `All Reviews (${allReviews.filter((r) => !r.isArchived).length})`,
              },
              {
                id: 'custom_criteria',
                labelId: 'Pilih Kriteria Khusus',
                labelEn: 'Custom Criteria',
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  scope === opt.id
                    ? 'border-[#C24615] bg-[#FFF8F2] text-[#C24615] dark:border-orange-500/50 dark:bg-orange-950/50 dark:text-orange-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {isId ? opt.labelId : opt.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Criteria Controls */}
        {scope === 'custom_criteria' && (
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/40 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exp-platform"
                className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Platform' : 'Platform'}
              </label>
              <select
                id="exp-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{isId ? 'Semua Platform' : 'All Platforms'}</option>
                {REVIEW_PLATFORMS.filter((p) => p.id !== 'custom_webhook').map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="exp-period"
                className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Periode' : 'Period'}
              </label>
              <select
                id="exp-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {periodOptions
                  .filter((p) => p.id !== 'custom')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="exp-rating"
                className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                Rating
              </label>
              <select
                id="exp-rating"
                value={ratingFilter}
                onChange={(e) => setRatingFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{isId ? 'Semua Rating' : 'All Ratings'}</option>
                <option value="5">5 Stars</option>
                <option value="4">4 Stars</option>
                <option value="3">3 Stars</option>
                <option value="2">2 Stars</option>
                <option value="1">1 Star</option>
                <option value="low">{isId ? 'Rating Rendah (1-3)' : 'Low (1-3)'}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="exp-sentiment"
                className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Sentimen' : 'Sentiment'}
              </label>
              <select
                id="exp-sentiment"
                value={sentimentFilter}
                onChange={(e) => setSentimentFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{isId ? 'Semua Sentimen' : 'All Sentiments'}</option>
                <option value="positive">{isId ? 'Positif' : 'Positive'}</option>
                <option value="neutral">{isId ? 'Netral' : 'Neutral'}</option>
                <option value="negative">{isId ? 'Negatif' : 'Negative'}</option>
                <option value="unanalyzed">{isId ? 'Belum Dianalisis' : 'Unanalyzed'}</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="exp-response-status"
                className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Status Respons' : 'Response Status'}
              </label>
              <select
                id="exp-response-status"
                value={responseStatusFilter}
                onChange={(e) => setResponseStatusFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="all">{isId ? 'Semua Status Respons' : 'All Statuses'}</option>
                <option value="pending">{isId ? 'Belum Dibalas' : 'Pending'}</option>
                <option value="draft">{isId ? 'Draft Respons' : 'Draft'}</option>
                <option value="replied">{isId ? 'Sudah Dibalas' : 'Replied'}</option>
                <option value="needs_review">{isId ? 'Perlu Tinjauan' : 'Needs Review'}</option>
                <option value="resolved">{isId ? 'Ditandai Selesai' : 'Resolved'}</option>
              </select>
            </div>
          </div>
        )}

        {/* Format Selector */}
        <div>
          <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            {isId ? 'Format File' : 'File Format'}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[
              {
                id: 'xlsx',
                title: 'Excel Workbook (.xlsx)',
                descId: '3 lembar kerja: Rekap Ulasan, Ringkasan KPI, Sorotan Produk',
                descEn: '3 sheets: Review Recap, KPI Summary, Product Highlights',
              },
              {
                id: 'csv',
                title: 'CSV UTF-8 (.csv)',
                descId: 'Berkas teks tabel standar untuk olah data cepat',
                descEn: 'Standard UTF-8 BOM comma-separated values file',
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFormat(item.id)}
                className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
                  format === item.id
                    ? 'border-[#C24615] bg-[#FFF8F2] dark:border-orange-500/50 dark:bg-orange-950/40'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                }`}
              >
                <FileSpreadsheet
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    format === item.id ? 'text-[#C24615]' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {isId ? item.descId : item.descEn}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <p className="rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 tabular-nums dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300">
          {isId
            ? `Total baris siap diekspor: ${targetReviews.length} ulasan`
            : `Rows ready for export: ${targetReviews.length} reviews`}
        </p>

        {!canExport && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {isId
              ? 'Peran akun Anda tidak memiliki izin ekspor laporan.'
              : 'Your role lacks export permission.'}
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={isExporting || !canExport || targetReviews.length === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isId ? 'Unduh Rekap' : 'Download Recap'}</span>
          </button>
        </div>
      </form>
    </InventoryModalShell>
  );
}
