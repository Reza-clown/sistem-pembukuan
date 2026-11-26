import React, { useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  Filter,
  MessageSquare,
  Radio,
  RotateCcw,
  Search,
  SlidersHorizontal,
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
  const hasSecondaryFilters =
    channelFilter !== 'all' || sentimentFilter !== 'all' || sortBy !== 'newest';
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const isMoreOpen = showMoreFilters || hasSecondaryFilters;

  const channelOptions = REVIEW_PLATFORMS.filter((p) => p.id !== 'custom_webhook');

  return (
    <section
      aria-label={isId ? 'Toolbar Pencarian & Filter Ulasan' : 'Review Search & Filter Toolbar'}
      className="surface-card rounded-2xl p-3.5 sm:p-4"
    >
      <div className="flex flex-col gap-3">
        {/* Primary Row: Search + Period + Rating + Response Status + More/Reset */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-4">
            <label htmlFor="review-search-input" className="sr-only">
              {copy.searchPlaceholder}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <input
              id="review-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-10 pr-9 text-xs font-medium text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15 sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label={isId ? 'Hapus pencarian ulasan' : 'Clear review search'}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--app-text-muted)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Period */}
          <div className="relative lg:col-span-3">
            <label htmlFor="review-period-select" className="sr-only">
              {isId ? 'Periode ulasan' : 'Review period'}
            </label>
            <Calendar
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="review-period-select"
              value={period}
              onChange={(e) => onChangePeriod(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              {periodOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Rating */}
          <div className="relative lg:col-span-2">
            <label htmlFor="review-rating-select" className="sr-only">
              {isId ? 'Filter rating bintang' : 'Filter star rating'}
            </label>
            <Star
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="review-rating-select"
              value={ratingFilter}
              onChange={(e) => onChangeRatingFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              <option value="all">{isId ? 'Rating: Semua' : 'Rating: All'}</option>
              <option value="high">{isId ? 'Puas (4-5 Bintang)' : 'High (4-5 Stars)'}</option>
              <option value="low">{isId ? 'Perlu Cek (1-3 Bintang)' : 'Low (1-3 Stars)'}</option>
              <option value="5">{isId ? 'Bintang 5' : '5 Stars'}</option>
              <option value="4">{isId ? 'Bintang 4' : '4 Stars'}</option>
              <option value="3">{isId ? 'Bintang 3' : '3 Stars'}</option>
              <option value="2">{isId ? 'Bintang 2' : '2 Stars'}</option>
              <option value="1">{isId ? 'Bintang 1' : '1 Star'}</option>
            </select>
          </div>

          {/* Response Status */}
          <div className="relative lg:col-span-2">
            <label htmlFor="review-response-select" className="sr-only">
              {isId ? 'Filter status respons' : 'Filter response status'}
            </label>
            <MessageSquare
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
            />
            <select
              id="review-response-select"
              value={responseStatusFilter}
              onChange={(e) => onChangeResponseStatusFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
            >
              <option value="all">{isId ? 'Status: Semua' : 'Response: All'}</option>
              <option value="pending">{isId ? 'Belum Dibalas' : 'Pending Reply'}</option>
              <option value="awaiting_response">{isId ? 'Menunggu Respons' : 'Awaiting Response'}</option>
              <option value="draft">{isId ? 'Draft Respons' : 'Draft Reply'}</option>
              <option value="replied">{isId ? 'Sudah Dibalas' : 'Replied'}</option>
              <option value="resolved">{isId ? 'Ditandai Selesai' : 'Resolved'}</option>
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-1 lg:justify-end">
            <button
              type="button"
              onClick={() => setShowMoreFilters((prev) => !prev)}
              aria-expanded={isMoreOpen}
              title={isId ? 'Filter lanjutan (Sentimen, Kanal, Urutan)' : 'More filters'}
              className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] lg:flex-none ${
                isMoreOpen
                  ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                  : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="lg:sr-only">{isId ? 'Lainnya' : 'More'}</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                aria-label={copy.resetFilter}
                title={copy.resetFilter}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Progressive Secondary Filters: Sentiment, Channel & Sort */}
        {isMoreOpen && (
          <div className="anim-pop-in grid grid-cols-1 gap-2.5 border-t border-[var(--app-divider)] pt-3 sm:grid-cols-3">
            <div className="relative">
              <label htmlFor="review-sentiment-select" className="sr-only">
                {isId ? 'Filter sentimen' : 'Filter sentiment'}
              </label>
              <Filter
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
              />
              <select
                id="review-sentiment-select"
                value={sentimentFilter}
                onChange={(e) => onChangeSentimentFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none"
              >
                <option value="all">{isId ? 'Sentimen: Semua' : 'Sentiment: All'}</option>
                <option value="positive">{isId ? 'Positif' : 'Positive'}</option>
                <option value="neutral">{isId ? 'Netral' : 'Neutral'}</option>
                <option value="negative">{isId ? 'Negatif' : 'Negative'}</option>
                <option value="unanalyzed">{isId ? 'Belum Dianalisis' : 'Unanalyzed'}</option>
              </select>
            </div>

            <div className="relative">
              <label htmlFor="review-channel-select" className="sr-only">
                {isId ? 'Filter kanal platform' : 'Filter channel'}
              </label>
              <Radio
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
              />
              <select
                id="review-channel-select"
                value={channelFilter}
                onChange={(e) => onChangeChannelFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none"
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

            <div className="relative">
              <label htmlFor="review-sort-select" className="sr-only">
                {isId ? 'Urutkan ulasan' : 'Sort reviews'}
              </label>
              <ArrowUpDown
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-muted)]"
              />
              <select
                id="review-sort-select"
                value={sortBy}
                onChange={(e) => onChangeSortBy(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] pl-9 pr-7 text-xs font-semibold text-[var(--app-text-primary)] transition-colors focus:border-[var(--app-primary-accent)] focus:outline-none"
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
        )}

        {/* Custom Date Range (WIB) */}
        {period === 'custom' && (
          <div className="flex flex-col gap-3 border-t border-[var(--app-divider)] pt-3 sm:flex-row sm:items-end">
            <div className="flex-1 sm:max-w-[200px]">
              <label
                htmlFor="review-custom-start"
                className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Tanggal Mulai (WIB)' : 'Start Date (WIB)'}
              </label>
              <input
                id="review-custom-start"
                type="date"
                value={customStartDate}
                onChange={(e) => onChangeCustomStartDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>
            <div className="flex-1 sm:max-w-[200px]">
              <label
                htmlFor="review-custom-end"
                className="mb-1 block text-[11px] font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Tanggal Selesai (WIB)' : 'End Date (WIB)'}
              </label>
              <input
                id="review-custom-end"
                type="date"
                value={customEndDate}
                onChange={(e) => onChangeCustomEndDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
