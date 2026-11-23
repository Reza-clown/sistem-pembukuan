import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Send,
} from 'lucide-react';
import InventoryModalShell from '../inventory/InventoryModalShell';
import { RESPONSE_TEMPLATES } from '../../constants/reviewData';
import { getPlatformMeta } from '../../utils/sentimentFormatter';
import { PlatformChip, RatingStars } from './SentimentBadge';

export default function ReviewResponseModal({
  review,
  integrations = [],
  onSaveResponse,
  onClose,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [content, setContent] = useState(
    () => review?.response?.content || '',
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  if (!review) return null;

  const platformMeta = getPlatformMeta(review.platform);
  const integration = integrations.find((i) => i.platform === review.platform);
  const canSendViaOfficialApi =
    Boolean(platformMeta.supportsOfficialReplyApi) &&
    integration?.status === 'connected';

  const handleApplyTemplate = (tpl) => {
    setSelectedTemplateId(tpl.id);
    setContent(isId ? tpl.textId : tpl.textEn);
    setError('');
  };

  const handleSubmit = async (mode) => {
    if (isSaving) return;
    setError('');
    setIsSaving(true);
    try {
      await onSaveResponse(review.id, { content, mode });
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          (isId ? 'Gagal menyimpan respons ulasan.' : 'Failed to save review reply.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <InventoryModalShell
      titleId="review-response-modal-title"
      title={isId ? 'Kelola Respons Ulasan Pelanggan' : 'Customer Review Response'}
      subtitle={
        isId
          ? 'Susun balasan yang sopan, simpan sebagai draft, atau tandai setelah diposting ke portal mitra.'
          : 'Draft a polite reply, save locally, or mark once posted to the merchant portal.'
      }
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Target Review Context */}
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-[var(--app-text-primary)]">
                {review.reviewerName}
              </span>
              <PlatformChip platformId={review.platform} />
            </div>
            <RatingStars rating={review.rating} />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--app-text-secondary)]">
            &ldquo;{review.reviewText}&rdquo;
          </p>
        </div>

        {/* Honest Official API Capability Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3.5 py-2.5 text-[11px] text-[var(--app-warning-text)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--app-primary-accent)]" aria-hidden="true" />
          <p>
            {canSendViaOfficialApi
              ? isId
                ? `Koneksi API resmi ${platformMeta.label} aktif. Anda dapat mengirim balasan setelah meninjau pratinjau.`
                : `${platformMeta.label} official reply API is active. Review your preview before sending.`
              : isId
                ? `API balas otomatis resmi ${platformMeta.label} belum terhubung. Anda dapat menyimpan Draft Respons atau menandai "Tandai Diposting Manual" setelah membalas di aplikasi merchant resmi.`
                : `Official ${platformMeta.label} reply API is not connected. Save a Draft Reply or mark "Posted Manually" after replying on the merchant portal.`}
          </p>
        </div>

        {/* Response Templates */}
        <div>
          <p className="mb-2 text-xs font-bold text-[var(--app-text-secondary)]">
            {isId ? 'Pilihan Template Respons (Dapat Diedit):' : 'Response Templates (Editable):'}
          </p>
          <div className="flex flex-wrap gap-2">
            {RESPONSE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectedTemplateId === tpl.id
                    ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {isId ? tpl.labelId : tpl.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Editable Response Textarea */}
        <div>
          <label
            htmlFor="review-response-textarea"
            className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
          >
            {isId ? 'Teks Balasan Gerai' : 'Outlet Reply Message'}
          </label>
          <textarea
            id="review-response-textarea"
            rows={4}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setError('');
            }}
            placeholder={
              isId
                ? 'Tulis balasan yang ramah dan sesuai SOP gerai...'
                : 'Write a polite response aligned with outlet SOP...'
            }
            className="w-full rounded-2xl border border-[var(--app-border)] bg-[var(--app-input-bg)] p-3.5 text-xs leading-relaxed text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary-accent)]/15"
          />
        </div>

        {/* Live Preview */}
        <div className="rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
            {isId ? 'Pratinjau Respons Pelanggan' : 'Customer Reply Preview'}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-text-secondary)]">
            {content.trim()
              ? content.trim()
              : isId
                ? 'Teks pratinjau akan muncul di sini saat Anda mengetik atau memilih template.'
                : 'Preview text will appear here as you type or pick a template.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--app-divider)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 text-xs font-bold text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('draft')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] px-4 text-xs font-bold text-[var(--app-primary-accent)] hover:bg-[var(--app-primary-subtle)] disabled:opacity-50"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{isId ? 'Simpan Draft' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('manual_posted')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isId ? 'Tandai Diposting Manual' : 'Mark Posted Manually'}
            </span>
          </button>

          {canSendViaOfficialApi && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSubmit('send_api')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--app-success-solid)] px-4 text-xs font-bold text-white hover:bg-[var(--app-success-solid-hover)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Kirim via API Resmi' : 'Send via Official API'}</span>
            </button>
          )}
        </div>
      </div>
    </InventoryModalShell>
  );
}
