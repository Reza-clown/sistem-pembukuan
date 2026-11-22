import {
  INITIAL_WEBHOOK_LOGS,
  REVIEW_API_ENDPOINTS,
} from '../constants/reviewData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import {
  classifyDemoHeuristicSentiment,
  getPlatformMeta,
  normalizeRating,
  sanitizeReviewText,
} from '../utils/sentimentFormatter';
import {
  getReviews,
  isDuplicateExternalReview,
  saveReviewsList,
} from './reviewService';
import {
  getReviewIntegrations,
  saveReviewIntegrations,
} from './reviewIntegrationService';
import { addSharedNotification } from './transactionService';

const WEBHOOK_LOGS_STORAGE_KEY = 'pumpkinut_webhook_logs_v1';
const WEBHOOK_LOGS_SEED_KEY = 'pumpkinut_webhook_logs_seed_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
}

export function getWebhookLogs() {
  const stored = readJsonStorage(WEBHOOK_LOGS_STORAGE_KEY, null);
  let seedVer = null;
  try {
    seedVer = window.localStorage.getItem(WEBHOOK_LOGS_SEED_KEY);
  } catch {
    seedVer = null;
  }

  if (!Array.isArray(stored) || stored.length === 0 || seedVer !== 'v1') {
    writeJsonStorage(WEBHOOK_LOGS_STORAGE_KEY, INITIAL_WEBHOOK_LOGS);
    try {
      window.localStorage.setItem(WEBHOOK_LOGS_SEED_KEY, 'v1');
    } catch {
      // Ignore storage error.
    }
    return INITIAL_WEBHOOK_LOGS;
  }

  return stored;
}

function appendWebhookLog(entry) {
  const current = getWebhookLogs();
  const next = [entry, ...current].slice(0, 80);
  writeJsonStorage(WEBHOOK_LOGS_STORAGE_KEY, next);
  return next;
}

export async function runWebhookHealthCheck(targetIntegrationId = null) {
  await new Promise((resolve) => setTimeout(resolve, 260));
  const integrations = getReviewIntegrations();
  const nowIso = getCurrentIsoNowWib();

  const targets = targetIntegrationId
    ? integrations.filter((i) => i.id === targetIntegrationId)
    : integrations.filter((i) => i.isActive);

  let processedCount = 0;
  let failedCount = 0;

  const updatedIntegrations = integrations.map((item) => {
    const shouldCheck = targets.some((t) => t.id === item.id);
    if (!shouldCheck) return item;

    if (!item.isActive || item.status === 'disconnected') {
      return item;
    }

    const simulatedLatency = Math.floor(95 + Math.random() * 110);
    if (item.status === 'error') {
      failedCount += 1;
      return {
        ...item,
        lastLatencyMs: simulatedLatency,
        lastSyncedAt: nowIso,
      };
    }

    processedCount += 1;
    return {
      ...item,
      lastLatencyMs: simulatedLatency,
      lastSyncedAt: nowIso,
    };
  });

  saveReviewIntegrations(updatedIntegrations);

  const avgLatencyMs =
    targets.length > 0
      ? Math.round(
          updatedIntegrations
            .filter((i) => targets.some((t) => t.id === i.id) && i.lastLatencyMs)
            .reduce((sum, i) => sum + i.lastLatencyMs, 0) /
            Math.max(1, targets.filter((t) => t.isActive).length),
        )
      : 0;

  const logEntry = {
    id: `WHL-TEST-${Date.now()}`,
    integrationId: targetIntegrationId || 'ALL-ACTIVE',
    platform: targetIntegrationId
      ? targets[0]?.platform || 'custom_webhook'
      : 'custom_webhook',
    eventType: 'health_check.simulated',
    externalReviewId: '-',
    reviewId: null,
    status: failedCount > 0 ? 'validation_error' : 'processed',
    isSimulated: true,
    httpStatus: null,
    latencyMs: avgLatencyMs || 128,
    messageId: `Simulasi uji sinkronisasi lokal selesai: ${processedCount} kanal diuji, ${failedCount} gangguan.`,
    messageEn: `Local sync simulation completed: ${processedCount} channels tested, ${failedCount} errors.`,
    receivedAt: nowIso,
  };
  const nextLogs = appendWebhookLog(logEntry);

  return {
    isSimulated: true,
    testedCount: targets.length,
    processedCount,
    failedCount,
    avgLatencyMs: avgLatencyMs || 128,
    checkedAt: nowIso,
    integrations: updatedIntegrations,
    logs: nextLogs,
    endpoint: REVIEW_API_ENDPOINTS.WEBHOOK_STATUS,
  };
}

export async function ingestSimulatedWebhookEvent(
  eventPayload,
  actorName = 'Webhook Simulator',
) {
  await new Promise((resolve) => setTimeout(resolve, 220));
  const nowIso = getCurrentIsoNowWib();
  const platform = eventPayload.platform || 'gofood';
  const externalReviewId = String(eventPayload.externalReviewId ?? '').trim();
  const reviewerName = sanitizeReviewText(eventPayload.reviewerName);
  const reviewText = sanitizeReviewText(eventPayload.reviewText);
  const { rating, originalRating, originalScale } = normalizeRating(
    eventPayload.rating,
    eventPayload.ratingScale || 5,
  );

  // Validate required webhook schema fields before persisting anything.
  if (
    !externalReviewId ||
    !reviewerName ||
    !reviewText ||
    rating < 1 ||
    rating > 5
  ) {
    const failedLog = {
      id: `WHL-ERR-${Date.now()}`,
      integrationId: `SIM-${platform.toUpperCase()}`,
      platform,
      eventType: eventPayload.eventType || 'review.created',
      externalReviewId: externalReviewId || 'MISSING_ID',
      reviewId: null,
      status: 'validation_error',
      isSimulated: true,
      httpStatus: 422,
      latencyMs: 68,
      messageId: 'Payload webhook ditolak: field wajib (externalReviewId, pengulas, rating 1-5, isi) tidak valid.',
      messageEn: 'Webhook payload rejected: missing or invalid required review fields.',
      receivedAt: nowIso,
    };
    const nextLogs = appendWebhookLog(failedLog);
    return {
      outcome: 'validation_error',
      log: failedLog,
      logs: nextLogs,
      reviews: getReviews(),
    };
  }

  const currentReviews = getReviews();

  // Enforce idempotency on (platform, externalReviewId) to avoid duplicate review rows.
  if (isDuplicateExternalReview(currentReviews, platform, externalReviewId)) {
    const dupLog = {
      id: `WHL-DUP-${Date.now()}`,
      integrationId: `SIM-${platform.toUpperCase()}`,
      platform,
      eventType: eventPayload.eventType || 'review.created',
      externalReviewId,
      reviewId: null,
      status: 'duplicate_skipped',
      isSimulated: true,
      httpStatus: 200,
      latencyMs: 74,
      messageId: `Event duplikat (${getPlatformMeta(platform).label} / ${externalReviewId}) dilewati (idempotent).`,
      messageEn: `Duplicate event (${getPlatformMeta(platform).label} / ${externalReviewId}) skipped (idempotent).`,
      receivedAt: nowIso,
    };
    const nextLogs = appendWebhookLog(dupLog);
    return {
      outcome: 'duplicate_skipped',
      log: dupLog,
      logs: nextLogs,
      reviews: currentReviews,
    };
  }

  const nextIdNum =
    currentReviews.reduce((max, r) => {
      const m = /^REV-(\d+)$/i.exec(String(r.id || ''));
      return m ? Math.max(max, Number.parseInt(m[1], 10)) : max;
    }, 68) + 1;

  const sentiment = classifyDemoHeuristicSentiment(reviewText, rating);
  const createdReview = {
    id: `REV-${String(nextIdNum).padStart(3, '0')}`,
    outletId: 'OUTLET-001',
    platform,
    externalReviewId,
    reviewerName,
    reviewerType: eventPayload.reviewerType || 'Simulasi Webhook',
    rating,
    ratingScale: 5,
    originalRating,
    originalScale,
    productId: eventPayload.productId || null,
    productName: sanitizeReviewText(eventPayload.productName) || 'Pie Labu Keju Melt',
    transactionId: eventPayload.transactionId || null,
    receiptNumber: eventPayload.receiptNumber || null,
    reviewText,
    validationStatus: 'verified',
    flaggedForInspection: rating < 4,
    isArchived: false,
    isDemoSeed: false,
    sentiment,
    response: {
      status: rating < 4 ? 'needs_review' : 'pending',
      content: null,
      respondedAt: null,
      respondedBy: null,
      platformSyncStatus: 'not_sent',
    },
    sourceCreatedAt: nowIso,
    createdAt: nowIso,
    auditLog: [
      {
        id: `AUD-WHK-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        noteId: `Ulasan masuk dari simulasi webhook ${getPlatformMeta(platform).label} (${externalReviewId}).`,
        noteEn: `Ingested via simulated ${getPlatformMeta(platform).label} webhook (${externalReviewId}).`,
      },
    ],
  };

  const nextReviews = [createdReview, ...currentReviews];
  saveReviewsList(nextReviews);

  const okLog = {
    id: `WHL-OK-${Date.now()}`,
    integrationId: `SIM-${platform.toUpperCase()}`,
    platform,
    eventType: eventPayload.eventType || 'review.created',
    externalReviewId,
    reviewId: createdReview.id,
    status: 'processed',
    isSimulated: true,
    httpStatus: 200,
    latencyMs: 134,
    messageId: `Simulasi event ${externalReviewId} diproses menjadi ${createdReview.id}.`,
    messageEn: `Simulated event ${externalReviewId} processed into ${createdReview.id}.`,
    receivedAt: nowIso,
  };
  const nextLogs = appendWebhookLog(okLog);

  const integrations = getReviewIntegrations().map((intItem) =>
    intItem.platform === platform
      ? {
          ...intItem,
          receivedCount: (intItem.receivedCount || 0) + 1,
          lastSyncedAt: nowIso,
          lastLatencyMs: okLog.latencyMs,
        }
      : intItem,
  );
  saveReviewIntegrations(integrations);

  addSharedNotification({
    id: `notif-whk-${createdReview.id}`,
    titleId: `Simulasi Ulasan Masuk (${getPlatformMeta(platform).label})`,
    titleEn: `Simulated Incoming Review (${getPlatformMeta(platform).label})`,
    descId: `${createdReview.reviewerName} memberi bintang ${createdReview.rating.toFixed(1)} untuk ${createdReview.productName}.`,
    descEn: `${createdReview.reviewerName} rated ${createdReview.rating.toFixed(1)} stars for ${createdReview.productName}.`,
    timeId: 'Baru saja',
    timeEn: 'Just now',
    unread: true,
    type: rating < 4 ? 'warning' : 'info',
  });

  return {
    outcome: 'processed',
    review: createdReview,
    reviews: nextReviews,
    log: okLog,
    logs: nextLogs,
    integrations,
    endpoint: REVIEW_API_ENDPOINTS.WEBHOOK_INGEST,
  };
}
