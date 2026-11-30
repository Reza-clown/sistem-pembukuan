import {
  NON_CASH_ACCOUNTS,
  OUTLET_CASHIER_SESSION,
  TRANSACTION_CATEGORIES,
} from '../constants/transactionData';
import {
  formatSupabaseError,
  requireSupabaseClient,
  supabase,
} from '../lib/supabaseClient';
import {
  mapTransactionFromDb,
  mapTransactionToDb,
} from '../lib/supabaseMappers';
import {
  dbState,
  emitDataSync,
  persistNotificationToDb,
} from '../lib/workspaceSync';
import { formatRupiah } from '../utils/currency';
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
import {
  calculateTransactionTaxBreakdown,
  resolveOutletTaxSettings,
} from '../utils/taxCalculations';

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

function sortByNewest(items) {
  return [...items].sort((a, b) => {
    const dateA = new Date(a.transactionDate || a.createdAt || 0).getTime();
    const dateB = new Date(b.transactionDate || b.createdAt || 0).getTime();
    if (dateB !== dateA) return dateB - dateA;
    return String(b.id).localeCompare(String(a.id));
  });
}

export function getCustomCategories() {
  const list = Array.isArray(dbState.transactionCategories)
    ? dbState.transactionCategories
    : [];
  return {
    income: list.filter((c) => c.type === 'income'),
    expense: list.filter((c) => c.type === 'expense'),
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
    type,
    labelId: cleanIdLabel,
    labelEn: cleanEnLabel || cleanIdLabel,
    badgeId: cleanIdLabel.split(' ').slice(0, 2).join(' '),
    badgeEn: cleanEnLabel.split(' ').slice(0, 2).join(' '),
    icon: type === 'income' ? 'Tag' : 'Receipt',
    isCustom: true,
  };

  dbState.transactionCategories = [...(dbState.transactionCategories || []), newCategory];
  emitDataSync('transactionCategories');

  if (supabase) {
    void supabase.from('transaction_categories').upsert({
      id: newCategory.id,
      type,
      label_id: newCategory.labelId,
      label_en: newCategory.labelEn,
      badge_id: newCategory.badgeId,
      badge_en: newCategory.badgeEn,
      icon: newCategory.icon,
      is_custom: true,
    });
  }

  return newCategory;
}

export function getRecentTransactions() {
  const list = Array.isArray(dbState.transactions) ? dbState.transactions : [];
  return sortByNewest(list);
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
  const client = requireSupabaseClient();
  const params = buildTransactionQueryParams(filters);

  const [trxRes, catRes] = await Promise.all([
    client.from('transactions').select('*').order('transaction_date', { ascending: false }).limit(500),
    client.from('transaction_categories').select('*').order('created_at', { ascending: true }),
  ]);

  const err = trxRes.error || catRes.error;
  if (err) {
    throw new Error(
      formatSupabaseError(
        err,
        'Gagal memuat daftar transaksi dari database Supabase.',
        'Failed to load transactions from Supabase database.',
      ),
    );
  }

  dbState.transactions = sortByNewest((trxRes.data || []).map(mapTransactionFromDb));
  dbState.transactionCategories = (catRes.data || []).map((row) => ({
    id: row.id,
    type: row.type,
    labelId: row.label_id,
    labelEn: row.label_en,
    badgeId: row.badge_id,
    badgeEn: row.badge_en,
    icon: row.icon || 'Tag',
    isCustom: row.is_custom !== false,
  }));
  emitDataSync('transactions');

  return {
    sourceMode: 'supabase',
    endpoint: TRANSACTION_API_ENDPOINTS.LIST_TRANSACTIONS,
    params,
    transactions: getRecentTransactions(),
    lastSyncedAt: toWibIsoString(),
  };
}

export async function createTransaction(payload) {
  const client = requireSupabaseClient();
  const currentList = getRecentTransactions();
  const trimmedReceipt = String(payload.receiptNumber ?? '').trim();

  if (trimmedReceipt) {
    const duplicate = currentList.some(
      (trx) =>
        trx.receiptNumber &&
        trx.receiptNumber.toLowerCase() === trimmedReceipt.toLowerCase(),
    );
    if (duplicate) {
      throw new Error(
        `Nomor nota "${trimmedReceipt}" sudah tercatat di toko ini.`,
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

  const liveSettings = dbState.storeSettings;
  const liveCashierName =
    dbState.profile?.full_name ||
    liveSettings?.owner?.name ||
    OUTLET_CASHIER_SESSION.cashierName;
  const liveCashierId =
    dbState.profile?.staff_id || OUTLET_CASHIER_SESSION.cashierId;

  const baseNumericAmount = Math.max(0, Math.round(Number(payload.amount) || 0));
  const resolvedTaxCfg = resolveOutletTaxSettings(liveSettings, dbState.taxConfig);
  const taxSnapshot =
    payload.type === 'income'
      ? calculateTransactionTaxBreakdown({
          baseAmount: baseNumericAmount,
          isTaxable: payload.isTaxable !== false,
          ...resolvedTaxCfg,
        })
      : {
          isTaxable: false,
          subtotalAmount: baseNumericAmount,
          serviceChargeAmount: 0,
          taxAmount: 0,
          totalAmount: baseNumericAmount,
          taxRateApplied: 0,
          taxSchemeApplied: 'NON_PAJAK',
          taxPriceMode: resolvedTaxCfg.taxPriceMode || 'exclusive',
        };

  const draft = {
    id: txId,
    userId: dbState.activeUserId || null,
    cashierId: liveCashierId,
    cashierName: liveCashierName,
    type: payload.type,
    category: payload.category,
    categoryBadgeId: selectedCat?.badgeId || payload.category,
    categoryBadgeEn: selectedCat?.badgeEn || payload.category,
    amount: taxSnapshot.totalAmount,
    isTaxable: taxSnapshot.isTaxable,
    subtotalAmount: taxSnapshot.subtotalAmount,
    taxSchemeApplied: taxSnapshot.taxSchemeApplied,
    taxRateApplied: taxSnapshot.taxRateApplied,
    taxPriceMode: taxSnapshot.taxPriceMode,
    taxAmount: taxSnapshot.taxAmount,
    serviceChargeAmount: taxSnapshot.serviceChargeAmount,
    totalAmount: taxSnapshot.totalAmount,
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

  const { data, error } = await client
    .from('transactions')
    .insert(mapTransactionToDb(draft))
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menyimpan transaksi baru ke database.',
        'Failed to save new transaction to database.',
      ),
    );
  }

  let created = mapTransactionFromDb(data);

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
      if (!inventoryDeduction?.skipped && inventoryDeduction?.inventoryConsumed) {
        const { data: updatedRow } = await client
          .from('transactions')
          .update({ inventory_consumed: inventoryDeduction.inventoryConsumed })
          .eq('id', created.id)
          .select('*')
          .single();
        if (updatedRow) {
          created = mapTransactionFromDb(updatedRow);
        }
      }
    } catch {
      // Preserve saved ledger entry even if optional inventory deduction fails.
    }
  }

  const nextList = sortByNewest([created, ...currentList]);
  dbState.transactions = nextList;
  emitDataSync('transactions');

  // Notifikasi "Transaksi Tercatat" / "Menunggu Verifikasi" dipicu otomatis oleh trigger PostgreSQL store_notifications.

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
  actor = dbState.profile?.full_name || OUTLET_CASHIER_SESSION.cashierName,
) {
  const client = requireSupabaseClient();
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

  const draft = {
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
    updatedBy: actor,
    auditTrail: [auditEntry, ...existingTrail],
  };

  const dbRow = mapTransactionToDb(draft);
  delete dbRow.id;

  const { data, error } = await client
    .from('transactions')
    .update(dbRow)
    .eq('id', trxId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memperbarui data transaksi di database.',
        'Failed to update transaction in database.',
      ),
    );
  }

  const updated = mapTransactionFromDb(data);
  const nextList = sortByNewest(
    currentList.map((item) => (item.id === trxId ? updated : item)),
  );
  dbState.transactions = nextList;
  emitDataSync('transactions');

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
  actor = dbState.profile?.full_name || OUTLET_CASHIER_SESSION.cashierName,
) {
  const client = requireSupabaseClient();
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

  const nextConsumed = target.inventoryConsumed
    ? { ...target.inventoryConsumed, reversed: true, reversedAt: nowIso }
    : target.inventoryConsumed;

  const { data, error } = await client
    .from('transactions')
    .update({
      status: 'cancelled',
      void_reason: cleanReason,
      voided_by: actor,
      voided_at: nowIso,
      updated_by: actor,
      audit_trail: [auditEntry, ...existingTrail],
      inventory_consumed: nextConsumed || null,
    })
    .eq('id', trxId)
    .select('*')
    .single();

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal membatalkan transaksi (Void) di database.',
        'Failed to void transaction in database.',
      ),
    );
  }

  const updated = mapTransactionFromDb(data);
  const nextList = sortByNewest(
    currentList.map((item) => (item.id === trxId ? updated : item)),
  );
  dbState.transactions = nextList;
  emitDataSync('transactions');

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
  return Array.isArray(dbState.notifications) ? dbState.notifications : [];
}

function inferNotificationRoute(notification = {}) {
  if (notification.targetRoute) return notification.targetRoute;
  const text = `${notification.title || notification.titleId || ''} ${notification.id || ''}`.toLowerCase();
  if (text.includes('trx') || text.includes('transaksi') || text.includes('opname')) {
    return '/riwayat-transaksi';
  }
  if (text.includes('stok') || text.includes('po') || text.includes('menu') || text.includes('supplier')) {
    return '/menu-inventaris';
  }
  if (text.includes('pajak') || text.includes('tax') || text.includes('jurnal') || text.includes('keuangan')) {
    return '/laporan-keuangan';
  }
  if (text.includes('staf') || text.includes('insentif') || text.includes('shift')) {
    return '/mitra-gerai-staf';
  }
  if (text.includes('ulasan') || text.includes('komplain') || text.includes('webhook')) {
    return '/ulasan-kepuasan';
  }
  if (text.includes('tiket') || text.includes('bantuan')) {
    return '/pusat-bantuan';
  }
  return null;
}

export function addSharedNotification(notification) {
  if (!notification) return getSharedNotifications();
  const normalized = {
    ...notification,
    title: notification.title || notification.titleId || 'Notifikasi Toko',
    message: notification.message || notification.descId || '',
    targetRoute: inferNotificationRoute(notification),
    type:
      notification.type === 'warning' || notification.type === 'error'
        ? 'stock'
        : notification.type === 'success'
          ? 'transaction'
          : notification.type || 'system',
    unread: true,
    isRead: false,
    createdAt: notification.createdAt || new Date().toISOString(),
  };
  void persistNotificationToDb(normalized);
  return getSharedNotifications();
}

export function markAllSharedNotificationsRead() {
  const readAt = new Date().toISOString();
  const next = getSharedNotifications().map((item) => ({
    ...item,
    isRead: true,
    unread: false,
    readAt: item.readAt || readAt,
  }));
  dbState.notifications = next;
  emitDataSync('notifications');

  if (supabase && dbState.activeUserId) {
    void supabase
      .from('store_notifications')
      .update({ is_read: true, read_at: readAt })
      .eq('is_read', false);
  }
  return next;
}

export function markSharedNotificationRead(notifId) {
  const readAt = new Date().toISOString();
  const next = getSharedNotifications().map((item) =>
    item.id === notifId ? { ...item, isRead: true, unread: false, readAt } : item,
  );
  dbState.notifications = next;
  emitDataSync('notifications');

  if (supabase && dbState.activeUserId && notifId) {
    void supabase
      .from('store_notifications')
      .update({ is_read: true, read_at: readAt })
      .eq('id', notifId);
  }
  return next;
}
