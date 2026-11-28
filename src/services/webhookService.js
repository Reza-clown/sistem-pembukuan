import { REVIEW_API_ENDPOINTS } from '../constants/reviewData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapReviewFromDb,
  mapReviewIntegrationFromDb,
  mapReviewToDb,
  mapWebhookLogFromDb,
  mapWebhookLogToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import {
  classifyDemoHeuristicSentiment,
  deriveReviewerInitials,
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

export function getWebhookLogs() {
  return Array.isArray(dbState.webhookLogs) ? dbState.webhookLogs : [];
}

export async function fetchWebhookLogs() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('webhook_logs')
    .select('*')
    .order('received_at', { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat log webhook ulasan dari database.',
        'Failed to load review webhook logs from database.',
      ),
    );
  }

  dbState.webhookLogs = (data || []).map(mapWebhookLogFromDb);
  emitDataSync('reviews');
  return getWebhookLogs();
}

async function persistWebhookLog(entry) {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('webhook_logs')
    .insert(mapWebhookLogToDb({
      ...entry,
      outletId: entry.outletId || dbState.activeOutletId || 'OUTLET-001',
    }))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal mencatat log webhook ke database.',
        'Failed to insert webhook log into database.',
      ),
    );
  }

  const mapped = mapWebhookLogFromDb(data);
  const next = [mapped, ...getWebhookLogs()].slice(0, 200);
  dbState.webhookLogs = next;
  emitDataSync('reviews');
  return next;
}

export async function runWebhookHealthCheck(targetIntegrationId = null) {
  const client = requireSupabaseClient();
  const integrations = getReviewIntegrations();
  const nowIso = getCurrentIsoNowWib();

  const targets = targetIntegrationId
    ? integrations.filter((i) => i.id === targetIntegrationId)
    : integrations.filter((i) => i.isActive);

  let processedCount = 0;
  let failedCount = 0;
  const patches = [];

  for (const item of integrations) {
    const shouldCheck = targets.some((t) => t.id === item.id);
    if (!shouldCheck || !item.isActive || item.status === 'disconnected') continue;

    const simulatedLatency = Math.floor(95 + Math.random() * 110);
    if (item.status === 'error') {
      failedCount += 1;
    } else {
      processedCount += 1;
    }
    patches.push({
      id: item.id,
      last_latency_ms: simulatedLatency,
      last_synced_at: nowIso,
    });
  }

  if (patches.length > 0) {
    const results = await Promise.all(
      patches.map((p) =>
        client
          .from('review_integrations')
          .update({
            last_latency_ms: p.last_latency_ms,
            last_synced_at: p.last_synced_at,
          })
          .eq('id', p.id)
          .select('*')
          .single(),
      ),
    );
    const err = results.find((r) => r.error)?.error;
    if (err) {
      throw new Error(
        formatSupabaseError(
          err,
          'Gagal memperbarui status uji koneksi integrasi di database.',
          'Failed to update integration health check in database.',
        ),
      );
    }
    const updatedMap = Object.fromEntries(
      results.map((r) => {
        const m = mapReviewIntegrationFromDb(r.data);
        return [m.id, m];
      }),
    );
    saveReviewIntegrations(integrations.map((item) => updatedMap[item.id] || item));
  }

  const refreshedIntegrations = getReviewIntegrations();
  const checkedTargets = refreshedIntegrations.filter(
    (i) => targets.some((t) => t.id === i.id) && i.lastLatencyMs,
  );
  const avgLatencyMs =
    checkedTargets.length > 0
      ? Math.round(
          checkedTargets.reduce((sum, i) => sum + i.lastLatencyMs, 0) /
            checkedTargets.length,
        )
      : 128;

  const logEntry = {
    id: `WHL-TEST-${Date.now()}`,
    outletId: dbState.activeOutletId || 'OUTLET-001',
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
    latencyMs: avgLatencyMs,
    messageId: `Simulasi uji sinkronisasi selesai: ${processedCount} kanal diuji, ${failedCount} gangguan.`,
    messageEn: `Sync check completed: ${processedCount} channels tested, ${failedCount} errors.`,
    receivedAt: nowIso,
  };
  const nextLogs = await persistWebhookLog(logEntry);

  return {
    isSimulated: true,
    testedCount: targets.length,
    processedCount,
    failedCount,
    avgLatencyMs,
    checkedAt: nowIso,
    integrations: refreshedIntegrations,
    logs: nextLogs,
    endpoint: REVIEW_API_ENDPOINTS.WEBHOOK_STATUS,
  };
}

export async function ingestSimulatedWebhookEvent(
  eventPayload,
  actorName = 'Webhook Simulator',
) {
  const client = requireSupabaseClient();
  const nowIso = getCurrentIsoNowWib();
  const outletId = dbState.activeOutletId || 'OUTLET-001';
  const platform = eventPayload.platform || 'gofood';
  const externalReviewId = String(eventPayload.externalReviewId ?? '').trim();
  const reviewerName = sanitizeReviewText(eventPayload.reviewerName);
  const reviewText = sanitizeReviewText(eventPayload.reviewText);
  const { rating, originalRating, originalScale } = normalizeRating(
    eventPayload.rating,
    eventPayload.ratingScale || 5,
  );

  if (
    !externalReviewId ||
    !reviewerName ||
    !reviewText ||
    rating < 1 ||
    rating > 5
  ) {
    const failedLog = {
      id: `WHL-ERR-${Date.now()}`,
      outletId,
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
    const nextLogs = await persistWebhookLog(failedLog);
    return {
      outcome: 'validation_error',
      log: failedLog,
      logs: nextLogs,
      reviews: getReviews(),
    };
  }

  const currentReviews = getReviews();

  if (isDuplicateExternalReview(currentReviews, platform, externalReviewId)) {
    const dupLog = {
      id: `WHL-DUP-${Date.now()}`,
      outletId,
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
    const nextLogs = await persistWebhookLog(dupLog);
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
  const reviewDraft = {
    id: `REV-${String(nextIdNum).padStart(3, '0')}`,
    outletId,
    platform,
    externalReviewId,
    reviewerName,
    reviewerInitials: deriveReviewerInitials(reviewerName),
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
    auditLog: [
      {
        id: `AUD-WHK-${Date.now()}`,
        at: nowIso,
        actor: actorName,
        noteId: `Ulasan masuk dari webhook ${getPlatformMeta(platform).label} (${externalReviewId}).`,
        noteEn: `Ingested via ${getPlatformMeta(platform).label} webhook (${externalReviewId}).`,
      },
    ],
  };

  const { data: revRow, error: revErr } = await client
    .from('reviews')
    .insert(mapReviewToDb(reviewDraft))
    .select('*')
    .single();

  if (revErr) {
    throw new Error(
      formatSupabaseError(
        revErr,
        'Gagal menyimpan ulasan dari webhook ke database.',
        'Failed to save webhook review to database.',
      ),
    );
  }

  const createdReview = mapReviewFromDb(revRow);
  const nextReviews = [createdReview, ...currentReviews];
  saveReviewsList(nextReviews);

  const okLog = {
    id: `WHL-OK-${Date.now()}`,
    outletId,
    integrationId: `SIM-${platform.toUpperCase()}`,
    platform,
    eventType: eventPayload.eventType || 'review.created',
    externalReviewId,
    reviewId: createdReview.id,
    status: 'processed',
    isSimulated: true,
    httpStatus: 200,
    latencyMs: 134,
    messageId: `Event ${externalReviewId} diproses menjadi ${createdReview.id}.`,
    messageEn: `Event ${externalReviewId} processed into ${createdReview.id}.`,
    receivedAt: nowIso,
  };
  const nextLogs = await persistWebhookLog(okLog);

  const integrations = getReviewIntegrations();
  const matching = integrations.filter((intItem) => intItem.platform === platform);
  if (matching.length > 0) {
    await Promise.all(
      matching.map((intItem) =>
        client
          .from('review_integrations')
          .update({
            received_count: (intItem.receivedCount || 0) + 1,
            last_synced_at: nowIso,
            last_latency_ms: okLog.latencyMs,
          })
          .eq('id', intItem.id),
      ),
    );
  }
  const updatedIntegrations = integrations.map((intItem) =>
    intItem.platform === platform
      ? {
          ...intItem,
          receivedCount: (intItem.receivedCount || 0) + 1,
          lastSyncedAt: nowIso,
          lastLatencyMs: okLog.latencyMs,
        }
      : intItem,
  );
  saveReviewIntegrations(updatedIntegrations);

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
    integrations: updatedIntegrations,
    endpoint: REVIEW_API_ENDPOINTS.WEBHOOK_INGEST,
  };
}
