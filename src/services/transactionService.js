import { INITIAL_NOTIFICATIONS } from '../constants/dashboardData';
import {
  INITIAL_RECENT_POS_TRANSACTIONS,
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
} from '../constants/transactionData';
import { formatRupiah } from '../utils/currency';
import {
  resolvePaymentMethodInfo,
} from '../utils/transactionFilters';
import {
  formatWibDateOnly,
  formatWibTimeOnly,
  getWibDateKey,
  toWibIsoString,
} from '../utils/transactionValidation';
import {
  consumeInventoryForTransaction,
  reverseInventoryForVoidedTransaction,
} from './recipeService';

export const TRANSACTION_API_ENDPOINTS = {
  LIST_TRANSACTIONS: '/api/v1/transactions',
  SUMMARY: '/api/v1/transactions/summary',
  DETAIL: '/api/v1/transactions/:id',
  EXPORT: '/api/v1/transactions/export',
  CREATE_TRANSACTION: '/api/v1/transactions',
  UPDATE_TRANSACTION: '/api/v1/transactions/:id',
  VOID_TRANSACTION: '/api/v1/transactions/:id/void',
  RECENT_TRANSACTIONS: '/api/v1/transactions/recent',
};

// Local browser storage acts only as a single-device demo fallback until REST API is connected.
const TRANSACTIONS_STORAGE_KEY = 'pumpkinut_pos_transactions_v2';
const LEDGER_SEED_VERSION_KEY = 'pumpkinut_pos_ledger_seed_v3';
const CUSTOM_CATEGORIES_STORAGE_KEY = 'pumpkinut_pos_custom_categories_v1';
const SHARED_NOTIFICATIONS_KEY = 'pumpkinut_shared_notifications_v2';

let recentTransactionsCache = {
  raw: null,
  seedVersion: null,
  sorted: null,
};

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
    const raw = JSON.stringify(value);
    window.localStorage.setItem(key, raw);
    if (key === TRANSACTIONS_STORAGE_KEY) {
      recentTransactionsCache = { raw: null, seedVersion: null, sorted: null };
    }
  } catch {
    // Ignore storage quota errors in private browsing mode.
  }
}

function sortByNewest(items) {
  return [...items].sort((a, b) => {
    const dateA = new Date(a.transactionDate || a.createdAt || 0).getTime();
    const dateB = new Date(b.transactionDate || b.createdAt || 0).getTime();
    if (dateB !== dateA) return dateB - dateA;
    return String(b.id).localeCompare(String(a.id));
  });
}

export function getCustomCategories() {
  const stored = readJsonStorage(CUSTOM_CATEGORIES_STORAGE_KEY, null);
  if (!stored || typeof stored !== 'object') {
    return { income: [], expense: [] };
  }
  return {
    income: Array.isArray(stored.income) ? stored.income : [],
    expense: Array.isArray(stored.expense) ? stored.expense : [],
  };
}

export function getCategoriesForType(type) {
  const base = TRANSACTION_CATEGORIES[type] || [];
  const custom = getCustomCategories()[type] || [];
  return [...base, ...custom];
}

export function addCustomCategory(type, labelId, labelEn = labelId) {
  const cleanIdLabel = String(labelId ?? '').trim();
  const cleanEnLabel = String(labelEn ?? cleanIdLabel).trim();
  if (!cleanIdLabel) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  const slug = cleanIdLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const newId = `custom_${slug || Date.now()}`;
  const existing = getCategoriesForType(type);
  if (
    existing.some(
      (cat) =>
        cat.id === newId ||
        cat.labelId.toLowerCase() === cleanIdLabel.toLowerCase(),
    )
  ) {
    throw new Error('Kategori dengan nama tersebut sudah tersedia.');
  }

  const newCategory = {
    id: newId,
    labelId: cleanIdLabel,
    labelEn: cleanEnLabel || cleanIdLabel,
    badgeId: cleanIdLabel.split(' ').slice(0, 2).join(' '),
    badgeEn: cleanEnLabel.split(' ').slice(0, 2).join(' '),
    icon: type === 'income' ? 'Tag' : 'Receipt',
    isCustom: true,
  };

  const currentCustom = getCustomCategories();
  const updatedCustom = {
    ...currentCustom,
    [type]: [...(currentCustom[type] || []), newCategory],
  };
  writeJsonStorage(CUSTOM_CATEGORIES_STORAGE_KEY, updatedCustom);
  return newCategory;
}

export function getRecentTransactions() {
  let raw = null;
  let seedVersion = null;
  try {
    raw = window.localStorage.getItem(TRANSACTIONS_STORAGE_KEY);
    seedVersion = window.localStorage.getItem(LEDGER_SEED_VERSION_KEY);
  } catch {
    raw = null;
    seedVersion = null;
  }

  if (
    raw &&
    seedVersion === 'v3' &&
    recentTransactionsCache.raw === raw &&
    recentTransactionsCache.seedVersion === 'v3' &&
    Array.isArray(recentTransactionsCache.sorted)
  ) {
    return recentTransactionsCache.sorted.slice();
  }

  const stored = readJsonStorage(TRANSACTIONS_STORAGE_KEY, null);

  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(TRANSACTIONS_STORAGE_KEY, INITIAL_RECENT_POS_TRANSACTIONS);
    try {
      window.localStorage.setItem(LEDGER_SEED_VERSION_KEY, 'v3');
    } catch {
      // Ignore storage errors in private browsing.
    }
    const seededSorted = sortByNewest(INITIAL_RECENT_POS_TRANSACTIONS);
    try {
      recentTransactionsCache = {
        raw: window.localStorage.getItem(TRANSACTIONS_STORAGE_KEY),
        seedVersion: 'v3',
        sorted: seededSorted,
      };
    } catch {
      // Ignore storage read errors.
    }
    return seededSorted.slice();
  }

  const normalizeOutlet = (list) =>
    list.map((item) => {
      const normalizedDesc =
        typeof item.description === 'string'
          ? item.description.replace(/PumpkinItuFood/gi, 'PumpkinutFood')
          : item.description;
      if (
        item.outletName === 'PumpkinItuFood Gerai Pusat' ||
        item.outletName === 'PumpkinItuFood Khas Cepu' ||
        item.outletId !== 'OUTLET-001'
      ) {
        return {
          ...item,
          description: normalizedDesc,
          outletId: 'OUTLET-001',
          outletName: OUTLET_CASHIER_SESSION.outletName,
        };
      }
      return normalizedDesc !== item.description
        ? { ...item, description: normalizedDesc }
        : item;
    });

  if (seedVersion !== 'v3') {
    const existingIds = new Set(stored.map((item) => item.id));
    const missingSeeds = INITIAL_RECENT_POS_TRANSACTIONS.filter(
      (seed) => !existingIds.has(seed.id),
    );
    const merged = sortByNewest(normalizeOutlet([...stored, ...missingSeeds]));
    writeJsonStorage(TRANSACTIONS_STORAGE_KEY, merged);
    try {
      window.localStorage.setItem(LEDGER_SEED_VERSION_KEY, 'v3');
      recentTransactionsCache = {
        raw: window.localStorage.getItem(TRANSACTIONS_STORAGE_KEY),
        seedVersion: 'v3',
        sorted: merged,
      };
    } catch {
      // Ignore storage errors in private browsing.
    }
    return merged.slice();
  }

  const sorted = sortByNewest(normalizeOutlet(stored));
  recentTransactionsCache = {
    raw,
    seedVersion: 'v3',
    sorted,
  };
  return sorted.slice();
}

function generateTransactionId(existingList, isoDate) {
  const compactDate = isoDate.slice(0, 10).replace(/-/g, '');
  const sequence = String(existingList.length + 29).padStart(4, '0');
  const randomSuffix = String(Math.floor(10 + Math.random() * 89));
  return `TRX-${compactDate}-${sequence}${randomSuffix}`.slice(0, 20);
}

function resolvePaymentLabel(paymentMethod, paymentAccountId) {
  if (paymentMethod === 'cash') return 'Tunai Laci Kasir';
  const account = NON_CASH_ACCOUNTS.find((acc) => acc.id === paymentAccountId);
  return account ? account.shortLabel : 'Transfer Bank';
}

export function buildTransactionQueryParams(filters = {}) {
  return {
    search: filters.searchQuery || undefined,
    type: filters.typeFilter && filters.typeFilter !== 'all' ? filters.typeFilter : undefined,
    paymentMethod:
      filters.paymentFilter && filters.paymentFilter !== 'all'
        ? filters.paymentFilter
        : undefined,
    startDate: filters.customStartDate || undefined,
    endDate: filters.customEndDate || undefined,
    period: filters.period || 'month',
    page: filters.page || 1,
    limit: filters.pageSize || 7,
    sortBy: filters.sortBy === 'highest' || filters.sortBy === 'lowest' ? 'amount' : 'transactionDate',
    sortOrder: filters.sortBy === 'oldest' || filters.sortBy === 'lowest' ? 'asc' : 'desc',
  };
}

export async function fetchTransactionLedger(filters = {}) {
  const params = buildTransactionQueryParams(filters);
  // Simulate lightweight network latency for consistent loading-state transitions until Axios backend is wired.
  await new Promise((resolve) => setTimeout(resolve, 140));
  const transactions = getRecentTransactions();
  return {
    sourceMode: 'demo',
    endpoint: TRANSACTION_API_ENDPOINTS.LIST_TRANSACTIONS,
    params,
    transactions,
    lastSyncedAt: toWibIsoString(),
  };
}

export async function createTransaction(payload) {
  await new Promise((resolve) => setTimeout(resolve, 320));

  const currentList = getRecentTransactions();
  const trimmedReceipt = String(payload.receiptNumber ?? '').trim();

  if (trimmedReceipt) {
    const duplicate = currentList.some(
      (trx) =>
        trx.outletId === OUTLET_CASHIER_SESSION.outletId &&
        trx.receiptNumber &&
        trx.receiptNumber.toLowerCase() === trimmedReceipt.toLowerCase(),
    );
    if (duplicate) {
      throw new Error(
        `Nomor nota "${trimmedReceipt}" sudah tercatat di gerai ini.`,
      );
    }
  }

  const allCategories = getCategoriesForType(payload.type);
  const selectedCat = allCategories.find((cat) => cat.id === payload.category);
  const isoTransactionDate = toWibIsoString(payload.transactionDate);
  const nowIso = toWibIsoString();
  const isNonCash = payload.paymentMethod === 'non_cash';
  const nonCashMeta = isNonCash
    ? NON_CASH_ACCOUNTS.find((acc) => acc.id === payload.paymentAccountId)
    : null;
  const digitalPaymentStatus = isNonCash
    ? payload.paymentStatus || 'confirmed'
    : 'confirmed';
  const txId = generateTransactionId(currentList, isoTransactionDate);

  const liveSettings = readJsonStorage('pumpkinut_outlet_settings_v1', null);
  const liveOutletName =
    liveSettings?.profile?.displayName || OUTLET_CASHIER_SESSION.outletName;
  const liveCashierName =
    liveSettings?.owner?.name || OUTLET_CASHIER_SESSION.cashierName;

  const created = {
    id: txId,
    outletId: OUTLET_CASHIER_SESSION.outletId,
    outletName: liveOutletName,
    cashierId: OUTLET_CASHIER_SESSION.cashierId,
    cashierName: liveCashierName,
    type: payload.type,
    category: payload.category,
    categoryBadgeId: selectedCat?.badgeId || payload.category,
    categoryBadgeEn: selectedCat?.badgeEn || payload.category,
    amount: Math.round(Number(payload.amount)),
    paymentMethod: payload.paymentMethod,
    paymentAccountId: isNonCash ? payload.paymentAccountId : null,
    paymentChannelId: nonCashMeta?.paymentChannelId || null,
    paymentReference: isNonCash
      ? String(payload.paymentReference || trimmedReceipt || txId).trim()
      : null,
    paymentStatus: isNonCash ? digitalPaymentStatus : 'paid',
    settlementStatus: isNonCash ? 'settled' : null,
    paymentDestinationLabel: nonCashMeta?.destinationLabel || null,
    paymentLabel: resolvePaymentLabel(
      payload.paymentMethod,
      payload.paymentAccountId,
    ),
    transactionDate: isoTransactionDate,
    description: String(payload.description ?? '').trim(),
    receiptNumber: trimmedReceipt,
    customerName: String(payload.customerName ?? '').trim(),
    notes: String(payload.notes ?? '').trim(),
    menuItems: Array.isArray(payload.menuItems) ? payload.menuItems : [],
    status: digitalPaymentStatus === 'pending' ? 'pending' : 'completed',
    createdAt: nowIso,
    updatedAt: nowIso,
    auditTrail: [
      {
        action: 'created',
        actor: liveCashierName,
        at: nowIso,
        noteId: 'Transaksi baru dicatat dari menu Catat Transaksi.',
        noteEn: 'New transaction recorded from Record Transaction.',
      },
    ],
    isDemoSeed: false,
  };

  const nextList = sortByNewest([created, ...currentList]);
  writeJsonStorage(TRANSACTIONS_STORAGE_KEY, nextList);

  let inventoryDeduction = { skipped: true };
  if (
    created.menuItems.length > 0 &&
    created.status === 'completed' &&
    liveSettings?.pos?.autoDeductRecipeStock !== false
  ) {
    try {
      inventoryDeduction = await consumeInventoryForTransaction(
        created,
        created.cashierName,
      );
    } catch {
      // Preserve saved ledger entry even if optional inventory deduction fails.
    }
  }

  const amountDisplay = formatRupiah(created.amount, true);
  const timeDisplay = formatWibTimeOnly(created.transactionDate);
  const isExpense = created.type === 'expense';
  if (liveSettings?.notifications?.newTransaction !== false) {
    addSharedNotification({
      id: `notif-${created.id}`,
      titleId: isExpense
        ? `Pengeluaran Tercatat: ${created.categoryBadgeId}`
        : `Pemasukan Tercatat: ${created.categoryBadgeId}`,
      titleEn: isExpense
        ? `Expense Recorded: ${created.categoryBadgeEn}`
        : `Income Recorded: ${created.categoryBadgeEn}`,
      descId: `${created.description} (${amountDisplay} via ${created.paymentLabel}).`,
      descEn: `${created.description} (${amountDisplay} via ${created.paymentLabel}).`,
      timeId: `Baru saja (${timeDisplay})`,
      timeEn: `Just now (${timeDisplay})`,
      unread: true,
      type: isExpense ? 'warning' : 'success',
    });
  }

  return {
    transaction: created,
    transactions: nextList,
    inventoryDeduction,
    endpoint: TRANSACTION_API_ENDPOINTS.CREATE_TRANSACTION,
  };
}

export async function updateTransaction(
  trxId,
  payload,
  actor = OUTLET_CASHIER_SESSION.cashierName,
) {
  await new Promise((resolve) => setTimeout(resolve, 260));

  const currentList = getRecentTransactions();
  const target = currentList.find((item) => item.id === trxId);
  if (!target) {
    throw new Error('Transaksi yang akan diperbarui tidak ditemukan.');
  }
  if (target.status === 'cancelled') {
    throw new Error(
      'Transaksi yang sudah dibatalkan tidak dapat diubah kembali.',
    );
  }

  const trimmedReceipt = String(payload.receiptNumber ?? '').trim();
  if (trimmedReceipt) {
    const duplicate = currentList.some(
      (trx) =>
        trx.id !== trxId &&
        trx.outletId === (target.outletId || OUTLET_CASHIER_SESSION.outletId) &&
        trx.receiptNumber &&
        trx.receiptNumber.toLowerCase() === trimmedReceipt.toLowerCase(),
    );
    if (duplicate) {
      throw new Error(
        `Nomor nota "${trimmedReceipt}" sudah tercatat pada transaksi lain.`,
      );
    }
  }

  const nextType = payload.type || target.type;
  const allCategories = getCategoriesForType(nextType);
  const selectedCat = allCategories.find((cat) => cat.id === payload.category);
  const isoTransactionDate = toWibIsoString(payload.transactionDate);
  const nowIso = toWibIsoString();
  const nextAmount = Math.round(Number(payload.amount));
  const nextPaymentMethod = payload.paymentMethod || target.paymentMethod;
  const nextPaymentAccountId =
    nextPaymentMethod === 'non_cash' ? payload.paymentAccountId : null;
  const nextPaymentLabel = resolvePaymentLabel(
    nextPaymentMethod,
    nextPaymentAccountId,
  );

  const changePartsId = [];
  const changePartsEn = [];
  if (target.amount !== nextAmount) {
    changePartsId.push(
      `Nominal ${formatRupiah(target.amount, true)} -> ${formatRupiah(nextAmount, true)}`,
    );
    changePartsEn.push(
      `Amount ${formatRupiah(target.amount, true)} -> ${formatRupiah(nextAmount, true)}`,
    );
  }
  if (target.category !== payload.category) {
    changePartsId.push(
      `Kategori: ${selectedCat?.badgeId || payload.category}`,
    );
    changePartsEn.push(
      `Category: ${selectedCat?.badgeEn || payload.category}`,
    );
  }
  if (
    target.paymentMethod !== nextPaymentMethod ||
    target.paymentAccountId !== nextPaymentAccountId
  ) {
    changePartsId.push(`Metode: ${nextPaymentLabel}`);
    changePartsEn.push(`Method: ${nextPaymentLabel}`);
  }
  if (target.description !== String(payload.description ?? '').trim()) {
    changePartsId.push('Deskripsi diperbarui');
    changePartsEn.push('Description updated');
  }

  const auditEntry = {
    action: 'edited',
    actor,
    at: nowIso,
    noteId:
      changePartsId.length > 0
        ? changePartsId.join(', ')
        : 'Detail catatan transaksi diperbarui.',
    noteEn:
      changePartsEn.length > 0
        ? changePartsEn.join(', ')
        : 'Transaction details updated.',
  };

  const existingTrail = Array.isArray(target.auditTrail)
    ? target.auditTrail
    : [
        {
          action: 'created',
          actor: target.cashierName || OUTLET_CASHIER_SESSION.cashierName,
          at: target.createdAt || target.transactionDate,
          noteId: 'Catatan transaksi awal.',
          noteEn: 'Initial transaction entry.',
        },
      ];

  const updated = {
    ...target,
    type: nextType,
    category: payload.category,
    categoryBadgeId: selectedCat?.badgeId || payload.category,
    categoryBadgeEn: selectedCat?.badgeEn || payload.category,
    amount: nextAmount,
    paymentMethod: nextPaymentMethod,
    paymentAccountId: nextPaymentAccountId,
    paymentLabel: nextPaymentLabel,
    transactionDate: isoTransactionDate,
    description: String(payload.description ?? '').trim(),
    receiptNumber: trimmedReceipt,
    customerName: String(payload.customerName ?? '').trim(),
    notes: String(payload.notes ?? '').trim(),
    updatedAt: nowIso,
    updatedBy: actor,
    auditTrail: [auditEntry, ...existingTrail],
  };

  const nextList = sortByNewest(
    currentList.map((item) => (item.id === trxId ? updated : item)),
  );
  writeJsonStorage(TRANSACTIONS_STORAGE_KEY, nextList);

  try {
    await reverseInventoryForVoidedTransaction(trxId, actor);
  } catch {
    // Keep void status committed even if no linked recipe deductions existed.
  }

  addSharedNotification({
    id: `notif-edit-${trxId}-${Date.now()}`,
    titleId: `Transaksi Diperbarui: ${trxId}`,
    titleEn: `Transaction Updated: ${trxId}`,
    descId: `${updated.description} (${formatRupiah(updated.amount, true)}) diubah oleh ${actor}.`,
    descEn: `${updated.description} (${formatRupiah(updated.amount, true)}) edited by ${actor}.`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'info',
  });

  return {
    transaction: updated,
    transactions: nextList,
    endpoint: TRANSACTION_API_ENDPOINTS.UPDATE_TRANSACTION,
  };
}

export async function voidTransaction(
  trxId,
  reason,
  actor = OUTLET_CASHIER_SESSION.cashierName,
) {
  await new Promise((resolve) => setTimeout(resolve, 260));

  const cleanReason = String(reason ?? '').trim();
  if (cleanReason.length < 3) {
    throw new Error('Alasan pembatalan wajib diisi minimal 3 karakter.');
  }

  const currentList = getRecentTransactions();
  const target = currentList.find((item) => item.id === trxId);
  if (!target) {
    throw new Error('Transaksi tidak ditemukan di buku kas.');
  }
  if (target.status === 'cancelled') {
    throw new Error('Transaksi ini sudah berstatus dibatalkan.');
  }

  const nowIso = toWibIsoString();
  const existingTrail = Array.isArray(target.auditTrail)
    ? target.auditTrail
    : [
        {
          action: 'created',
          actor: target.cashierName || OUTLET_CASHIER_SESSION.cashierName,
          at: target.createdAt || target.transactionDate,
          noteId: 'Catatan transaksi awal.',
          noteEn: 'Initial transaction entry.',
        },
      ];

  const auditEntry = {
    action: 'voided',
    actor,
    at: nowIso,
    noteId: `Dibatalkan (Void): ${cleanReason}`,
    noteEn: `Voided: ${cleanReason}`,
  };

  const updated = {
    ...target,
    status: 'cancelled',
    voidReason: cleanReason,
    voidedBy: actor,
    voidedAt: nowIso,
    updatedAt: nowIso,
    updatedBy: actor,
    auditTrail: [auditEntry, ...existingTrail],
  };

  const nextList = sortByNewest(
    currentList.map((item) => (item.id === trxId ? updated : item)),
  );
  writeJsonStorage(TRANSACTIONS_STORAGE_KEY, nextList);

  try {
    await reverseInventoryForVoidedTransaction(trxId, actor);
  } catch {
    // Keep void status committed even if no linked recipe deductions existed.
  }

  addSharedNotification({
    id: `notif-void-${trxId}-${Date.now()}`,
    titleId: `Transaksi Dibatalkan (Void): ${trxId}`,
    titleEn: `Transaction Voided: ${trxId}`,
    descId: `${target.description} (${formatRupiah(target.amount, true)}) dibatalkan. Alasan: ${cleanReason}`,
    descEn: `${target.description} (${formatRupiah(target.amount, true)}) voided. Reason: ${cleanReason}`,
    timeId: `Baru saja (${formatWibTimeOnly(nowIso)})`,
    timeEn: `Just now (${formatWibTimeOnly(nowIso)})`,
    unread: true,
    type: 'warning',
  });

  return {
    transaction: updated,
    transactions: nextList,
    endpoint: TRANSACTION_API_ENDPOINTS.VOID_TRANSACTION,
  };
}

function escapeCsvCell(value) {
  const stringValue = String(value ?? '');
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

export function exportTransactionsCsv({
  transactions = [],
  categoriesMap = {},
  periodLabel = 'Bulan Ini',
  lang = 'ID',
}) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    throw new Error(
      lang === 'ID'
        ? 'Tidak ada data transaksi yang sesuai filter untuk diekspor.'
        : 'There are no filtered transactions to export.',
    );
  }

  const isId = lang === 'ID';
  const headers = isId
    ? [
        'ID Transaksi',
        'Tanggal Transaksi',
        'Waktu',
        'Outlet',
        'Nama Kasir',
        'Jenis Transaksi',
        'Kategori',
        'Deskripsi',
        'Nomor Nota',
        'Nama Pelanggan/Rekanan',
        'Metode Pembayaran',
        'Nominal',
        'Status',
        'Catatan',
      ]
    : [
        'Transaction ID',
        'Transaction Date',
        'Time',
        'Outlet',
        'Cashier Name',
        'Transaction Type',
        'Category',
        'Description',
        'Receipt Number',
        'Customer / Vendor Name',
        'Payment Method',
        'Amount',
        'Status',
        'Notes',
      ];

  const rows = [headers];

  for (const trx of transactions) {
    const catObj = categoriesMap[trx.category];
    const categoryLabel = catObj
      ? isId
        ? catObj.labelId
        : catObj.labelEn
      : isId
        ? trx.categoryBadgeId || trx.category
        : trx.categoryBadgeEn || trx.category;

    const paymentInfo = resolvePaymentMethodInfo(trx);
    const paymentLabel = isId ? paymentInfo.labelId : paymentInfo.labelEn;
    const typeLabel =
      trx.type === 'expense'
        ? isId
          ? 'Pengeluaran'
          : 'Expense'
        : isId
          ? 'Pemasukan'
          : 'Income';

    const statusLabel =
      trx.status === 'cancelled'
        ? isId
          ? 'Dibatalkan'
          : 'Voided'
        : trx.status === 'pending'
          ? isId
            ? 'Menunggu'
            : 'Pending'
          : isId
            ? 'Tercatat'
            : 'Recorded';

    const signedAmount = `${trx.type === 'expense' ? '-' : '+'}${formatRupiah(
      trx.amount,
      false,
    )}`;

    const noteParts = [trx.notes, trx.voidReason ? `Void: ${trx.voidReason}` : '']
      .filter(Boolean)
      .join(' | ');

    rows.push([
      trx.id,
      formatWibDateOnly(trx.transactionDate || trx.createdAt, lang),
      formatWibTimeOnly(trx.transactionDate || trx.createdAt),
      trx.outletName || OUTLET_CASHIER_SESSION.outletName,
      trx.cashierName || '-',
      typeLabel,
      categoryLabel,
      trx.description || '-',
      trx.receiptNumber || '-',
      trx.customerName || '-',
      paymentLabel,
      signedAmount,
      statusLabel,
      noteParts || '-',
    ]);
  }

  const csvContent = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayWib = getWibDateKey(new Date());
  const periodSlug = String(periodLabel || 'rekap')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filename = periodSlug
    ? `PumpkinutFood_Riwayat_Transaksi_${todayWib}_${periodSlug}.csv`
    : `PumpkinutFood_Riwayat_Transaksi_${todayWib}.csv`;

  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return {
    filename,
    exportedCount: transactions.length,
    endpoint: TRANSACTION_API_ENDPOINTS.EXPORT,
  };
}

export function getTransactionLedgerTotals() {
  const list = getRecentTransactions();
  let incomeTotal = 0;
  let expenseTotal = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const trx of list) {
    if (trx.isDemoSeed || trx.status === 'cancelled') continue;
    const amount = Math.max(0, Math.round(Number(trx.amount) || 0));
    if (trx.type === 'expense') {
      expenseTotal += amount;
      expenseCount += 1;
    } else {
      incomeTotal += amount;
      incomeCount += 1;
    }
  }

  return {
    incomeTotal,
    expenseTotal,
    incomeCount,
    expenseCount,
  };
}

export function getSharedNotifications() {
  const stored = readJsonStorage(SHARED_NOTIFICATIONS_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    writeJsonStorage(SHARED_NOTIFICATIONS_KEY, INITIAL_NOTIFICATIONS);
    return INITIAL_NOTIFICATIONS;
  }
  return stored;
}

export function addSharedNotification(notification) {
  const current = getSharedNotifications();
  const next = [notification, ...current].slice(0, 20);
  writeJsonStorage(SHARED_NOTIFICATIONS_KEY, next);
  return next;
}

export function markAllSharedNotificationsRead() {
  const next = getSharedNotifications().map((item) => ({
    ...item,
    unread: false,
  }));
  writeJsonStorage(SHARED_NOTIFICATIONS_KEY, next);
  return next;
}

export function markSharedNotificationRead(notifId) {
  const next = getSharedNotifications().map((item) =>
    item.id === notifId ? { ...item, unread: false } : item,
  );
  writeJsonStorage(SHARED_NOTIFICATIONS_KEY, next);
  return next;
}
