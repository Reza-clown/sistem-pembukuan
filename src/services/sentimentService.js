import { REVIEW_API_ENDPOINTS } from '../constants/reviewData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { classifyDemoHeuristicSentiment } from '../utils/sentimentFormatter';
import { getReviews, saveReviewsList } from './reviewService';

// Demo heuristic fallback until backend connects to the Gen AI inference endpoint.
export async function analyzeReviewById(
  reviewId,
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 200));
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

  const updated = {
    ...target,
    sentiment: nextSentiment,
    auditLog: [
      {
        id: `AUD-SENT-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        noteId: `Analisis Demo (Heuristik) dijalankan: ${nextSentiment.label}.`,
        noteEn: `Demo heuristic sentiment analysis completed: ${nextSentiment.label}.`,
      },
      ...(target.auditLog || []),
    ],
  };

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
  actorName = 'Arif Yuridul Firdaus',
) {
  await new Promise((resolve) => setTimeout(resolve, 260));
  const current = getReviews();
  const nowIso = getCurrentIsoNowWib();
  let updatedCount = 0;

  const nextList = current.map((rev) => {
    if (
      rev.validationStatus !== 'verified' ||
      rev.isArchived ||
      (rev.sentiment?.label && rev.sentiment.label !== 'unanalyzed')
    ) {
      return rev;
    }
    updatedCount += 1;
    const nextSentiment = classifyDemoHeuristicSentiment(rev.reviewText, rev.rating);
    return {
      ...rev,
      sentiment: nextSentiment,
      auditLog: [
        {
          id: `AUD-SENT-BATCH-${Date.now()}-${updatedCount}`,
          at: nowIso,
          actor: actorName,
          noteId: `Analisis Demo massal dijalankan: ${nextSentiment.label}.`,
          noteEn: `Batch demo heuristic sentiment completed: ${nextSentiment.label}.`,
        },
        ...(rev.auditLog || []),
      ],
    };
  });

  if (updatedCount > 0) {
    saveReviewsList(nextList);
  }

  return {
    updatedCount,
    reviews: nextList,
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
