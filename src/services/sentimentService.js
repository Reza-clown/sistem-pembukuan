import { REVIEW_API_ENDPOINTS } from '../constants/reviewData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import { mapReviewFromDb } from '../lib/supabaseMappers';
import { dbState } from '../lib/workspaceSync';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { classifyDemoHeuristicSentiment } from '../utils/sentimentFormatter';
import { getReviews, saveReviewsList } from './reviewService';

export async function analyzeReviewById(
  reviewId,
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const current = getReviews();
  const target = current.find((r) => r.id === reviewId);
  if (!target) {
    throw new Error('Ulasan tidak ditemukan untuk dianalisis.');
  }

  const nextSentiment = classifyDemoHeuristicSentiment(
    target.reviewText,
    target.rating,
  );
  const nowIso = getCurrentIsoNowWib();
  const nextAudit = [
    {
      id: `AUD-SENT-${Date.now()}`,
      at: nowIso,
      actor: actorName,
      noteId: `Analisis sentimen dijalankan: ${nextSentiment.label}.`,
      noteEn: `Sentiment analysis completed: ${nextSentiment.label}.`,
    },
    ...(target.auditLog || []),
  ];

  const { data, error } = await client
    .from('reviews')
    .update({ sentiment: nextSentiment, audit_log: nextAudit })
    .eq('id', reviewId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan hasil analisis sentimen ke database.',
        'Failed to save sentiment analysis to database.',
      ),
    );
  }

  const updated = mapReviewFromDb(data);
  const nextList = current.map((r) => (r.id === reviewId ? updated : r));
  saveReviewsList(nextList);

  return {
    review: updated,
    reviews: nextList,
    sentiment: nextSentiment,
    endpoint: REVIEW_API_ENDPOINTS.ANALYZE_SENTIMENT,
  };
}

export async function analyzeAllUnanalyzedReviews(
  actorName = dbState.profile?.full_name || 'Arif Yuridul Firdaus',
) {
  const client = requireSupabaseClient();
  const current = getReviews();
  const nowIso = getCurrentIsoNowWib();
  const updates = [];

  for (const rev of current) {
    if (
      rev.validationStatus !== 'verified' ||
      rev.isArchived ||
      (rev.sentiment?.label && rev.sentiment.label !== 'unanalyzed')
    ) {
      continue;
    }
    const nextSentiment = classifyDemoHeuristicSentiment(rev.reviewText, rev.rating);
    const nextAudit = [
      {
        id: `AUD-SENT-BATCH-${Date.now()}-${updates.length + 1}`,
        at: nowIso,
        actor: actorName,
        noteId: `Analisis sentimen massal dijalankan: ${nextSentiment.label}.`,
        noteEn: `Batch sentiment analysis completed: ${nextSentiment.label}.`,
      },
      ...(rev.auditLog || []),
    ];
    updates.push({ id: rev.id, sentiment: nextSentiment, audit_log: nextAudit });
  }

  if (updates.length > 0) {
    const results = await Promise.all(
      updates.map((u) =>
        client
          .from('reviews')
          .update({ sentiment: u.sentiment, audit_log: u.audit_log })
          .eq('id', u.id)
          .select('*')
          .single(),
      ),
    );
    const err = results.find((r) => r.error)?.error;
    if (err) {
      throw new Error(
        formatSupabaseError(
          err,
          'Gagal memperbarui analisis sentimen massal di database.',
          'Failed to run batch sentiment update in database.',
        ),
      );
    }
    const updatedById = Object.fromEntries(
      results.map((r) => {
        const m = mapReviewFromDb(r.data);
        return [m.id, m];
      }),
    );
    const nextList = current.map((r) => updatedById[r.id] || r);
    saveReviewsList(nextList);
  }

  return {
    updatedCount: updates.length,
    reviews: getReviews(),
    endpoint: REVIEW_API_ENDPOINTS.SENTIMENT_ANALYTICS,
  };
}

export function getSentimentAnalytics(reviews = []) {
  const verified = reviews.filter(
    (r) => r.validationStatus === 'verified' && !r.isArchived,
  );
  const topicCounts = {};

  for (const rev of verified) {
    for (const asp of rev.sentiment?.aspects || []) {
      if (!topicCounts[asp.topicId]) {
        topicCounts[asp.topicId] = {
          topicId: asp.topicId,
          labelId: asp.labelId,
          labelEn: asp.labelEn,
          positive: 0,
          negative: 0,
          neutral: 0,
        };
      }
      if (asp.polarity === 'negative') {
        topicCounts[asp.topicId].negative += 1;
      } else if (asp.polarity === 'neutral') {
        topicCounts[asp.topicId].neutral += 1;
      } else {
        topicCounts[asp.topicId].positive += 1;
      }
    }
  }

  return {
    topics: Object.values(topicCounts).sort(
      (a, b) => b.positive + b.negative + b.neutral - (a.positive + a.negative + a.neutral),
    ),
    endpoint: REVIEW_API_ENDPOINTS.SENTIMENT_ANALYTICS,
  };
}
