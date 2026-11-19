import React from 'react';
import {
  ArrowUpDown,
  Calendar,
  Filter,
  MessageSquare,
  Radio,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import { REVIEW_PLATFORMS } from '../../constants/reviewData';

export default function ReviewFilterBar({
  searchQuery,
  onChangeSearch,
  period,
  onChangePeriod,
  periodOptions,
  customStartDate,
  onChangeCustomStartDate,
  customEndDate,
  onChangeCustomEndDate,
  channelFilter,
  onChangeChannelFilter,
  ratingFilter,
  onChangeRatingFilter,
  sentimentFilter,
  onChangeSentimentFilter,
  responseStatusFilter,
  onChangeResponseStatusFilter,
  sortBy,
  onChangeSortBy,
  onResetFilters,
  hasActiveFilters,
  lang,
  copy,
}) {
  const isId = lang === 'ID';

  const channelOptions = REVIEW_PLATFORMS.filter((p) => p.id !== 'custom_webhook');

  return (
    <section
      aria-label={isId ? 'Toolbar Pencarian & Filter Ulasan' : 'Review Search & Filter Toolbar'}
      className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28] sm:p-4"
    >
      <div className="flex flex-col gap-3">
        {/* Top Row: Search Input + Reset */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="review-search-input" className="sr-only">
              {copy.searchPlaceholder}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              id="review-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-9 text-xs font-medium text-slate-800 placeholder:text-slate-400 transition-colors focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-orange-400 dark:focus:bg-slate-900 sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label={isId ? 'Hapus pencarian ulasan' : 'Clear review search'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            aria-label={copy.resetFilter}
            className={`inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[#C24615] ${
              hasActiveFilters
                ? 'border-[#F3C5A8] bg-[#FFF8F2] text-[#C24615] hover:bg-[#FFEFE5] dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300 dark:hover:bg-orange-950/70'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilter}</span>
          </button>
        </div>

        {/* Bottom Row: Period, Channel, Rating, Sentiment, Response Status, Sort */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {/* Period */}
          <div className="relative">
            <label htmlFor="review-period-select" className="sr-only">
              {isId ? 'Periode ulasan' : 'Review period'}
            </label>
            <Calendar
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="review-period-select"
              value={period}
              onChange={(e) => onChangePeriod(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              {periodOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Channel */}
          <div className="relative">
            <label htmlFor="review-channel-select" className="sr-only">
              {isId ? 'Filter kanal platform' : 'Filter channel'}
            </label>
            <Radio
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="review-channel-select"
              value={channelFilter}
              onChange={(e) => onChangeChannelFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="all">
                {isId ? 'Kanal: Semua Kanal' : 'Channel: All Channels'}
              </option>
              {channelOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Rating */}
          <div className="relative">
            <label htmlFor="review-rating-select" className="sr-only">
              {isId ? 'Filter rating bintang' : 'Filter star rating'}
            </label>
            <Star
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="review-rating-select"
              value={ratingFilter}
              onChange={(e) => onChangeRatingFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="all">{isId ? 'Rating: Semua' : 'Rating: All'}</option>
              <option value="5">{isId ? 'Bintang 5' : '5 Stars'}</option>
              <option value="4">{isId ? 'Bintang 4' : '4 Stars'}</option>
              <option value="3">{isId ? 'Bintang 3' : '3 Stars'}</option>
              <option value="2">{isId ? 'Bintang 2' : '2 Stars'}</option>
              <option value="1">{isId ? 'Bintang 1' : '1 Star'}</option>
              <option value="high">{isId ? 'Rating Tinggi (4-5)' : 'High Rating (4-5)'}</option>
              <option value="low">{isId ? 'Rating Rendah (1-3)' : 'Low Rating (1-3)'}</option>
            </select>
          </div>

          {/* Sentiment */}
          <div className="relative">
            <label htmlFor="review-sentiment-select" className="sr-only">
              {isId ? 'Filter sentimen' : 'Filter sentiment'}
            </label>
            <Filter
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="review-sentiment-select"
              value={sentimentFilter}
              onChange={(e) => onChangeSentimentFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="all">{isId ? 'Sentimen: Semua' : 'Sentiment: All'}</option>
              <option value="positive">{isId ? 'Positif' : 'Positive'}</option>
              <option value="neutral">{isId ? 'Netral' : 'Neutral'}</option>
              <option value="negative">{isId ? 'Negatif' : 'Negative'}</option>
              <option value="unanalyzed">{isId ? 'Belum Dianalisis' : 'Unanalyzed'}</option>
            </select>
          </div>

          {/* Response Status */}
          <div className="relative">
            <label htmlFor="review-response-select" className="sr-only">
              {isId ? 'Filter status respons' : 'Filter response status'}
            </label>
            <MessageSquare
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="review-response-select"
              value={responseStatusFilter}
              onChange={(e) => onChangeResponseStatusFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="all">{isId ? 'Status: Semua' : 'Response: All'}</option>
              <option value="pending">{isId ? 'Belum Dibalas' : 'Pending Reply'}</option>
              <option value="awaiting_response">{isId ? 'Menunggu Respons' : 'Awaiting Response'}</option>
              <option value="draft">{isId ? 'Draft Respons' : 'Draft Reply'}</option>
              <option value="replied">{isId ? 'Sudah Dibalas' : 'Replied'}</option>
              <option value="needs_review">{isId ? 'Perlu Tinjauan' : 'Needs Review'}</option>
              <option value="resolved">{isId ? 'Ditandai Selesai' : 'Resolved'}</option>
            </select>
          </div>

          {/* Sort */}
          <div className="relative">
            <label htmlFor="review-sort-select" className="sr-only">
              {isId ? 'Urutkan ulasan' : 'Sort reviews'}
            </label>
            <ArrowUpDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <select
              id="review-sort-select"
              value={sortBy}
              onChange={(e) => onChangeSortBy(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-7 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-[#C24615] focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:border-orange-400"
            >
              <option value="newest">{isId ? 'Urutan: Terbaru' : 'Sort: Newest'}</option>
              <option value="oldest">{isId ? 'Urutan: Terlama' : 'Sort: Oldest'}</option>
              <option value="rating_desc">{isId ? 'Rating Tertinggi' : 'Highest Rating'}</option>
              <option value="rating_asc">{isId ? 'Rating Terendah' : 'Lowest Rating'}</option>
              <option value="needs_response_first">
                {isId ? 'Perlu Respons Dulu' : 'Needs Response First'}
              </option>
            </select>
          </div>
        </div>

        {/* Custom Date Range (WIB) */}
        {period === 'custom' && (
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:flex-row sm:items-end">
            <div className="flex-1 sm:max-w-[200px]">
              <label
                htmlFor="review-custom-start"
                className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300"
              >
                {isId ? 'Tanggal Mulai (WIB)' : 'Start Date (WIB)'}
              </label>
              <input
                id="review-custom-start"
                type="date"
                value={customStartDate}
                onChange={(e) => onChangeCustomStartDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex-1 sm:max-w-[200px]">
              <label
                htmlFor="review-custom-end"
                className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300"
              >
                {isId ? 'Tanggal Selesai (WIB)' : 'End Date (WIB)'}
              </label>
              <input
                id="review-custom-end"
                type="date"
                value={customEndDate}
                onChange={(e) => onChangeCustomEndDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-semibold text-slate-900 focus:border-[#C24615] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
