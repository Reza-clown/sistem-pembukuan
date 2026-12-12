import { formatSupabaseError, requireSupabaseClient } from '../lib/supabaseClient';
import {
  mapSellerFromDb,
  mapSellerToDb,
  mapTransactionFromDb,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { getPeriodBounds, getTransactionTimestampMs } from '../utils/transactionFilters';
import {
  formatWhatsAppUrl,
  isValidCustomerEmail,
  normalizeCustomerEmail,
  normalizePhoneDigits,
} from './customerService';

export { formatWhatsAppUrl, isValidCustomerEmail, normalizeCustomerEmail, normalizePhoneDigits };

export function getSellers() {
  return Array.isArray(dbState.sellers) ? dbState.sellers : [];
}

export function matchesSellerSearch(seller, rawQuery) {
  if (!seller) return false;
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;

  const qDigits = normalizePhoneDigits(q);
  const nameMatch = String(seller.name || '').toLowerCase().includes(q);
  const emailMatch = String(seller.email || '').toLowerCase().includes(q);
  const notesMatch = String(seller.notes || '').toLowerCase().includes(q);
  const phoneStr = String(seller.phone || '').toLowerCase();
  const phoneMatch =
    phoneStr.includes(q) ||
    (qDigits.length >= 2 && normalizePhoneDigits(seller.phone).includes(qDigits));

  return nameMatch || emailMatch || phoneMatch || notesMatch;
}

function getFriendlySellerWriteError(error, lang = 'ID') {
  const isId = lang === 'ID';
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  if (
    msg.includes('sellers_email_unique_idx') ||
    (code === '23505' && msg.includes('email'))
  ) {
    return isId
      ? 'Email ini sudah terdaftar pada seller lain.'
      : 'This email address is already registered to another seller.';
  }
  if (code === '23505' || msg.includes('idx_sellers_phone_unique')) {
    return isId
      ? 'Nomor HP / WhatsApp ini sudah terdaftar pada seller lain.'
      : 'This phone / WhatsApp number is already registered to another seller.';
  }
  return formatSupabaseError(
    error,
    'Gagal menyimpan data seller ke database.',
    'Failed to save seller record to database.',
  );
}

export function validateAndPrepareSellerInput(
  payload,
  { excludeId = null, lang = 'ID' } = {},
) {
  const isId = lang === 'ID';
  const cleanName = String(payload?.name || '').trim();
  const cleanPhone = String(payload?.phone || '').trim();
  const cleanEmail = normalizeCustomerEmail(payload?.email);
  const cleanDigits = normalizePhoneDigits(cleanPhone);

  if (!cleanName) {
    throw new Error(
      isId ? 'Nama seller wajib diisi.' : 'Seller name is required.',
    );
  }
  if (cleanPhone && cleanDigits.length < 8) {
    throw new Error(
      isId
        ? 'Nomor HP / WhatsApp minimal 8 digit.'
        : 'Phone / WhatsApp number must be at least 8 digits.',
    );
  }
  if (cleanEmail && !isValidCustomerEmail(cleanEmail)) {
    throw new Error(
      isId
        ? 'Format email tidak valid. Contoh: seller@email.com'
        : 'Invalid email format. Example: seller@email.com',
    );
  }

  const allSellers = getSellers();
  if (cleanDigits) {
    const dupPhone = allSellers.find(
      (s) => s.id !== excludeId && normalizePhoneDigits(s.phone) === cleanDigits,
    );
    if (dupPhone) {
      throw new Error(
        isId
          ? `Nomor WA ini sudah terdaftar atas nama ${dupPhone.name}.`
          : `This WhatsApp number is already registered to ${dupPhone.name}.`,
      );
    }
  }

  if (cleanEmail) {
    const dupEmail = allSellers.find(
      (s) => s.id !== excludeId && normalizeCustomerEmail(s.email) === cleanEmail,
    );
    if (dupEmail) {
      throw new Error(
        isId
          ? `Email ini sudah terdaftar atas nama ${dupEmail.name}.`
          : `This email address is already registered to ${dupEmail.name}.`,
      );
    }
  }

  return {
    name: cleanName,
    phone: cleanPhone,
    email: cleanEmail,
    address: String(payload?.address || '').trim(),
    notes: String(payload?.notes || '').trim(),
    isActive: payload?.isActive !== false,
  };
}

export async function fetchSellers({ force = false } = {}) {
  if (
    !force &&
    Array.isArray(dbState.sellers) &&
    dbState.sellers.length > 0 &&
    dbState.hydrated
  ) {
    return dbState.sellers;
  }
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('sellers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat daftar seller dari Supabase.',
        'Failed to load seller list from Supabase.',
      ),
    );
  }

  const mapped = (data || []).map(mapSellerFromDb);
  dbState.sellers = mapped;
  emitDataSync('sellers');
  return mapped;
}

export async function createSeller(payload, lang = 'ID') {
  const prepared = validateAndPrepareSellerInput(payload, { lang });
  const client = requireSupabaseClient();
  const dbRow = mapSellerToDb(prepared);

  const { data, error } = await client
    .from('sellers')
    .insert(dbRow)
    .select('*')
    .single();

  if (error) {
    throw new Error(getFriendlySellerWriteError(error, lang));
  }

  const mapped = mapSellerFromDb(data);
  dbState.sellers = [
    mapped,
    ...getSellers().filter((item) => item.id !== mapped.id),
  ];
  emitDataSync('sellers');
  return mapped;
}

export async function updateSeller(sellerId, payload, lang = 'ID') {
  const isId = lang === 'ID';
  if (!sellerId) {
    throw new Error(isId ? 'ID seller tidak valid.' : 'Invalid seller ID.');
  }
  const prepared = validateAndPrepareSellerInput(payload, {
    excludeId: sellerId,
    lang,
  });

  const client = requireSupabaseClient();
  const dbRow = mapSellerToDb(prepared);

  const { data, error } = await client
    .from('sellers')
    .update(dbRow)
    .eq('id', sellerId)
    .select('*')
    .single();

  if (error) {
    throw new Error(getFriendlySellerWriteError(error, lang));
  }

  const mapped = mapSellerFromDb(data);
  dbState.sellers = getSellers().map((item) =>
    item.id === sellerId ? mapped : item,
  );
  emitDataSync('sellers');
  return mapped;
}

export async function deleteSeller(sellerId, lang = 'ID') {
  const isId = lang === 'ID';
  if (!sellerId) {
    throw new Error(isId ? 'ID seller tidak valid.' : 'Invalid seller ID.');
  }

  const client = requireSupabaseClient();
  const { error } = await client.from('sellers').delete().eq('id', sellerId);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menghapus seller. Hanya Owner yang dapat menghapus data seller.',
        'Failed to delete seller. Only the Owner can delete sellers.',
      ),
    );
  }

  dbState.sellers = getSellers().filter((item) => item.id !== sellerId);
  dbState.transactions = (dbState.transactions || []).map((trx) =>
    trx.sellerId === sellerId ? { ...trx, sellerId: null } : trx,
  );
  dbState.draftTransactions = (dbState.draftTransactions || []).map((trx) =>
    trx.sellerId === sellerId ? { ...trx, sellerId: null } : trx,
  );
  emitDataSync('sellers');
  emitDataSync('transactions');
  return true;
}

export async function fetchCompletedExpenseTransactions({
  period = 'all',
  customStartDate = '',
  customEndDate = '',
} = {}) {
  const client = requireSupabaseClient();
  const bounds = getPeriodBounds(period, customStartDate, customEndDate, new Date());

  const rows = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    let query = client
      .from('transactions')
      .select('*')
      .eq('type', 'expense')
      .eq('status', 'completed')
      .eq('is_demo_seed', false)
      .order('transaction_date', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (period !== 'all' && Number.isFinite(bounds.startMs) && Number.isFinite(bounds.endMs)) {
      query = query
        .gte('transaction_date', new Date(bounds.startMs).toISOString())
        .lte('transaction_date', new Date(bounds.endMs).toISOString());
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(
        formatSupabaseError(
          error,
          'Gagal memuat riwayat pengeluaran seller dari database.',
          'Failed to load seller expense transactions from database.',
        ),
      );
    }

    const batch = Array.isArray(data) ? data : [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return rows.map(mapTransactionFromDb);
}

export function computeSellerDirectoryStats(
  sellers = [],
  transactions = [],
  { period = 'all', customStartDate = '', customEndDate = '' } = {},
) {
  const bounds = getPeriodBounds(period, customStartDate, customEndDate, new Date());
  const bySellerId = new Map();

  const ensureBucket = (sellerId) => {
    if (!bySellerId.has(sellerId)) {
      bySellerId.set(sellerId, {
        sellerId,
        completedCount: 0,
        totalSpend: 0,
        lastTransactionAt: null,
        lastTransactionMs: 0,
        transactions: [],
      });
    }
    return bySellerId.get(sellerId);
  };

  let totalSellerSpend = 0;
  let totalSellerTransactionsCount = 0;
  const activeSellerIds = new Set();

  for (const trx of transactions) {
    if (!trx || trx.type !== 'expense' || trx.status !== 'completed' || trx.isDemoSeed) {
      continue;
    }

    const tsMs = getTransactionTimestampMs(trx);
    if (
      period !== 'all' &&
      Number.isFinite(bounds.startMs) &&
      Number.isFinite(bounds.endMs) &&
      (tsMs < bounds.startMs || tsMs > bounds.endMs)
    ) {
      continue;
    }

    if (!trx.sellerId) continue;

    const amount = Math.max(0, Math.round(Number(trx.totalAmount ?? trx.amount) || 0));
    const bucket = ensureBucket(trx.sellerId);

    bucket.completedCount += 1;
    bucket.totalSpend += amount;
    bucket.transactions.push(trx);
    totalSellerSpend += amount;
    totalSellerTransactionsCount += 1;
    activeSellerIds.add(trx.sellerId);

    if (tsMs >= bucket.lastTransactionMs) {
      bucket.lastTransactionMs = tsMs;
      bucket.lastTransactionAt = trx.transactionDate || trx.createdAt || null;
    }
  }

  for (const bucket of bySellerId.values()) {
    bucket.transactions.sort(
      (a, b) => getTransactionTimestampMs(b) - getTransactionTimestampMs(a),
    );
  }

  let topSeller = null;
  for (const seller of sellers) {
    if (!seller || seller.isActive === false) continue;
    const stat = bySellerId.get(seller.id);
    if (!stat || stat.completedCount === 0) continue;
    if (
      !topSeller ||
      stat.totalSpend > topSeller.totalSpend ||
      (stat.totalSpend === topSeller.totalSpend &&
        stat.completedCount > topSeller.completedCount)
    ) {
      topSeller = {
        ...seller,
        totalSpend: stat.totalSpend,
        completedCount: stat.completedCount,
      };
    }
  }

  return {
    bySellerId,
    kpis: {
      totalSellers: sellers.filter((s) => s && s.isActive !== false).length,
      activeSellersInPeriod: activeSellerIds.size,
      totalSellerSpend,
      totalSellerTransactionsCount,
      topSeller,
    },
  };
}
