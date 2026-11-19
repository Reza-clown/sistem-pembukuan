import {
  INITIAL_CREDENTIAL_CONFIG,
  PAYMENT_API_ENDPOINTS,
} from '../constants/paymentData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import { maskSecret } from '../utils/paymentCalculator';

const CREDENTIAL_CONFIG_KEY = 'pumpkinut_payment_security_config_v1';

// Volatile memory only: API keys, client secrets, and signing secrets never enter localStorage.
const sessionPaymentSecretStore = new Map();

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
    // Ignore storage quota errors in restricted modes.
  }
}

export function getSecurityConfig() {
  const stored = readJsonStorage(CREDENTIAL_CONFIG_KEY, null);
  if (!stored || typeof stored !== 'object') {
    writeJsonStorage(CREDENTIAL_CONFIG_KEY, INITIAL_CREDENTIAL_CONFIG);
    return INITIAL_CREDENTIAL_CONFIG;
  }
  return {
    ...INITIAL_CREDENTIAL_CONFIG,
    ...stored,
    securityChecks: {
      ...INITIAL_CREDENTIAL_CONFIG.securityChecks,
      ...(stored.securityChecks || {}),
    },
    maskedCredentialsByAccount: {
      ...INITIAL_CREDENTIAL_CONFIG.maskedCredentialsByAccount,
      ...(stored.maskedCredentialsByAccount || {}),
    },
    accessLogs: Array.isArray(stored.accessLogs)
      ? stored.accessLogs
      : INITIAL_CREDENTIAL_CONFIG.accessLogs,
  };
}

function saveSecurityConfig(nextConfig) {
  writeJsonStorage(CREDENTIAL_CONFIG_KEY, nextConfig);
  return nextConfig;
}

function appendAccessLog(config, { actor, actionId, actionEn, status = 'success' }) {
  const entry = {
    id: `SEC-LOG-${Date.now().toString().slice(-6)}`,
    actor: actor || 'Arif Yuridul Firdaus',
    actionId,
    actionEn,
    status,
    at: getCurrentIsoNowWib(),
  };
  return [entry, ...(config.accessLogs || [])].slice(0, 40);
}

function maskClientId(rawClientId) {
  const clean = String(rawClientId ?? '').trim();
  if (!clean) return '-';
  if (clean.length <= 6) return `****${clean.slice(-2)}`;
  return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
}

export function saveChannelCredentials(accountId, creds = {}, actorName) {
  const config = getSecurityConfig();
  const nowIso = getCurrentIsoNowWib();
  const cleanApiKey = String(creds.apiKey ?? '').trim();
  const cleanClientId = String(creds.clientId ?? '').trim();
  const cleanClientSecret = String(creds.clientSecret ?? '').trim();
  const cleanSigningSecret = String(creds.signingSecret ?? '').trim();

  if (cleanApiKey || cleanClientSecret || cleanSigningSecret) {
    sessionPaymentSecretStore.set(accountId, {
      apiKey: cleanApiKey || sessionPaymentSecretStore.get(accountId)?.apiKey || null,
      clientSecret:
        cleanClientSecret ||
        sessionPaymentSecretStore.get(accountId)?.clientSecret ||
        null,
      signingSecret:
        cleanSigningSecret ||
        sessionPaymentSecretStore.get(accountId)?.signingSecret ||
        null,
      updatedAt: nowIso,
    });
  }

  const prevMasked = config.maskedCredentialsByAccount[accountId] || {};
  const nextMasked = {
    clientIdMasked: cleanClientId
      ? maskClientId(cleanClientId)
      : prevMasked.clientIdMasked || '-',
    apiKeyLast4: cleanApiKey
      ? cleanApiKey.slice(-4)
      : prevMasked.apiKeyLast4 || null,
    signingSecretLast4: cleanSigningSecret
      ? cleanSigningSecret.slice(-4)
      : prevMasked.signingSecretLast4 || null,
    clientSecretLast4: cleanClientSecret
      ? cleanClientSecret.slice(-4)
      : prevMasked.clientSecretLast4 || null,
    rotatedAt: nowIso,
  };

  const nextConfig = {
    ...config,
    maskedCredentialsByAccount: {
      ...config.maskedCredentialsByAccount,
      [accountId]: nextMasked,
    },
    accessLogs: appendAccessLog(config, {
      actor: actorName,
      actionId: `Kredensial kanal ${accountId} disimpan (masked di browser)`,
      actionEn: `Saved credentials for channel ${accountId} (masked in browser)`,
    }),
  };

  saveSecurityConfig(nextConfig);
  return {
    config: nextConfig,
    masked: nextMasked,
    hasVolatileSecret: sessionPaymentSecretStore.has(accountId),
  };
}

export async function rotateChannelSecret(accountId, actorName) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const config = getSecurityConfig();
  const nowIso = getCurrentIsoNowWib();
  const randomSuffix = Math.random().toString(16).slice(2, 6).toUpperCase();
  const simulatedSecret = `sk_sim_${accountId.toLowerCase()}_${Date.now()}_${randomSuffix}`;

  const existingVolatile = sessionPaymentSecretStore.get(accountId) || {};
  sessionPaymentSecretStore.set(accountId, {
    ...existingVolatile,
    signingSecret: simulatedSecret,
    updatedAt: nowIso,
  });

  const prevMasked = config.maskedCredentialsByAccount[accountId] || {};
  const nextMasked = {
    ...prevMasked,
    signingSecretLast4: randomSuffix,
    rotatedAt: nowIso,
  };

  const expiresDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
  const nextConfig = {
    ...config,
    lastKeyRotationAt: nowIso,
    credentialExpiresAt: expiresDate,
    maskedCredentialsByAccount: {
      ...config.maskedCredentialsByAccount,
      [accountId]: nextMasked,
    },
    accessLogs: appendAccessLog(config, {
      actor: actorName,
      actionId: `Rotasi signing secret sandbox untuk ${accountId} (${maskSecret(randomSuffix)})`,
      actionEn: `Rotated sandbox signing secret for ${accountId} (${maskSecret(randomSuffix)})`,
    }),
  };

  saveSecurityConfig(nextConfig);
  return {
    config: nextConfig,
    masked: nextMasked,
    endpoint: PAYMENT_API_ENDPOINTS.PAYMENT_ACCOUNTS_UPDATE,
  };
}

export async function updateIpAllowlist(ipList = [], actorName) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const cleaned = ipList
    .map((ip) => String(ip ?? '').trim())
    .filter(Boolean);

  const ipv4CidrPattern = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?(\s+\([^)]+\))?$/;
  for (const item of cleaned) {
    if (!ipv4CidrPattern.test(item)) {
      throw new Error(`Format IP allowlist tidak valid: "${item}". Gunakan format IPv4/CIDR.`);
    }
  }

  const config = getSecurityConfig();
  const nextConfig = {
    ...config,
    ipAllowlist: cleaned,
    accessLogs: appendAccessLog(config, {
      actor: actorName,
      actionId: `Daftar IP allowlist diperbarui (${cleaned.length} entri)`,
      actionEn: `IP allowlist updated (${cleaned.length} entries)`,
    }),
  };
  saveSecurityConfig(nextConfig);
  return nextConfig;
}

export async function updateWebhookConfig(patch = {}, actorName) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const nextPaymentUrl = String(patch.webhookEndpoint ?? '').trim();
  const nextSettlementUrl = String(patch.settlementWebhookEndpoint ?? '').trim();

  if (nextPaymentUrl && !/^https:\/\/.+/i.test(nextPaymentUrl)) {
    throw new Error('Webhook URL produksi wajib menggunakan HTTPS.');
  }
  if (nextSettlementUrl && !/^https:\/\/.+/i.test(nextSettlementUrl)) {
    throw new Error('Settlement Webhook URL wajib menggunakan HTTPS.');
  }

  const config = getSecurityConfig();
  const nextConfig = {
    ...config,
    webhookEndpoint: nextPaymentUrl || config.webhookEndpoint,
    settlementWebhookEndpoint:
      nextSettlementUrl || config.settlementWebhookEndpoint,
    accessLogs: appendAccessLog(config, {
      actor: actorName,
      actionId: 'Endpoint webhook pembayaran & settlement diperbarui',
      actionEn: 'Payment & settlement webhook endpoints updated',
    }),
  };
  saveSecurityConfig(nextConfig);
  return nextConfig;
}

export async function testWebhookSignature(actorName) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const config = getSecurityConfig();
  const nextConfig = {
    ...config,
    accessLogs: appendAccessLog(config, {
      actor: actorName,
      actionId: 'Uji HMAC-SHA256 webhook signature sandbox berhasil (200 OK)',
      actionEn: 'Sandbox webhook HMAC-SHA256 signature verification succeeded (200 OK)',
    }),
  };
  saveSecurityConfig(nextConfig);
  return {
    verified: true,
    mode: 'simulated',
    latencyMs: 39,
    config: nextConfig,
    endpoint: PAYMENT_API_ENDPOINTS.WEBHOOK_PAYMENTS,
  };
}

export function getMaskedCredentialsForAccount(accountId) {
  const config = getSecurityConfig();
  const entry = config.maskedCredentialsByAccount?.[accountId] || null;
  if (!entry) {
    return {
      clientIdMasked: '-',
      apiKeyMasked: '-',
      signingSecretMasked: '-',
      rotatedAt: null,
      hasSessionSecret: sessionPaymentSecretStore.has(accountId),
    };
  }
  return {
    clientIdMasked: entry.clientIdMasked || '-',
    apiKeyMasked: maskSecret(entry.apiKeyLast4),
    signingSecretMasked: maskSecret(entry.signingSecretLast4),
    rotatedAt: entry.rotatedAt || null,
    hasSessionSecret: sessionPaymentSecretStore.has(accountId),
  };
}
