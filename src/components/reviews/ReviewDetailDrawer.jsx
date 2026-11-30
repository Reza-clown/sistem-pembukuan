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
        className="anim-backdrop-in fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-[var(--app-card-bg)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-divider)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-primary-accent)]">
              ID #{review.id} • {review.externalReviewId || '-'}
            </p>
            <h2
              id="review-drawer-title"
              className="mt-0.5 text-lg font-extrabold text-[var(--app-text-primary)]"
            >
              {isId ? 'Detail Ulasan Pelanggan' : 'Customer Review Detail'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup detail ulasan' : 'Close review detail'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Spam Warning Banner */}
          {review.validationStatus === 'flagged_spam' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-xs text-[var(--app-danger-text)]">
              <p className="font-semibold">
                {isId
                  ? 'Ulasan ini ditandai indikasi spam dan dikecualikan dari KPI Terverifikasi.'
                  : 'Flagged as suspected spam and excluded from Verified KPI metrics.'}
              </p>
              {canUpdate && (
                <button
                  type="button"
                  onClick={() => onVerifySpam(review.id)}
                  className="rounded-lg bg-[var(--app-danger-solid)] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[var(--app-danger-solid-hover)]"
                >
                  {isId ? 'Tandai Valid' : 'Mark Valid'}
                </button>
              )}
            </div>
          )}

          {/* A. Informasi Pengulas */}
          <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'A. Informasi Pengulas' : 'A. Reviewer Information'}
            </h3>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[11px] text-[var(--app-text-muted)]">
                  {isId ? 'Nama Pengulas' : 'Reviewer'}
                </dt>
                <dd className="mt-0.5 font-bold text-[var(--app-text-primary)]">
                  {review.reviewerName}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--app-text-muted)]">
                  {isId ? 'Platform & Tipe' : 'Platform & Segment'}
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-1.5">
                  <PlatformChip platformId={review.platform} />
                  {review.reviewerType && (
                    <span className="rounded-md border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--app-text-secondary)]">
                      {review.reviewerType}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--app-text-muted)]">
                  {isId ? 'Outlet Gerai' : 'Outlet'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-secondary)]">
                  {outletName}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--app-text-muted)]">
                  {isId ? 'Waktu Ulasan' : 'Review Timestamp'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text-secondary)] tabular-nums">
                  {formatWibDateTime(review.sourceCreatedAt || review.createdAt, lang)}
                </dd>
              </div>
            </dl>
          </section>

          {/* B. Informasi Review */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-text-muted)]">
                {isId ? 'B. Isi Ulasan Lengkap' : 'B. Full Review Content'}
              </h3>
              <RatingStars rating={review.rating} size="md" />
            </div>

            <blockquote className="mt-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-sm leading-relaxed text-[var(--app-text-primary)]">
              &ldquo;{review.reviewText}&rdquo;
            </blockquote>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--app-text-secondary)]">
              <span>
                <strong className="text-[var(--app-text-primary)]">
                  {isId ? 'Menu / Produk:' : 'Menu / Product:'}
                </strong>{' '}
                {review.productName || '-'}
              </span>
              {review.receiptNumber && (
                <span className="rounded-md bg-[var(--app-surface-secondary)] px-2 py-0.5 font-semibold text-[var(--app-text-secondary)] tabular-nums">
                  Nota #{review.receiptNumber}
                </span>
              )}
              {review.originalScale && review.originalScale !== 5 && (
                <span className="text-[11px] text-[var(--app-text-muted)]">
                  ({isId ? 'Skala asli:' : 'Source scale:'} {review.originalRating}/{review.originalScale})
                </span>
              )}
            </div>
          </section>

          {/* C. Sentiment Analysis */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-text-muted)]">
                {isId ? 'C. Analisis Sentimen & Topik' : 'C. Sentiment & Topic Analysis'}
              </h3>
              <div className="flex items-center gap-2">
                <SentimentBadge sentiment={review.sentiment} lang={lang} showSource />
                {canUpdate && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleRunSentiment}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-2.5 py-1 text-[11px] font-bold text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)] disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-[var(--app-primary-accent)]" aria-hidden="true" />
                    )}
                    <span>{isId ? 'Analisis Ulang' : 'Re-analyze'}</span>
                  </button>
                )}
              </div>
            </div>

            {review.sentiment?.label === 'unanalyzed' ? (
              <p className="mt-3 text-xs text-[var(--app-text-muted)]">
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
                          ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                          : asp.polarity === 'neutral'
                            ? 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]'
                            : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
                      }`}
                    >
                      {isId ? asp.labelId : asp.labelEn}
                    </span>
                  ))}
                </div>

                {review.sentiment?.keywords?.length > 0 && (
                  <p className="text-[11px] text-[var(--app-text-secondary)]">
                    <span className="font-bold">
                      {isId ? 'Kata Kunci:' : 'Keywords:'}
                    </span>{' '}
                    {review.sentiment.keywords.join(', ')}
                  </p>
                )}

                {review.sentiment?.recommendationId && (
                  <p className="rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-[11px] text-[var(--app-warning-text)]">
                    <span className="font-bold">
                      {isId ? 'Rekomendasi Operasional:' : 'Recommendation:'}
                    </span>{' '}
                    {isId
                      ? review.sentiment.recommendationId
                      : review.sentiment.recommendationEn}
                  </p>
                )}

                <p className="text-[11px] text-[var(--app-text-muted)]">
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
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-text-muted)]">
                {isId ? 'D. Informasi Respons Gerai' : 'D. Response Information'}
              </h3>
              <ResponseStatusBadge status={review.response?.status} lang={lang} />
            </div>

            {review.response?.content ? (
              <div className="mt-3 space-y-2 text-xs">
                <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-[var(--app-text-primary)]">
                  {review.response.content}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--app-text-muted)]">
                  <span>
                    {isId ? 'Oleh:' : 'By:'} {review.response.respondedBy || '-'} •{' '}
                    {formatWibDateTime(review.response.respondedAt, lang)}
                  </span>
                  <span className="font-semibold text-[var(--app-text-secondary)]">
                    {syncStatusLabel}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-[var(--app-text-muted)]">
                {isId
                  ? 'Belum ada draft atau balasan tersimpan untuk ulasan ini.'
                  : 'No draft or reply recorded for this review yet.'}
              </p>
            )}
          </section>

          {/* E. Related Transaction */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-text-muted)]">
                {isId ? 'E. Transaksi Terkait' : 'E. Related Transaction'}
              </h3>
              {canUpdate && (
                <button
                  type="button"
                  onClick={toggleLinkPicker}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--app-primary-accent)] hover:underline"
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
              <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-primary-accent)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-extrabold text-[var(--app-text-primary)]">
                      {relatedTransaction.invoiceNumber ||
                        relatedTransaction.transactionCode ||
                        relatedTransaction.receiptNumber ||
                        relatedTransaction.id}
                    </p>
                    <p className="mt-0.5 truncate text-[var(--app-text-secondary)]">
                      {relatedTransaction.description}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)] tabular-nums">
                      {formatWibDateTime(relatedTransaction.transactionDate, lang)} •{' '}
                      {relatedTransaction.status}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {formatRupiah(relatedTransaction.amount, true)}
                </span>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-[var(--app-text-muted)]">
                {isId
                  ? 'Ulasan ini belum terhubung ke transaksi kasir POS tertentu.'
                  : 'This review is not yet linked to a specific POS transaction.'}
              </p>
            )}

            {showLinkPicker && (
              <form onSubmit={handleSaveLink} className="mt-3 space-y-2.5 border-t border-[var(--app-divider)] pt-3">
                <label
                  htmlFor="link-trx-select"
                  className="block text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isId ? 'Pilih Transaksi Pemasukan Gerai:' : 'Select Outlet Sales Transaction:'}
                </label>
                <select
                  id="link-trx-select"
                  value={selectedTrxId}
                  onChange={(e) => setSelectedTrxId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
                >
                  <option value="">
                    {isId ? '-- Lepaskan Tautan Transaksi --' : '-- Unlink Transaction --'}
                  </option>
                  {incomeTransactions.map((trx) => {
                    const trxCode =
                      trx.invoiceNumber ||
                      trx.transactionCode ||
                      trx.receiptNumber ||
                      trx.id;
                    return (
                      <option key={trx.id} value={trx.id}>
                        {trxCode} - {trx.description} ({formatRupiah(trx.amount, true)})
                      </option>
                    );
                  })}
                </select>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLinkPicker(false)}
                    className="min-h-[36px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 text-xs font-semibold text-[var(--app-text-secondary)]"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="min-h-[36px] rounded-xl bg-[var(--app-primary)] px-3.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
                  >
                    {isId ? 'Simpan Tautan' : 'Save Link'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Linked Complaint & Audit Trail */}
          <section className="rounded-2xl border border-[var(--app-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-text-muted)]">
                {isId ? 'Komplain & Jejak Audit' : 'Complaint & Audit Trail'}
              </h3>
              <button
                type="button"
                onClick={() => onOpenComplaintModal(review, linkedComplaint)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--app-primary-accent)] hover:underline"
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
                    className="flex items-start justify-between gap-2 text-[11px] text-[var(--app-text-secondary)]"
                  >
                    <div className="flex items-start gap-2">
                      <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" aria-hidden="true" />
                      <span>
                        <strong className="text-[var(--app-text-primary)]">
                          {entry.actor}:
                        </strong>{' '}
                        {isId ? entry.noteId : entry.noteEn}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10px] text-[var(--app-text-muted)] tabular-nums">
                      {formatWibDateTime(entry.at, lang)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[var(--app-text-muted)]">
                {isId ? 'Belum ada riwayat perubahan tambahan.' : 'No additional audit logs yet.'}
              </p>
            )}
          </section>
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--app-divider)] px-5 py-4 sm:px-6">
          {canUpdate && (
            <>
              <button
                type="button"
                onClick={toggleLinkPicker}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Hubungkan Transaksi' : 'Link Transaction'}</span>
              </button>

              <button
                type="button"
                onClick={() => onMarkResolved(review)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-success-text)] hover:opacity-90"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Tandai Selesai' : 'Mark Resolved'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenReply(review)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Balas Ulasan' : 'Reply'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]"
          >
            {isId ? 'Tutup' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
