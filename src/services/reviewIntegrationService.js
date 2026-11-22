import {
  INITIAL_INTEGRATIONS,
  REVIEW_API_ENDPOINTS,
} from '../constants/reviewData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { sanitizeReviewText } from '../utils/sentimentFormatter';

const INTEGRATIONS_STORAGE_KEY = 'pumpkinut_review_integrations_v1';
const INTEGRATIONS_SEED_VERSION_KEY = 'pumpkinut_review_integrations_seed_v1';

// Volatile memory only: secrets/signing keys are never persisted to browser localStorage.
const sessionIntegrationSecretStore = new Map();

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

export function getReviewIntegrations() {
  const stored = readJsonStorage(INTEGRATIONS_STORAGE_KEY, null);
  let seedVer = null;
  try {
    seedVer = window.localStorage.getItem(INTEGRATIONS_SEED_VERSION_KEY);
  } catch {
    seedVer = null;
  }

  if (!Array.isArray(stored) || stored.length === 0 || seedVer !== 'v1') {
    writeJsonStorage(INTEGRATIONS_STORAGE_KEY, INITIAL_INTEGRATIONS);
    try {
      window.localStorage.setItem(INTEGRATIONS_SEED_VERSION_KEY, 'v1');
    } catch {
      // Ignore storage error.
    }
    return INITIAL_INTEGRATIONS;
  }

  return stored;
}

export function saveReviewIntegrations(nextList) {
  writeJsonStorage(INTEGRATIONS_STORAGE_KEY, nextList);
  return nextList;
}

export async function createReviewIntegration(payload) {
  await new Promise((resolve) => setTimeout(resolve, 180));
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

  // Never falsely mark an unverified local config as live production 'connected'.
  const nextStatus =
    connectionMode === 'manual_import'
      ? 'manual_import'
      : payload.isActive === false
        ? 'disconnected'
        : hasSecret || cleanUrl
          ? 'simulated'
          : 'pending_setup';

  const created = {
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
    outletId: payload.outletId || 'OUTLET-001',
    hasSecretConfigured: hasSecret,
    secretLast4: hasSecret ? cleanSecret.slice(-4) : null,
    lastSyncedAt: getCurrentIsoNowWib(),
    receivedCount: 0,
    failedCount: 0,
    lastLatencyMs: null,
    lastErrorSafe: null,
  };

  const nextList = [...current, created];
  saveReviewIntegrations(nextList);

  return {
    integration: created,
    integrations: nextList,
    endpoint: REVIEW_API_ENDPOINTS.INTEGRATIONS_CREATE,
  };
}

export async function toggleReviewIntegration(integrationId) {
  await new Promise((resolve) => setTimeout(resolve, 140));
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

  const updated = {
    ...target,
    isActive: nextActive,
    status: nextStatus,
  };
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
