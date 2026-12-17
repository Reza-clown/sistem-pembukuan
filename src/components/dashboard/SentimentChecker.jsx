import React, { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { getModelErrorMessage, isRetryableModelError } from '../../lib/tfModel';
import { preloadSentimentModel, predictSentiment } from '../../services/sentimentService';
import { MAX_REVIEW_CHARS } from '../../utils/sentiment';

const LABEL_UI = {
  positive: { ID: 'Positif', EN: 'Positive', color: 'var(--app-success-text)', bg: 'var(--app-success-bg)' },
  neutral: { ID: 'Netral', EN: 'Neutral', color: 'var(--app-text-secondary)', bg: 'var(--app-surface-secondary)' },
  negative: { ID: 'Negatif', EN: 'Negative', color: 'var(--app-danger-text)', bg: 'var(--app-danger-bg)' },
};
const UNSURE_UI = { ID: 'Ragu-ragu', EN: 'Unsure', color: 'var(--app-text-secondary)', bg: 'var(--app-surface-secondary)' };
// SmSA test set: below 65% confidence the model is right only 46% of the time (14% of reviews) vs 88% above.
const MIN_CONFIDENCE = 0.65;

export default function SentimentChecker({ lang }) {
  const isId = lang === 'ID';
  const langKey = isId ? 'ID' : 'EN';
  const [text, setText] = useState('');
  const [state, setState] = useState({ status: 'idle', result: null, error: null });

  const analyze = async (event) => {
    event.preventDefault();
    setState({ status: 'loading', result: null, error: null });
    try {
      const result = await predictSentiment(text);
      setState({ status: 'ready', result, error: null });
    } catch (err) {
      if (isRetryableModelError(err)) console.error('Sentiment prediction failed:', err);
      setState({ status: 'error', result: null, error: err });
    }
  };

  const { status, result, error } = state;
  const unsure = result && result.confidence < MIN_CONFIDENCE;
  const ui = result && (unsure ? UNSURE_UI : LABEL_UI[result.label]);

  return (
    <section aria-labelledby="sentiment-heading" className="space-y-3.5">
      <h2 id="sentiment-heading" className="text-base font-bold text-[var(--app-text-primary)] sm:text-lg">
        {isId ? 'Cek Sentimen Ulasan Pelanggan' : 'Customer Review Sentiment'}
      </h2>

      <form onSubmit={analyze} className="surface-card space-y-3 rounded-2xl p-4">
        <label htmlFor="review-text" className="text-xs font-semibold text-[var(--app-text-secondary)]">
          {isId
            ? 'Tempel ulasan pelanggan dari WhatsApp atau catatan toko'
            : 'Paste a customer review from WhatsApp or store notes'}
        </label>
        <textarea
          id="review-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={preloadSentimentModel}
          maxLength={MAX_REVIEW_CHARS}
          rows={3}
          placeholder={isId ? 'contoh: brownies nya enak banget, pasti pesan lagi' : 'e.g. brownies nya enak banget, pasti pesan lagi'}
          className="w-full resize-y rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-3 text-sm text-[var(--app-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          aria-describedby="review-feedback"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--app-text-muted)]">
            {text.length}/{MAX_REVIEW_CHARS}
          </span>
          <button
            type="submit"
            disabled={status === 'loading'}
            className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--app-primary-accent)] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            {status === 'loading' ? (isId ? 'Menganalisis…' : 'Analyzing…') : isId ? 'Analisis' : 'Analyze'}
          </button>
        </div>

        <div id="review-feedback" aria-live="polite" className="space-y-1.5">
          {status === 'error' && (
            <p className="text-sm text-[var(--app-danger-text)]">{getModelErrorMessage(error, langKey)}</p>
          )}
          {status === 'ready' && (
            <>
              <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--app-text-primary)]">
                <span
                  className="rounded-lg px-2.5 py-1 text-xs font-bold"
                  style={{ color: ui.color, background: ui.bg }}
                >
                  {ui[langKey]}
                </span>
                <span>
                  {isId ? 'keyakinan' : 'confidence'} {Math.round(result.confidence * 100)}%
                </span>
              </p>
              {unsure && (
                <p className="text-xs text-[var(--app-text-muted)]">
                  {isId
                    ? `Model condong ke ${LABEL_UI[result.label].ID.toLowerCase()}, tapi belum cukup yakin. Baca ulasannya langsung.`
                    : `The model leans ${LABEL_UI[result.label].EN.toLowerCase()}, but isn't confident enough. Read the review yourself.`}
                </p>
              )}
              {result.unknownRatio > 0.5 && (
                <p className="text-xs text-[var(--app-text-muted)]">
                  {isId
                    ? 'Banyak kata di ulasan ini belum dikenal model, jadi hasilnya kurang bisa dipercaya.'
                    : 'Many words in this review are unknown to the model, so treat the result with caution.'}
                </p>
              )}
              <p className="text-xs text-[var(--app-text-muted)]">
                {isId
                  ? `Model TensorFlow.js · macro F1 data uji ${result.testMacroF1}`
                  : `TensorFlow.js model · test macro F1 ${result.testMacroF1}`}
              </p>
            </>
          )}
        </div>
      </form>
    </section>
  );
}
