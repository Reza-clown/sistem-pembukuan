import {
  PAYMENT_API_ENDPOINTS,
  PAYMENT_INTEGRATION_TYPES,
} from '../constants/paymentData';
import { getCurrentIsoNowWib } from '../utils/dateFormatter';
import {
  maskAccountNumber,
  parseRatePercentToBps,
  toRupiahInt,
} from '../utils/paymentCalculator';
import { isBankAccount } from '../utils/settlementCalculator';
import { saveChannelCredentials } from './credentialService';
import { getPaymentAccounts, savePaymentAccounts } from './paymentService';

function maskMerchantId(rawId) {
  const clean = String(rawId ?? '').trim();
  if (!clean) return null;
  if (clean.length <= 6) return `${clean.slice(0, 2)}***`;
  return `${clean.slice(0, 6)}***${clean.slice(-2)}`;
}

export async function testDraftGatewayConnection(draft = {}) {
  const started = performance.now();
  await new Promise((resolve) => setTimeout(resolve, 260));

  const integrationType = draft.accountType || 'qris_dynamic';
  const webhookUrl = String(draft.webhookUrl ?? '').trim();
  const hasCredential = Boolean(
    String(draft.apiKey ?? '').trim() ||
      String(draft.clientId ?? '').trim() ||
      String(draft.merchantId ?? '').trim() ||
      String(draft.accountNumber ?? '').trim(),
  );

  if (!hasCredential) {
    return {
      ok: false,
      statusCode: 400,
      latencyMs: Math.round(performance.now() - started),
      lastSyncedAt: null,
      safeError:
        'Kredensial identitas belum lengkap. Isi Merchant ID / API Key atau Nomor Rekening terlebih dahulu.',
    };
  }

  if (webhookUrl && !/^https:\/\/.+/i.test(webhookUrl)) {
    return {
      ok: false,
      statusCode: 422,
      latencyMs: Math.round(performance.now() - started),
      lastSyncedAt: null,
      safeError:
        'Webhook URL wajib menggunakan protokol HTTPS yang valid (contoh: https://api.pumpkinit.com/...).',
    };
  }

  const latencyMs = Math.max(24, Math.min(85, Math.round(performance.now() - started) - 220));
  return {
    ok: true,
    mode: 'simulated',
    statusCode: 200,
    integrationType,
    latencyMs,
    lastSyncedAt: getCurrentIsoNowWib(),
    safeError: null,
    endpoint: PAYMENT_API_ENDPOINTS.GATEWAYS_STATUS,
  };
}

export async function testChannelConnection(accountId) {
  const started = performance.now();
  await new Promise((resolve) => setTimeout(resolve, 220));

  const accounts = getPaymentAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) {
    throw new Error('Akun atau gateway pembayaran tidak ditemukan.');
  }

  if (target.status === 'inactive') {
    return {
      ok: false,
      statusCode: 503,
      latencyMs: null,
      lastSyncedAt: target.lastSyncedAt,
      safeError: 'Kanal dalam status nonaktif. Aktifkan akun terlebih dahulu sebelum menguji koneksi.',
      account: target,
    };
  }

  const nowIso = getCurrentIsoNowWib();
  const measuredLatency = Math.max(
    28,
    Math.min(72, Math.round(performance.now() - started) - 180),
  );
  const nextStatus =
    target.status === 'disrupted' || target.status === 'pending_verification'
      ? isBankAccount(target)
        ? 'connected'
        : 'active'
      : target.status;

  const updated = {
    ...target,
    status: nextStatus,
    statusBadgeId: isBankAccount(target) ? 'API Terhubung' : 'Aktif / Siaga',
    statusBadgeEn: isBankAccount(target) ? 'API Connected' : 'Active / Ready',
    lastLatencyMs: measuredLatency,
    lastErrorSafe: null,
    lastSyncedAt: nowIso,
  };

  const nextAccounts = accounts.map((a) => (a.id === accountId ? updated : a));
  savePaymentAccounts(nextAccounts);

  return {
    ok: true,
    mode: 'simulated',
    statusCode: 200,
    latencyMs: measuredLatency,
    lastSyncedAt: nowIso,
    safeError: null,
    account: updated,
    accounts: nextAccounts,
    endpoint: PAYMENT_API_ENDPOINTS.PAYMENT_ACCOUNTS_TEST,
  };
}

export async function syncPaymentChannel(accountId) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const accounts = getPaymentAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) {
    throw new Error('Akun pembayaran tidak ditemukan.');
  }
  if (target.status === 'inactive') {
    throw new Error('Akun nonaktif tidak dapat disinkronkan.');
  }

  const nowIso = getCurrentIsoNowWib();
  const updated = {
    ...target,
    lastSyncedAt: nowIso,
    lastErrorSafe: null,
    lastLatencyMs: target.lastLatencyMs || 40,
    balance: isBankAccount(target)
      ? {
          ...target.balance,
          statementSyncedAt: nowIso,
        }
      : target.balance,
  };

  const nextAccounts = accounts.map((a) => (a.id === accountId ? updated : a));
  savePaymentAccounts(nextAccounts);

  return {
    mode: 'simulated',
    account: updated,
    accounts: nextAccounts,
    lastSyncedAt: nowIso,
    endpoint: PAYMENT_API_ENDPOINTS.GATEWAYS_SYNC,
  };
}

export async function connectPaymentProvider(wizardPayload = {}, actorName) {
  await new Promise((resolve) => setTimeout(resolve, 260));

  const providerName = String(wizardPayload.providerName ?? '').trim();
  const accountName = String(
    wizardPayload.accountName || wizardPayload.businessName || providerName,
  ).trim();
  const accountType = wizardPayload.accountType || 'qris_dynamic';

  if (providerName.length < 2) {
    throw new Error('Nama provider wajib diisi minimal 2 karakter.');
  }
  if (accountName.length < 3) {
    throw new Error('Nama akun atau merchant wajib diisi minimal 3 karakter.');
  }

  const typeMeta =
    PAYMENT_INTEGRATION_TYPES.find((t) => t.id === accountType) ||
    PAYMENT_INTEGRATION_TYPES[0];
  const accounts = getPaymentAccounts();
  const newId = `PAY-${String(accounts.length + 1).padStart(3, '0')}`;
  const nowIso = getCurrentIsoNowWib();

  const isBank = accountType === 'bank_account';
  const rawAccNum = String(wizardPayload.accountNumber ?? '').trim();
  const maskedAccNum = isBank ? maskAccountNumber(rawAccNum) : null;
  const rawMerchantId = String(wizardPayload.merchantId ?? '').trim();
  const parsedBps =
    wizardPayload.mdrRatePercent !== undefined && wizardPayload.mdrRatePercent !== ''
      ? parseRatePercentToBps(wizardPayload.mdrRatePercent)
      : typeMeta.defaultMdrBps;
  const mdrRateBps = parsedBps === null ? typeMeta.defaultMdrBps : parsedBps;

  // Never mark a newly saved integration active unless connection test succeeded.
  const testPassed = Boolean(wizardPayload.testResult?.ok);
  const status = testPassed
    ? isBank
      ? 'connected'
      : 'active'
    : 'pending_verification';

  saveChannelCredentials(
    newId,
    {
      apiKey: wizardPayload.apiKey,
      clientId: wizardPayload.clientId,
      clientSecret: wizardPayload.clientSecret,
      signingSecret: wizardPayload.signingSecret,
    },
    actorName,
  );

  const openingDemoBalance = Math.max(
    0,
    toRupiahInt(wizardPayload.initialSimulatedBalance || 0),
  );

  const created = {
    id: newId,
    outletId: wizardPayload.outletId || 'OUTLET-001',
    provider: providerName.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    providerName,
    accountName,
    accountType,
    subType: accountType,
    roleBadgeId: isBank ? 'Bisnis' : typeMeta.labelId.split(' ')[0],
    roleBadgeEn: isBank ? 'Business' : typeMeta.labelEn.split(' ')[0],
    badgeTone: isBank ? 'sky' : 'orange',
    categoryLabelId: typeMeta.labelId,
    categoryLabelEn: typeMeta.labelEn,
    identityLabelId:
      String(wizardPayload.terminalId || wizardPayload.outletName || 'Gerai Khas Cepu').trim(),
    identityLabelEn:
      String(wizardPayload.terminalId || wizardPayload.outletName || 'Khas Cepu Outlet').trim(),
    maskedAccountNumber: maskedAccNum,
    merchantId: rawMerchantId || null,
    maskedMerchantId: maskMerchantId(rawMerchantId),
    terminalId: String(wizardPayload.terminalId ?? '').trim() || null,
    accountHolder: String(wizardPayload.businessName || 'PT Pumpkinit').trim(),
    currency: 'IDR',
    posAccountIds: [],
    balance: {
      available: openingDemoBalance,
      pending: 0,
      processing: 0,
      lastRecordedBalance: openingDemoBalance,
      bookBalance: openingDemoBalance,
      bankStatementBalance: isBank ? openingDemoBalance : null,
      statementSyncedAt: isBank ? nowIso : null,
    },
    activityToday: {
      txCount: 0,
      succeededCount: 0,
      pendingCount: 0,
      failedCount: 0,
      mutationCount: 0,
      labelId: testPassed ? 'Baru Terhubung (Simulasi)' : 'Menunggu Verifikasi API',
      labelEn: testPassed ? 'Newly Connected (Simulation)' : 'Awaiting API Verification',
      subLabelId: 'Belum ada transaksi hari ini',
      subLabelEn: 'No transactions today',
    },
    settlement: {
      schedule: isBank ? 'Rekening Tujuan' : 'H+1',
      time: isBank ? '-' : '23:00',
      destinationAccountId: wizardPayload.destinationAccountId || null,
      destinationLabelId: isBank ? 'Rekening Bisnis Terdaftar' : 'Settlement H+1 (Simulasi)',
      destinationLabelEn: isBank ? 'Registered Business Account' : 'H+1 Settlement (Simulation)',
      configurable: !isBank,
      supportsAutoSettlement: !isBank,
      minAmount: isBank ? 0 : 100000,
      settlementFee: 0,
    },
    fees: {
      mdrRateBps,
      contractNoteId: `${(mdrRateBps / 100).toFixed(2).replace('.', ',')}% (Konfigurasi Awal)`,
      contractNoteEn: `${(mdrRateBps / 100).toFixed(2)}% (Initial Config)`,
      transferFee: 0,
      settlementFee: 0,
      gatewayFee: 0,
    },
    withdrawal: {
      supported: !isBank,
      min: 100000,
      max: 25000000,
      fee: 0,
      etaId: 'Mode Simulasi',
      etaEn: 'Simulation Mode',
    },
    verifiedForSettlement: isBank && testPassed,
    status,
    statusBadgeId: testPassed
      ? isBank
        ? 'API Terhubung'
        : 'Aktif / Siaga'
      : 'Menunggu Verifikasi',
    statusBadgeEn: testPassed
      ? isBank
        ? 'API Connected'
        : 'Active / Ready'
      : 'Pending Verification',
    connectionMode: 'simulated',
    lastLatencyMs: wizardPayload.testResult?.latencyMs ?? null,
    lastErrorSafe: null,
    lastSyncedAt: testPassed ? nowIso : null,
    createdAt: nowIso,
    isDemoSeed: false,
  };

  const nextAccounts = [...accounts, created];
  savePaymentAccounts(nextAccounts);

  return {
    account: created,
    accounts: nextAccounts,
    endpoint: PAYMENT_API_ENDPOINTS.GATEWAYS_CONNECT,
  };
}
