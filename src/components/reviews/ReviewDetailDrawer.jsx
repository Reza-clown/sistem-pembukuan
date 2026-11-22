import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  History,
  Link2,
  Loader2,
  MessageSquarePlus,
  Receipt,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { formatRupiah } from '../../utils/currency';
import { formatWibDateTime } from '../../utils/dateFormatter';
import {
  PlatformChip,
  RatingStars,
  ResponseStatusBadge,
  SentimentBadge,
} from './SentimentBadge';

export default function ReviewDetailDrawer({
  review,
  outletName,
  transactions = [],
  complaints = [],
  onClose,
  onOpenReply,
  onMarkResolved,
  onLinkTransaction,
  onAnalyzeSentiment,
  onVerifySpam,
  onOpenComplaintModal,
  canUpdate,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [selectedTrxId, setSelectedTrxId] = useState(
    () => review?.transactionId || '',
  );
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const toggleLinkPicker = () => {
    setSelectedTrxId(review?.transactionId || '');
    setShowLinkPicker((p) => !p);
  };

  useEffect(() => {
    if (!review) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [review, onClose]);

  if (!review) return null;

  const relatedTransaction = review.transactionId
    ? transactions.find((t) => t.id === review.transactionId) || null
    : null;

  const linkedComplaint = complaints.find((c) => c.reviewId === review.id) || null;
  const incomeTransactions = transactions.filter((t) => t.type !== 'expense');

  const handleSaveLink = async (e) => {
    e.preventDefault();
    if (isBusy) return;
    setIsBusy(true);
    try {
      const targetTrx = incomeTransactions.find((t) => t.id === selectedTrxId) || null;
      await onLinkTransaction(review.id, {
        transactionId: targetTrx?.id || null,
        receiptNumber: targetTrx?.receiptNumber || null,
      });
      setShowLinkPicker(false);
    } finally {
      setIsBusy(false);
    }
  };

  const handleRunSentiment = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await onAnalyzeSentiment(review.id);
    } finally {
      setIsBusy(false);
    }
  };

  const syncStatusLabel =
    review.response?.platformSyncStatus === 'api_confirmed'
      ? isId
        ? 'Terkonfirmasi via API Resmi'
        : 'Confirmed via Official API'
      : review.response?.platformSyncStatus === 'manual_posted'
        ? isId
          ? 'Diposting Manual (Belum Sinkron Otomatis)'
          : 'Manually Posted (No Auto Sync)'
        : review.response?.status === 'draft'
          ? isId
            ? 'Draft Lokal (Belum Dikirim)'
            : 'Local Draft (Not Sent)'
          : isId
            ? 'Belum Dikirim'
            : 'Not Sent';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-drawer-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-[#151B28]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C24615] dark:text-orange-400">
              ID #{review.id} • {review.externalReviewId || '-'}
            </p>
            <h2
              id="review-drawer-title"
              className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white"
            >
              {isId ? 'Detail Ulasan Pelanggan' : 'Customer Review Detail'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup detail ulasan' : 'Close review detail'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Spam Warning Banner */}
          {review.validationStatus === 'flagged_spam' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
              <p className="font-semibold">
                {isId
                  ? 'Ulasan ini ditandai indikasi spam dan dikecualikan dari KPI Terverifikasi.'
                  : 'Flagged as suspected spam and excluded from Verified KPI metrics.'}
              </p>
              {canUpdate && (
                <button
                  type="button"
                  onClick={() => onVerifySpam(review.id)}
                  className="rounded-lg bg-rose-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-800"
                >
                  {isId ? 'Tandai Valid' : 'Mark Valid'}
                </button>
              )}
            </div>
          )}

          {/* A. Informasi Pengulas */}
          <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isId ? 'A. Informasi Pengulas' : 'A. Reviewer Information'}
            </h3>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Nama Pengulas' : 'Reviewer'}
                </dt>
                <dd className="mt-0.5 font-bold text-slate-900 dark:text-white">
                  {review.reviewerName}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Platform & Tipe' : 'Platform & Segment'}
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-1.5">
                  <PlatformChip platformId={review.platform} />
                  {review.reviewerType && (
                    <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {review.reviewerType}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Outlet Gerai' : 'Outlet'}
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                  {outletName}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isId ? 'Waktu Ulasan' : 'Review Timestamp'}
                </dt>
                <dd className="mt-0.5 font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                  {formatWibDateTime(review.sourceCreatedAt || review.createdAt, lang)}
                </dd>
              </div>
            </dl>
          </section>

          {/* B. Informasi Review */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isId ? 'B. Isi Ulasan Lengkap' : 'B. Full Review Content'}
              </h3>
              <RatingStars rating={review.rating} size="md" />
            </div>

            <blockquote className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-100">
              &ldquo;{review.reviewText}&rdquo;
            </blockquote>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <span>
                <strong className="text-slate-800 dark:text-white">
                  {isId ? 'Menu / Produk:' : 'Menu / Product:'}
                </strong>{' '}
                {review.productName || '-'}
              </span>
              {review.receiptNumber && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
                  Nota #{review.receiptNumber}
                </span>
              )}
              {review.originalScale && review.originalScale !== 5 && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ({isId ? 'Skala asli:' : 'Source scale:'} {review.originalRating}/{review.originalScale})
                </span>
              )}
            </div>
          </section>

          {/* C. Sentiment Analysis */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isId ? 'C. Analisis Sentimen & Topik' : 'C. Sentiment & Topic Analysis'}
              </h3>
              <div className="flex items-center gap-2">
                <SentimentBadge sentiment={review.sentiment} lang={lang} showSource />
                {canUpdate && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleRunSentiment}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-[#C24615]" aria-hidden="true" />
                    )}
                    <span>{isId ? 'Analisis Ulang' : 'Re-analyze'}</span>
                  </button>
                )}
              </div>
            </div>

            {review.sentiment?.label === 'unanalyzed' ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                {isId
                  ? 'Ulasan ini belum dianalisis dan belum dimasukkan ke penyebut metrik Sentimen Positif. Gunakan tombol Analisis Ulang untuk menjalankan Analisis Demo (heuristik) hingga layanan Gen AI backend tersedia.'
                  : 'Not yet analyzed and excluded from the Positive Sentiment denominator until analyzed.'}
              </p>
            ) : (
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex flex-wrap gap-2">
                  {(review.sentiment?.aspects || []).map((asp) => (
                    <span
                      key={asp.topicId}
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                        asp.polarity === 'negative'
                          ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300'
                          : asp.polarity === 'neutral'
                            ? 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {isId ? asp.labelId : asp.labelEn}
                    </span>
                  ))}
                </div>

                {review.sentiment?.keywords?.length > 0 && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-bold">
                      {isId ? 'Kata Kunci:' : 'Keywords:'}
                    </span>{' '}
                    {review.sentiment.keywords.join(', ')}
                  </p>
                )}

                {review.sentiment?.recommendationId && (
                  <p className="rounded-xl border border-amber-200/70 bg-amber-50/60 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                    <span className="font-bold">
                      {isId ? 'Rekomendasi Operasional:' : 'Recommendation:'}
                    </span>{' '}
                    {isId
                      ? review.sentiment.recommendationId
                      : review.sentiment.recommendationEn}
                  </p>
                )}

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {review.sentiment?.modelVersion
                    ? `Model ${review.sentiment.modelVersion} • Confidence ${review.sentiment.confidence}%`
                    : isId
                      ? 'Sumber: Analisis Demo (Heuristik) - Confidence score hanya ditampilkan bila model Gen AI backend terhubung.'
                      : 'Source: Demo Heuristic - Confidence score is shown only when backend Gen AI model is connected.'}
                </p>
              </div>
            )}
          </section>

          {/* D. Response Information */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isId ? 'D. Informasi Respons Gerai' : 'D. Response Information'}
              </h3>
              <ResponseStatusBadge status={review.response?.status} lang={lang} />
            </div>

            {review.response?.content ? (
              <div className="mt-3 space-y-2 text-xs">
                <p className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-slate-800 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-200">
                  {review.response.content}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>
                    {isId ? 'Oleh:' : 'By:'} {review.response.respondedBy || '-'} •{' '}
                    {formatWibDateTime(review.response.respondedAt, lang)}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {syncStatusLabel}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                {isId
                  ? 'Belum ada draft atau balasan tersimpan untuk ulasan ini.'
                  : 'No draft or reply recorded for this review yet.'}
              </p>
            )}
          </section>

          {/* E. Related Transaction */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isId ? 'E. Transaksi Terkait' : 'E. Related Transaction'}
              </h3>
              {canUpdate && (
                <button
                  type="button"
                  onClick={toggleLinkPicker}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C24615] hover:underline dark:text-orange-300"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {relatedTransaction
                      ? isId
                        ? 'Ubah Tautan'
                        : 'Change Link'
                      : isId
                        ? 'Hubungkan Transaksi'
                        : 'Link Transaction'}
                  </span>
                </button>
              )}
            </div>

            {relatedTransaction ? (
              <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-[#C24615]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 dark:text-white">
                      {relatedTransaction.id} • #{relatedTransaction.receiptNumber || '-'}
                    </p>
                    <p className="mt-0.5 truncate text-slate-600 dark:text-slate-300">
                      {relatedTransaction.description}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      {formatWibDateTime(relatedTransaction.transactionDate, lang)} •{' '}
                      {relatedTransaction.status}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRupiah(relatedTransaction.amount, true)}
                </span>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                {isId
                  ? 'Ulasan ini belum terhubung ke transaksi kasir POS tertentu.'
                  : 'This review is not yet linked to a specific POS transaction.'}
              </p>
            )}

            {showLinkPicker && (
              <form onSubmit={handleSaveLink} className="mt-3 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <label
                  htmlFor="link-trx-select"
                  className="block text-[11px] font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Pilih Transaksi Pemasukan Gerai:' : 'Select Outlet Sales Transaction:'}
                </label>
                <select
                  id="link-trx-select"
                  value={selectedTrxId}
                  onChange={(e) => setSelectedTrxId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">
                    {isId ? '-- Lepaskan Tautan Transaksi --' : '-- Unlink Transaction --'}
                  </option>
                  {incomeTransactions.map((trx) => (
                    <option key={trx.id} value={trx.id}>
                      {trx.id} ({trx.receiptNumber || 'No Nota'}) - {trx.description} ({formatRupiah(trx.amount, true)})
                    </option>
                  ))}
                </select>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLinkPicker(false)}
                    className="min-h-[36px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="min-h-[36px] rounded-xl bg-[#C24615] px-3.5 text-xs font-bold text-white hover:bg-[#D9531E]"
                  >
                    {isId ? 'Simpan Tautan' : 'Save Link'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Linked Complaint & Audit Trail */}
          <section className="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isId ? 'Komplain & Jejak Audit' : 'Complaint & Audit Trail'}
              </h3>
              <button
                type="button"
                onClick={() => onOpenComplaintModal(review, linkedComplaint)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#C24615] hover:underline dark:text-orange-300"
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {linkedComplaint
                    ? `${isId ? 'Lihat Tiket' : 'View Ticket'} ${linkedComplaint.id}`
                    : isId
                      ? '+ Buat Tiket Komplain'
                      : '+ Create Complaint Ticket'}
                </span>
              </button>
            </div>

            {review.auditLog?.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {review.auditLog.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <div className="flex items-start gap-2">
                      <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>
                        <strong className="text-slate-800 dark:text-slate-100">
                          {entry.actor}:
                        </strong>{' '}
                        {isId ? entry.noteId : entry.noteEn}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                      {formatWibDateTime(entry.at, lang)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {isId ? 'Belum ada riwayat perubahan tambahan.' : 'No additional audit logs yet.'}
              </p>
            )}
          </section>
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          {canUpdate && (
            <>
              <button
                type="button"
                onClick={toggleLinkPicker}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Hubungkan Transaksi' : 'Link Transaction'}</span>
              </button>

              <button
                type="button"
                onClick={() => onMarkResolved(review)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Tandai Selesai' : 'Mark Resolved'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenReply(review)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 py-2 text-xs font-bold text-white hover:bg-[#D9531E]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Balas Ulasan' : 'Reply'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {isId ? 'Tutup' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
