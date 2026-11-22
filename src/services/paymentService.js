import {
  INITIAL_PAYMENT_ACCOUNTS,
  INITIAL_PAYMENT_TRANSACTIONS,
  PAYMENT_API_ENDPOINTS,
} from '../constants/paymentData';
import { formatRupiah } from '../utils/currency';
import { getCurrentIsoNowWib, getCurrentMonthPeriodKey } from '../utils/dateFormatter';
import {
  calculateEffectiveRateBps,
  calculateMdr,
  calculateNetSettlement,
  resolvePaymentFees,
  toRupiahInt,
} from '../utils/paymentCalculator';
import { isBankAccount, isDigitalChannel } from '../utils/settlementCalculator';
import {
  formatWibDateTimeDisplay,
  getWibDateKey,
  getWibDateParts,
} from '../utils/transactionValidation';
import { buildXlsxBlob, triggerDownload } from './exportService';

const PAYMENT_ACCOUNTS_KEY = 'pumpkinut_payment_accounts_v1';
const PAYMENT_TX_KEY = 'pumpkinut_payment_transactions_v1';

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

export function getPaymentAccounts() {
  const stored = readJsonStorage(PAYMENT_ACCOUNTS_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(PAYMENT_ACCOUNTS_KEY, INITIAL_PAYMENT_ACCOUNTS);
    return INITIAL_PAYMENT_ACCOUNTS;
  }
  return stored;
}

export function savePaymentAccounts(nextAccounts) {
  writeJsonStorage(PAYMENT_ACCOUNTS_KEY, nextAccounts);
  return nextAccounts;
}

export function getPaymentTransactions() {
  const stored = readJsonStorage(PAYMENT_TX_KEY, null);
  const list =
    Array.isArray(stored) && stored.length > 0
      ? stored
      : INITIAL_PAYMENT_TRANSACTIONS;

  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(PAYMENT_TX_KEY, INITIAL_PAYMENT_TRANSACTIONS);
  }

  return [...list].sort(
    (a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime(),
  );
}

export function savePaymentTransactions(nextTransactions) {
  writeJsonStorage(PAYMENT_TX_KEY, nextTransactions);
  return nextTransactions;
}

export async function fetchPaymentOverview() {
  await new Promise((resolve) => setTimeout(resolve, 140));
  return {
    sourceMode: 'simulated',
    accounts: getPaymentAccounts(),
    transactions: getPaymentTransactions(),
    lastSyncedAt: getCurrentIsoNowWib(),
    endpoint: PAYMENT_API_ENDPOINTS.PAYMENT_ACCOUNTS_LIST,
  };
}

export async function togglePaymentAccountStatus(accountId) {
  await new Promise((resolve) => setTimeout(resolve, 140));
  const accounts = getPaymentAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) {
    throw new Error('Akun pembayaran tidak ditemukan.');
  }

  const isCurrentlyInactive = target.status === 'inactive';
  const nextStatus = isCurrentlyInactive
    ? isBankAccount(target)
      ? 'connected'
      : 'active'
    : 'inactive';

  const updated = {
    ...target,
    status: nextStatus,
    statusBadgeId: isCurrentlyInactive
      ? isBankAccount(target)
        ? 'API Terhubung'
        : 'Aktif / Siaga'
      : 'Nonaktif',
    statusBadgeEn: isCurrentlyInactive
      ? isBankAccount(target)
        ? 'API Connected'
        : 'Active / Ready'
      : 'Inactive',
  };

  const nextList = accounts.map((a) => (a.id === accountId ? updated : a));
  savePaymentAccounts(nextList);

  return {
    account: updated,
    accounts: nextList,
    endpoint: PAYMENT_API_ENDPOINTS.PAYMENT_ACCOUNTS_STATUS,
  };
}

export async function updatePaymentAccountSettings(accountId, patch = {}) {
  await new Promise((resolve) => setTimeout(resolve, 160));
  const accounts = getPaymentAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) {
    throw new Error('Akun pembayaran tidak ditemukan.');
  }

  const nextMdrBps =
    patch.mdrRateBps !== undefined
      ? Math.max(0, Math.min(1000, toRupiahInt(patch.mdrRateBps)))
      : target.fees?.mdrRateBps ?? 0;

  const updated = {
    ...target,
    accountName: String(patch.accountName ?? target.accountName).trim() || target.accountName,
    identityLabelId:
      String(patch.identityLabelId ?? target.identityLabelId).trim() ||
      target.identityLabelId,
    identityLabelEn:
      String(patch.identityLabelEn ?? target.identityLabelEn).trim() ||
      target.identityLabelEn,
    fees: {
      ...target.fees,
      mdrRateBps: nextMdrBps,
      contractNoteId:
        patch.contractNoteId ??
        `${(nextMdrBps / 100).toFixed(2).replace('.', ',')}% (Dikonfigurasi)`,
      contractNoteEn:
        patch.contractNoteEn ??
        `${(nextMdrBps / 100).toFixed(2)}% (Configured)`,
    },
    settlement: {
      ...target.settlement,
      destinationAccountId:
        patch.destinationAccountId !== undefined
          ? patch.destinationAccountId
          : target.settlement?.destinationAccountId,
      time: patch.settlementTime || target.settlement?.time,
    },
  };

  const nextList = accounts.map((a) => (a.id === accountId ? updated : a));
  savePaymentAccounts(nextList);

  return {
    account: updated,
    accounts: nextList,
    endpoint: PAYMENT_API_ENDPOINTS.PAYMENT_ACCOUNTS_UPDATE,
  };
}

/**
 * Records a non-cash POS transaction from Catat Transaksi into the digital
 * payment ledger so digital balances and mutation feeds stay synchronized
 * without mixing into physical drawer cash.
 */
export function recordPosDigitalPayment(posTransaction) {
  if (!posTransaction || posTransaction.paymentMethod !== 'non_cash') {
    return null;
  }

  const accounts = getPaymentAccounts();
  const matchedAccount =
    accounts.find((a) => a.id === posTransaction.paymentChannelId) ||
    accounts.find((a) =>
      (a.posAccountIds || []).includes(posTransaction.paymentAccountId),
    );

  if (!matchedAccount) return null;

  const gross = Math.max(0, toRupiahInt(posTransaction.amount));
  const isExpense = posTransaction.type === 'expense';
  const rateBps = !isExpense && isDigitalChannel(matchedAccount)
    ? matchedAccount.fees?.mdrRateBps ?? 0
    : 0;
  const mdr = isExpense ? 0 : calculateMdr(gross, rateBps);
  const net = isExpense ? gross : calculateNetSettlement(gross, mdr, 0);
  const isPending = posTransaction.paymentStatus === 'pending';

  const currentTx = getPaymentTransactions();
  if (currentTx.some((t) => t.internalTransactionId === posTransaction.id)) {
    return null;
  }

  const nowIso = getCurrentIsoNowWib();
  const entry = {
    id: `PAYTX-POS-${Date.now().toString().slice(-6)}`,
    outletId: posTransaction.outletId || 'OUTLET-001',
    paymentAccountId: matchedAccount.id,
    destinationAccountId: matchedAccount.settlement?.destinationAccountId || null,
    internalTransactionId: posTransaction.id,
    settlementId: null,
    titleId: `${matchedAccount.accountName} - ${posTransaction.description || posTransaction.receiptNumber || posTransaction.id}`,
    titleEn: `${matchedAccount.accountName} - ${posTransaction.description || posTransaction.receiptNumber || posTransaction.id}`,
    channelLabelId: matchedAccount.providerName,
    channelLabelEn: matchedAccount.providerName,
    provider: matchedAccount.provider,
    providerName: matchedAccount.providerName,
    providerReference:
      posTransaction.paymentReference || posTransaction.receiptNumber || posTransaction.id,
    bankReference: isBankAccount(matchedAccount)
      ? posTransaction.paymentReference || posTransaction.receiptNumber
      : null,
    direction: isExpense ? 'outflow' : 'inflow',
    category: isExpense ? 'bank_expense' : 'qris_sale',
    paymentMethod: matchedAccount.accountType,
    grossAmount: gross,
    mdrAmount: mdr,
    otherFee: 0,
    netAmount: net,
    feeType: mdr > 0 ? 'mdr_qris' : 'none',
    feeSource: 'estimated',
    rateLabel: `${(rateBps / 100).toFixed(1).replace('.', ',')}%`,
    status: isPending ? 'pending' : 'recorded_pos',
    statusLabelId: isPending ? 'Menunggu Konfirmasi' : 'Tercatat dari Kasir POS',
    statusLabelEn: isPending ? 'Awaiting Confirmation' : 'Recorded from POS',
    paidAt: posTransaction.transactionDate || nowIso,
    settledAt: null,
    syncedAt: nowIso,
    isDemoSeed: false,
    showInRecentFeed: true,
  };

  savePaymentTransactions([entry, ...currentTx]);

  // Update channel balance safely: pending transactions only increase pending balance,
  // completed digital transactions update available balance (bank inflow/outflow adjusts book balance).
  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== matchedAccount.id) return acc;
    const prevBal = acc.balance || {};
    if (isPending) {
      return {
        ...acc,
        balance: {
          ...prevBal,
          pending: toRupiahInt(prevBal.pending) + net,
        },
        lastSyncedAt: nowIso,
      };
    }

    const delta = isExpense ? -gross : net;
    const nextAvailable = Math.max(0, toRupiahInt(prevBal.available) + delta);
    return {
      ...acc,
      balance: {
        ...prevBal,
        available: nextAvailable,
        lastRecordedBalance:
          nextAvailable +
          toRupiahInt(prevBal.pending) +
          toRupiahInt(prevBal.processing),
        bookBalance: toRupiahInt(prevBal.bookBalance ?? prevBal.available) + delta,
      },
      activityToday: {
        ...acc.activityToday,
        txCount: (acc.activityToday?.txCount || 0) + 1,
      },
      lastSyncedAt: nowIso,
    };
  });
  savePaymentAccounts(nextAccounts);

  return entry;
}

export function calculatePaymentDashboardKpis(
  accounts = [],
  transactions = [],
  settlements = [],
  referenceDate = new Date(),
) {
  const todayKey = getWibDateKey(referenceDate);
  const currentParts = getWibDateParts(referenceDate);
  const currentMonthPrefix = `${currentParts.year}-${currentParts.month}`;
  const accountsMap = Object.fromEntries(accounts.map((a) => [a.id, a]));

  // 1. Available vs Pending vs Processing digital balances (exclude bank accounts from digital balance).
  let qrisAvailable = 0;
  let ewalletAvailable = 0;
  let pendingSettlement = 0;
  let processingBalance = 0;

  let activeCount = 0;
  let disruptedCount = 0;
  let pendingConfigCount = 0;
  let qrisDynamicCount = 0;
  let qrisStaticOrEwalletCount = 0;
  let bankCount = 0;
  const latencies = [];

  for (const acc of accounts) {
    if (acc.status === 'active' || acc.status === 'connected') activeCount += 1;
    else if (acc.status === 'disrupted') disruptedCount += 1;
    else if (acc.status === 'pending_verification') pendingConfigCount += 1;

    if (acc.accountType === 'qris_dynamic') qrisDynamicCount += 1;
    else if (acc.accountType === 'qris_static' || acc.accountType === 'ewallet') {
      qrisStaticOrEwalletCount += 1;
    } else if (acc.accountType === 'bank_account') bankCount += 1;

    if (typeof acc.lastLatencyMs === 'number' && acc.lastLatencyMs > 0) {
      latencies.push(acc.lastLatencyMs);
    }

    if (!isDigitalChannel(acc) || acc.status === 'inactive') continue;
    const avail = Math.max(0, toRupiahInt(acc.balance?.available));
    const pend = Math.max(0, toRupiahInt(acc.balance?.pending));
    const proc = Math.max(0, toRupiahInt(acc.balance?.processing));

    if (acc.accountType === 'ewallet') {
      ewalletAvailable += avail;
    } else {
      qrisAvailable += avail;
    }
    pendingSettlement += pend;
    processingBalance += proc;
  }

  const totalAvailableDigital = qrisAvailable + ewalletAvailable;
  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : null;

  // 2. Today's auto-settlements
  const todaySettlements = settlements.filter(
    (s) => getWibDateKey(s.scheduledAt || s.executedAt) === todayKey,
  );
  let todaySettlementTotal = 0;
  let succeededSettlementCount = 0;
  let waitingSettlementCount = 0;
  let failedSettlementCount = 0;

  for (const st of todaySettlements) {
    if (st.status !== 'failed') {
      todaySettlementTotal += toRupiahInt(st.netAmount);
    }
    if (st.status === 'success') succeededSettlementCount += 1;
    else if (['scheduled', 'processing', 'unknown'].includes(st.status)) {
      waitingSettlementCount += 1;
    } else if (st.status === 'failed') {
      failedSettlementCount += 1;
    }
  }

  const nextScheduled = settlements
    .filter((s) => s.status === 'scheduled' && s.scheduledAt)
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0];

  // 3. Monthly MDR & fees (calculated strictly from valid monthly payment records).
  let totalMdrQris = 0;
  let totalTransferFee = 0;
  let totalSettlementFee = 0;
  let totalGatewayFee = 0;
  let totalFeeRefund = 0;
  let monthlyGrossVolume = 0;

  for (const tx of transactions) {
    if (!tx.paidAt || !String(tx.paidAt).startsWith(currentMonthPrefix)) continue;
    if (tx.status === 'cancelled' || tx.status === 'failed') continue;

    if (tx.direction === 'inflow') {
      monthlyGrossVolume += toRupiahInt(tx.grossAmount);
    }

    const acc = accountsMap[tx.paymentAccountId];
    const resolved = resolvePaymentFees(tx, acc);

    if (tx.feeBreakdown) {
      totalMdrQris += toRupiahInt(tx.feeBreakdown.mdrQris);
      totalTransferFee += toRupiahInt(tx.feeBreakdown.transferFee);
      totalSettlementFee += toRupiahInt(tx.feeBreakdown.settlementFee);
      totalGatewayFee += toRupiahInt(tx.feeBreakdown.gatewayFee);
      totalFeeRefund += toRupiahInt(tx.feeBreakdown.feeRefund);
    } else {
      totalMdrQris += resolved.mdr;
      totalSettlementFee += resolved.otherFee;
    }
  }

  const totalMonthlyFees = Math.max(
    0,
    totalMdrQris + totalTransferFee + totalSettlementFee + totalGatewayFee - totalFeeRefund,
  );
  const effectiveRateBps = calculateEffectiveRateBps(totalMonthlyFees, monthlyGrossVolume);

  return {
    balance: {
      totalAvailableDigital,
      qrisAvailable,
      ewalletAvailable,
      pendingSettlement,
      processingBalance,
    },
    settlement: {
      todayTotal: todaySettlementTotal,
      scheduledCount: todaySettlements.length,
      succeededCount: succeededSettlementCount,
      waitingCount: waitingSettlementCount,
      failedCount: failedSettlementCount,
      nextScheduledAt: nextScheduled?.scheduledAt || null,
    },
    gateways: {
      totalCount: accounts.length,
      activeCount,
      disruptedCount,
      pendingConfigCount,
      qrisDynamicCount,
      qrisStaticOrEwalletCount,
      bankCount,
      onlinePct:
        accounts.length > 0 ? Math.round((activeCount / accounts.length) * 100) : 0,
      avgLatencyMs,
    },
    fees: {
      totalMonthlyFees,
      totalMdrQris,
      totalTransferFee,
      totalSettlementFee,
      totalGatewayFee,
      totalFeeRefund,
      monthlyGrossVolume,
      effectiveRateBps,
    },
  };
}

export function exportSettlementAndPaymentReport({
  format = 'xlsx',
  accounts = [],
  transactions = [],
  settlements = [],
  channelTab = 'all',
  accountTypeFilter = 'all',
  lang = 'ID',
  permissions = { export: true },
}) {
  const isId = lang === 'ID';
  if (permissions && permissions.export === false) {
    throw new Error(
      isId
        ? 'Akses ditolak: peran Anda tidak memiliki izin ekspor data pembayaran.'
        : 'Access denied: your role lacks payment export permission.',
    );
  }

  const accountsMap = Object.fromEntries(accounts.map((a) => [a.id, a]));
  const settlementsMap = Object.fromEntries(settlements.map((s) => [s.id, s]));

  const matchingAccountIds = new Set(
    accounts
      .filter((acc) => {
        if (channelTab === 'digital' && !isDigitalChannel(acc)) return false;
        if (channelTab === 'bank' && !isBankAccount(acc)) return false;
        if (accountTypeFilter !== 'all' && acc.accountType !== accountTypeFilter) {
          return false;
        }
        return true;
      })
      .map((a) => a.id),
  );

  const filteredTx = transactions.filter((tx) =>
    matchingAccountIds.size === 0 ? true : matchingAccountIds.has(tx.paymentAccountId),
  );

  const headers = [
    'ID Transaksi',
    'ID Settlement',
    'Channel Pembayaran',
    'Nama Provider',
    'Rekening Tujuan',
    'Tanggal Transaksi',
    'Tanggal Settlement',
    'Gross Amount',
    'MDR',
    'Net Amount',
    'Status',
    'Referensi Bank',
    'Waktu Sinkronisasi',
  ];

  const rows = filteredTx.map((tx) => {
    const sourceAcc = accountsMap[tx.paymentAccountId];
    const destAcc = accountsMap[tx.destinationAccountId];
    const st = tx.settlementId ? settlementsMap[tx.settlementId] : null;
    const destLabel = destAcc
      ? `${destAcc.accountName} (${destAcc.maskedAccountNumber || '-'})`
      : st?.destinationMasked || '-';

    return [
      tx.internalTransactionId || tx.id,
      tx.settlementId || '-',
      sourceAcc?.accountName || tx.channelLabelId || '-',
      tx.providerName || sourceAcc?.providerName || '-',
      destLabel,
      formatWibDateTimeDisplay(tx.paidAt, lang),
      tx.settledAt ? formatWibDateTimeDisplay(tx.settledAt, lang) : '-',
      toRupiahInt(tx.grossAmount),
      toRupiahInt(tx.mdrAmount) + toRupiahInt(tx.otherFee),
      toRupiahInt(tx.netAmount),
      isId ? tx.statusLabelId || tx.status : tx.statusLabelEn || tx.status,
      tx.bankReference || tx.providerReference || '-',
      tx.syncedAt ? formatWibDateTimeDisplay(tx.syncedAt, lang) : '-',
    ];
  });

  const settlementHeaders = [
    'ID Settlement',
    'Channel Sumber',
    'Rekening Tujuan',
    'Jadwal Eksekusi',
    'Waktu Eksekusi',
    'Gross Amount',
    'MDR',
    'Biaya Lain',
    'Net Amount',
    'Status',
    'Referensi Provider',
    'Idempotency Key',
  ];

  const settlementRows = settlements.map((s) => [
    s.id,
    s.sourceAccountName,
    `${s.destinationAccountName} (${s.destinationMasked || '-'})`,
    formatWibDateTimeDisplay(s.scheduledAt, lang),
    s.executedAt ? formatWibDateTimeDisplay(s.executedAt, lang) : '-',
    toRupiahInt(s.grossAmount),
    toRupiahInt(s.mdrAmount),
    toRupiahInt(s.otherFees),
    toRupiahInt(s.netAmount),
    s.status,
    s.providerReference || '-',
    s.idempotencyKey || '-',
  ]);

  const monthCode = getCurrentMonthPeriodKey();
  const baseName = `PumpkinItuFood_Riwayat_Settlement_QRIS_${monthCode}`;

  if (format === 'xlsx') {
    const blob = buildXlsxBlob([
      {
        name: 'Mutasi & MDR',
        rows: [
          ['PumpkinItuFood Finance - Ekspor Mutasi Pembayaran & Biaya MDR (Mode Simulasi)'],
          ['Outlet', 'PumpkinItuFood Khas Cepu (OUTLET-001)'],
          ['Waktu Ekspor', formatWibDateTimeDisplay(new Date(), lang)],
          [],
          headers,
          ...rows,
        ],
      },
      {
        name: 'Riwayat Settlement',
        rows: [
          ['PumpkinItuFood Finance - Riwayat Settlement Auto & Manual'],
          ['Outlet', 'PumpkinItuFood Khas Cepu (OUTLET-001)'],
          ['Total Nominal Settlement Tercatat', formatRupiah(settlements.reduce((a, b) => a + toRupiahInt(b.netAmount), 0), true)],
          [],
          settlementHeaders,
          ...settlementRows,
        ],
      },
    ]);
    const filename = `${baseName}.xlsx`;
    triggerDownload(blob, filename);
    return { filename, format: 'xlsx', exportedCount: rows.length };
  }

  const escapeCsv = (val) => {
    const s = String(val ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csvContent = [headers, ...rows]
    .map((r) => r.map(escapeCsv).join(','))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const filename = `${baseName}.csv`;
  triggerDownload(blob, filename);
  return { filename, format: 'csv', exportedCount: rows.length };
}
