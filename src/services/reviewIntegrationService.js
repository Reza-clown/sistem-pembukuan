import { REVIEW_API_ENDPOINTS } from '../constants/reviewData';
import {
  formatSupabaseError,
  requireSupabaseClient,
} from '../lib/supabaseClient';
import {
  mapReviewIntegrationFromDb,
  mapReviewIntegrationToDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { sanitizeReviewText } from '../utils/sentimentFormatter';

const sessionIntegrationSecretStore = new Map();

export function getReviewIntegrations() {
  return Array.isArray(dbState.reviewIntegrations) ? dbState.reviewIntegrations : [];
}

export async function fetchReviewIntegrations() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('review_integrations')
    .select('*')
    .order('id', { ascending: true });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat daftar integrasi kanal ulasan dari database.',
        'Failed to load review channel integrations from database.',
      ),
    );
  }

  dbState.reviewIntegrations = (data || []).map(mapReviewIntegrationFromDb);
  emitDataSync('reviews');
  return getReviewIntegrations();
}

export function saveReviewIntegrations(nextList) {
  dbState.reviewIntegrations = Array.isArray(nextList) ? nextList : [];
  emitDataSync('reviews');
  return dbState.reviewIntegrations;
}

export async function createReviewIntegration(payload) {
  const client = requireSupabaseClient();
  const cleanName = sanitizeReviewText(payload.name);
  const cleanUrl = String(payload.webhookUrl ?? '').trim();
  const cleanSecret = String(payload.secretKey ?? '').trim();
  const platform = payload.platform || 'custom_webhook';
  const connectionMode = payload.connectionMode || 'webhook';

  if (!cleanName || cleanName.length < 3) {
    throw new Error('Nama integrasi minimal 3 karakter.');
  }
  if (connectionMode !== 'manual_import' && cleanUrl && !/^https?:\/\/.+/i.test(cleanUrl)) {
    throw new Error('URL webhook harus diawali http:// atau https://.');
  }

  const current = getReviewIntegrations();
  const newId = `INT-${platform.toUpperCase().slice(0, 5)}-${String(current.length + 1).padStart(2, '0')}`;
  const hasSecret = cleanSecret.length > 0;
  if (hasSecret) {
    sessionIntegrationSecretStore.set(newId, cleanSecret);
  }

  const nextStatus =
    connectionMode === 'manual_import'
      ? 'manual_import'
      : payload.isActive === false
        ? 'disconnected'
        : hasSecret || cleanUrl
          ? 'simulated'
          : 'pending_setup';

  const draft = {
    id: newId,
    name: cleanName,
    platform,
    connectionMode,
    webhookUrl:
      cleanUrl ||
      `https://api.pumpkinit.com/v1/webhooks/reviews/${platform}`,
    status: nextStatus,
    authStatus:
      connectionMode === 'manual_import'
        ? 'manual_csv'
        : hasSecret
          ? 'simulasi_lokal'
          : 'menunggu_kredensial',
    isActive: payload.isActive !== false,
    outletId: payload.outletId || dbState.activeOutletId || 'OUTLET-001',
    hasSecretConfigured: hasSecret,
    secretLast4: hasSecret ? cleanSecret.slice(-4) : null,
    lastSyncedAt: getCurrentIsoNowWib(),
    receivedCount: 0,
    failedCount: 0,
    lastLatencyMs: null,
    lastErrorSafe: null,
  };

  const { data, error } = await client
    .from('review_integrations')
    .insert(mapReviewIntegrationToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan integrasi kanal ulasan ke database.',
        'Failed to save review channel integration to database.',
      ),
    );
  }

  const created = mapReviewIntegrationFromDb(data);
  const nextList = [...current, created];
  saveReviewIntegrations(nextList);

  return {
    integration: created,
    integrations: nextList,
    endpoint: REVIEW_API_ENDPOINTS.INTEGRATIONS_CREATE,
  };
}

export async function toggleReviewIntegration(integrationId) {
  const client = requireSupabaseClient();
  const current = getReviewIntegrations();
  const target = current.find((i) => i.id === integrationId);
  if (!target) {
    throw new Error('Konfigurasi integrasi tidak ditemukan.');
  }

  const nextActive = !target.isActive;
  const nextStatus = !nextActive
    ? 'disconnected'
    : target.connectionMode === 'manual_import'
      ? 'manual_import'
      : 'simulated';

  const { data, error } = await client
    .from('review_integrations')
    .update({ is_active: nextActive, status: nextStatus })
    .eq('id', integrationId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui status integrasi kanal di database.',
        'Failed to toggle review channel integration in database.',
      ),
    );
  }

  const updated = mapReviewIntegrationFromDb(data);
  const nextList = current.map((i) => (i.id === integrationId ? updated : i));
  saveReviewIntegrations(nextList);

  return {
    integration: updated,
    integrations: nextList,
    endpoint: REVIEW_API_ENDPOINTS.INTEGRATIONS_UPDATE,
  };
}

export function updateIntegrationSyncStats(integrationId, patch) {
  const current = getReviewIntegrations();
  const nextList = current.map((item) =>
    item.id === integrationId ? { ...item, ...patch } : item,
  );
  saveReviewIntegrations(nextList);
  return nextList;
}
