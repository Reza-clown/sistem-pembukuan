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
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                {review.reviewerName}
              </span>
              <PlatformChip platformId={review.platform} />
            </div>
            <RatingStars rating={review.rating} />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            &ldquo;{review.reviewText}&rdquo;
          </p>
        </div>

        {/* Honest Official API Capability Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C24615] dark:text-orange-300" aria-hidden="true" />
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
          <p className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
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
                    ? 'border-[#C24615] bg-[#FFF8F2] text-[#C24615] dark:border-orange-500/50 dark:bg-orange-950/50 dark:text-orange-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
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
            className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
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
            className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#C24615] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C24615]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {/* Live Preview */}
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-900/30">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isId ? 'Pratinjau Respons Pelanggan' : 'Customer Reply Preview'}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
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
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('draft')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F3C5A8] bg-[#FFF8F2] px-4 text-xs font-bold text-[#C24615] hover:bg-[#FFEFE5] disabled:opacity-50 dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-300"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{isId ? 'Simpan Draft' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('manual_posted')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C24615] px-4 text-xs font-bold text-white hover:bg-[#D9531E] disabled:opacity-50"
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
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
