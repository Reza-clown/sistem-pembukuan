import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Eye,
  Flag,
  Link2,
  MessageSquare,
  MessageSquarePlus,
  MoreVertical,
  Plus,
  RotateCcw,
  SearchX,
  ShieldAlert,
} from 'lucide-react';
import { formatWibDate, formatWibTime } from '../../utils/dateFormatter';
import { deriveReviewerInitials } from '../../utils/sentimentFormatter';
import { useHorizontalScroll } from '../../utils/useHorizontalScroll';
import ReviewPagination from './ReviewPagination';
import {
  PlatformChip,
  RatingStars,
  ResponseStatusBadge,
  SentimentBadge,
} from './SentimentBadge';

const AVATAR_TONES = [
  'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-200',
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-200',
  'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-200',
  'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-200',
  'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-200',
  'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
];

function getAvatarToneClass(reviewId) {
  const sum = String(reviewId || '')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

function ReviewActionMenu({
  menuState,
  onClose,
  onViewDetail,
  onOpenReply,
  onMarkResolved,
  onOpenLinkTransaction,
  onOpenComplaintForReview,
  onFlagInspection,
  onToggleArchive,
  canUpdate,
  canArchive,
  lang,
}) {
  const isId = lang === 'ID';
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleOutside = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target) &&
        !event.target.closest('[data-review-action-trigger="true"]')
      ) {
        onClose();
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    const handleScrollOrResize = () => onClose();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [menuState, onClose]);

  if (!menuState) return null;

  const { review, top, right } = menuState;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={isId ? `Aksi ulasan ${review.id}` : `Actions for ${review.id}`}
      style={{
        position: 'fixed',
        top: `${top}px`,
        right: `${right}px`,
      }}
      className="z-50 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#182032]"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onViewDetail(review);
        }}
        className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Eye className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span>{isId ? 'Lihat Detail' : 'View Detail'}</span>
      </button>

      {canUpdate && (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onOpenReply(review);
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <MessageSquarePlus className="h-4 w-4 text-[#C24615] dark:text-orange-400" aria-hidden="true" />
            <span>{isId ? 'Balas Ulasan' : 'Reply to Review'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onMarkResolved(review);
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{isId ? 'Tandai Selesai' : 'Mark Resolved'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onOpenLinkTransaction(review);
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Link2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>{isId ? 'Hubungkan ke Transaksi' : 'Link to Transaction'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onOpenComplaintForReview(review);
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>{isId ? 'Kelola Komplain' : 'Manage Complaint'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onFlagInspection(review);
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Flag className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              {review.flaggedForInspection
                ? isId
                  ? 'Hapus Tanda Pemeriksaan'
                  : 'Clear Inspection Flag'
                : isId
                  ? 'Tandai untuk Pemeriksaan'
                  : 'Flag for Inspection'}
            </span>
          </button>
        </>
      )}

      {canArchive && (
        <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onToggleArchive(review);
            }}
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            <span>
              {review.isArchived
                ? isId
                  ? 'Pulihkan dari Arsip'
                  : 'Restore from Archive'
                : isId
                  ? 'Arsipkan'
                  : 'Archive'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function ReviewTable({
  rows,
  allReviewsCount,
  totalEntries,
  page,
  pageSize,
  totalPages,
  onChangePage,
  onChangePageSize,
  integrationStats,
  onViewDetail,
  onOpenReply,
  onMarkResolved,
  onOpenLinkTransaction,
  onOpenComplaintForReview,
  onFlagInspection,
  onToggleArchive,
  onClearFilters,
  onOpenAddIntegration,
  canUpdate,
  canArchive,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [menuState, setMenuState] = useState(null);
  const {
    scrollRef,
    scrollState,
    isDragging,
    containerHandlers,
  } = useHorizontalScroll(`${rows.length}-${lang}`);

  const fmtNum = (n) =>
    new Intl.NumberFormat(isId ? 'id-ID' : 'en-US').format(Number(n) || 0);

  const handleToggleMenu = (review, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) => {
      if (prev && prev.review.id === review.id) return null;
      const estimatedHeight = 295;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight - 16 &&
        rect.top > estimatedHeight;
      return {
        review,
        top: openUpward ? Math.max(12, rect.top - estimatedHeight) : rect.bottom + 4,
        right: Math.max(12, window.innerWidth - rect.right),
      };
    });
  };

  const isDemoIngest = integrationStats?.isDemoMode !== false;

  return (
    <section
      aria-labelledby="review-table-heading"
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-colors dark:border-slate-800 dark:bg-[#151B28]"
    >
      {/* Card Header */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#C24615] dark:bg-orange-950/60 dark:text-orange-300"
          >
            <MessageSquare className="h-4 w-4" />
          </div>
          <h2
            id="review-table-heading"
            className="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-white"
          >
            {copy.tableTitle}
          </h2>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {fmtNum(totalEntries)} {copy.totalDataSuffix}
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
            isDemoIngest
              ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              isDemoIngest ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
          />
          <span>
            {isDemoIngest
              ? isId
                ? 'Webhook Ingest: Simulasi Integrasi'
                : 'Webhook Ingest: Simulated'
              : isId
                ? 'Webhook Ingest: Terhubung'
                : 'Webhook Ingest: Connected'}
          </span>
        </div>
      </div>

      {/* Empty States */}
      {allReviewsCount === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#C24615] dark:bg-orange-950/50 dark:text-orange-300">
            <MessageSquare className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId ? 'Belum Ada Ulasan' : 'No Reviews Yet'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Ulasan pelanggan dari berbagai kanal akan muncul di sini setelah integrasi atau impor data dilakukan.'
              : 'Customer reviews from your connected channels will appear here once an integration or CSV import is added.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddIntegration}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#D9531E]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? 'Tambahkan Integrasi' : 'Add Integration'}</span>
          </button>
        </div>
      ) : totalEntries === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isId
              ? 'Tidak ditemukan ulasan sesuai pencarian.'
              : 'No reviews matched your search or filters.'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {isId
              ? 'Ubah kata kunci pencarian, kanal platform, rating, sentimen, atau status respons.'
              : 'Adjust your search keywords, channel, rating, sentiment, or response status filter.'}
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetFilter}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="relative hidden md:block">
            {scrollState.canScrollLeft && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 top-0 z-10 w-6 bg-gradient-to-r from-white/95 to-transparent dark:from-[#151B28]/95"
              />
            )}
            {scrollState.canScrollRight && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-0 top-0 z-10 w-6 bg-gradient-to-l from-white/95 to-transparent dark:from-[#151B28]/95"
              />
            )}

            <div
              ref={scrollRef}
              tabIndex={scrollState.hasOverflow ? 0 : undefined}
              role={scrollState.hasOverflow ? 'region' : undefined}
              aria-label={
                scrollState.hasOverflow
                  ? isId
                    ? 'Tabel daftar ulasan, gunakan panah kiri atau kanan untuk menggeser kolom'
                    : 'Customer review table, use left or right arrow keys to pan columns'
                  : undefined
              }
              {...containerHandlers}
              className={`overflow-x-auto focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C24615] ${
                scrollState.hasOverflow
                  ? isDragging
                    ? 'cursor-grabbing select-none'
                    : 'cursor-grab'
                  : ''
              }`}
            >
              <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-5 pr-3">
                    {isId ? 'PENGULAS & ID' : 'REVIEWER & ID'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'SALURAN & MENU' : 'CHANNEL & MENU'}
                  </th>
                  <th scope="col" className="min-w-[200px] px-3 py-3.5">
                    {isId ? 'ISI ULASAN PELANGGAN' : 'CUSTOMER REVIEW'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'WAKTU & NOTA' : 'TIME & RECEIPT'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'RATING' : 'RATING'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'SENTIMEN' : 'SENTIMENT'}
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3.5">
                    {isId ? 'STATUS RESPONS' : 'RESPONSE'}
                  </th>
                  <th scope="col" className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right">
                    {isId ? 'AKSI' : 'ACTION'}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {rows.map((rev) => {
                  const initials = rev.reviewerInitials || deriveReviewerInitials(rev.reviewerName);
                  const avatarCls = getAvatarToneClass(rev.id);
                  const isSpam = rev.validationStatus === 'flagged_spam';

                  return (
                    <tr
                      key={rev.id}
                      className={`group transition-colors ${
                        isSpam
                          ? 'bg-rose-50/35 dark:bg-rose-950/15'
                          : 'hover:bg-orange-50/35 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* 1. Pengulas & ID */}
                      <td className="py-3.5 pl-5 pr-3 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(rev)}
                          className="flex items-center gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                        >
                          <div
                            aria-hidden="true"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-extrabold text-slate-900 transition-colors group-hover:text-[#C24615] dark:text-white dark:group-hover:text-orange-300">
                                {rev.reviewerName}
                              </span>
                              {rev.reviewerType && (
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                                    isSpam || rev.reviewerType === 'Perlu Respons'
                                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300'
                                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  {rev.reviewerType}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                              ID #{rev.id}
                            </p>
                          </div>
                        </button>
                      </td>

                      {/* 2. Saluran & Menu */}
                      <td className="px-3 py-3.5 align-middle">
                        <PlatformChip platformId={rev.platform} />
                        <p className="mt-1 max-w-[165px] truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          {rev.productName || '-'}
                        </p>
                      </td>

                      {/* 3. Isi Ulasan */}
                      <td className="px-3 py-3.5 align-middle">
                        <button
                          type="button"
                          onClick={() => onViewDetail(rev)}
                          className="block max-w-[240px] rounded-lg text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                        >
                          <p className="line-clamp-2 text-xs leading-relaxed text-slate-700 transition-colors group-hover:text-slate-900 dark:text-slate-200 dark:group-hover:text-white">
                            &ldquo;{rev.reviewText}&rdquo;
                          </p>
                          {rev.sentiment?.keywords?.length > 0 && (
                            <p className="mt-1 truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              {rev.sentiment.keywords.slice(0, 2).join(' • ')}
                            </p>
                          )}
                        </button>
                      </td>

                      {/* 4. Waktu & Nota */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <p className="text-xs font-bold text-slate-800 tabular-nums dark:text-slate-100">
                          {formatWibDate(rev.sourceCreatedAt || rev.createdAt, lang)}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          {rev.receiptNumber
                            ? `#${rev.receiptNumber}`
                            : rev.transactionId
                              ? `#${rev.transactionId}`
                              : formatWibTime(rev.sourceCreatedAt || rev.createdAt)}
                        </p>
                      </td>

                      {/* 5. Rating */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <RatingStars rating={rev.rating} />
                      </td>

                      {/* 6. Sentimen */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <SentimentBadge sentiment={rev.sentiment} lang={lang} />
                      </td>

                      {/* 7. Status Respons */}
                      <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                        <ResponseStatusBadge
                          status={rev.response?.status}
                          lang={lang}
                        />
                      </td>

                      {/* 8. Aksi */}
                      <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right align-middle">
                        <button
                          type="button"
                          data-review-action-trigger="true"
                          onClick={(e) => handleToggleMenu(rev, e)}
                          aria-expanded={menuState?.review.id === rev.id}
                          aria-haspopup="menu"
                          aria-label={`${isId ? 'Menu aksi ulasan' : 'Review actions'}: ${rev.reviewerName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <MoreVertical className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
            {rows.map((rev) => {
              const initials = rev.reviewerInitials || deriveReviewerInitials(rev.reviewerName);
              const avatarCls = getAvatarToneClass(rev.id);

              return (
                <li key={rev.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onViewDetail(rev)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#C24615]"
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${avatarCls}`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {rev.reviewerName}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          ID #{rev.id} • {formatWibDate(rev.sourceCreatedAt || rev.createdAt, lang)}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-review-action-trigger="true"
                      onClick={(e) => handleToggleMenu(rev, e)}
                      aria-label={`${isId ? 'Menu aksi ulasan' : 'Review actions'}: ${rev.reviewerName}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <MoreVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <PlatformChip platformId={rev.platform} />
                    <RatingStars rating={rev.rating} />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {rev.productName}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewDetail(rev)}
                    className="mt-2 block w-full text-left text-xs leading-relaxed text-slate-700 dark:text-slate-200"
                  >
                    &ldquo;{rev.reviewText}&rdquo;
                  </button>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SentimentBadge sentiment={rev.sentiment} lang={lang} />
                      <ResponseStatusBadge status={rev.response?.status} lang={lang} />
                    </div>
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={() => onOpenReply(rev)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#C24615] hover:bg-orange-50 dark:border-slate-700 dark:bg-slate-800 dark:text-orange-300"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Balas' : 'Reply'}</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Floating Row Action Menu */}
          <ReviewActionMenu
            menuState={menuState}
            onClose={() => setMenuState(null)}
            onViewDetail={onViewDetail}
            onOpenReply={onOpenReply}
            onMarkResolved={onMarkResolved}
            onOpenLinkTransaction={onOpenLinkTransaction}
            onOpenComplaintForReview={onOpenComplaintForReview}
            onFlagInspection={onFlagInspection}
            onToggleArchive={onToggleArchive}
            canUpdate={canUpdate}
            canArchive={canArchive}
            lang={lang}
          />

          {/* Pagination */}
          <ReviewPagination
            page={page}
            pageSize={pageSize}
            totalEntries={totalEntries}
            totalPages={totalPages}
            onChangePage={onChangePage}
            onChangePageSize={onChangePageSize}
            lang={lang}
          />
        </>
      )}
    </section>
  );
}
