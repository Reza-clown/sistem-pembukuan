import { formatSupabaseError, requireSupabaseClient } from '../lib/supabaseClient';
import {
  mapCustomerFromDb,
  mapCustomerToDb,
  mapTransactionFromDb,
  VALID_CUSTOMER_TYPES,
} from '../lib/supabaseMappers';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { getPeriodBounds, getTransactionTimestampMs } from '../utils/transactionFilters';

export const CUSTOMER_TYPES = VALID_CUSTOMER_TYPES;

export function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D+/g, '');
}

const CUSTOMER_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeCustomerEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidCustomerEmail(email) {
  const normalized = normalizeCustomerEmail(email);
  if (!normalized) return true;
  return CUSTOMER_EMAIL_REGEX.test(normalized);
}

export function matchesCustomerSearch(customer, rawQuery, { includeAddress = false } = {}) {
  if (!customer) return false;
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;

  const qDigits = normalizePhoneDigits(q);
  const nameMatch = String(customer.name || '').toLowerCase().includes(q);
  const emailMatch = String(customer.email || '').toLowerCase().includes(q);
  const phoneStr = String(customer.phone || '').toLowerCase();
  const phoneMatch =
    phoneStr.includes(q) ||
    (qDigits.length >= 2 && normalizePhoneDigits(customer.phone).includes(qDigits));
  const addressMatch =
    includeAddress && String(customer.address || '').toLowerCase().includes(q);

  return nameMatch || emailMatch || phoneMatch || addressMatch;
}

export function formatWhatsAppUrl(phone) {
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 8) return null;
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('8')
      ? `62${digits}`
      : digits;
  return `https://wa.me/${normalized}`;
}

export function getCustomerTypeBadgeMeta(customerType, lang = 'ID') {
  const isId = lang === 'ID';
  const normalized = String(customerType || 'Reguler').trim().toLowerCase();
  if (normalized === 'member') {
    return {
      type: 'Member',
      label: 'Member',
      badgeClass:
        'border-[var(--app-primary-border)] bg-[var(--app-primary-subtle)] text-[var(--app-primary-accent)]',
      posBadgeClass:
        'border-[var(--tx-primary-border)] bg-[var(--tx-primary-subtle)] text-[var(--tx-primary-accent)]',
    };
  }
  if (normalized === 'reseller') {
    return {
      type: 'Reseller',
      label: isId ? 'Reseller' : 'Reseller',
      badgeClass:
        'border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300',
      posBadgeClass:
        'border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300',
    };
  }
  return {
    type: 'Reguler',
    label: isId ? 'Reguler' : 'Regular',
    badgeClass:
      'border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
    posBadgeClass:
      'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] text-[var(--tx-text-secondary)]',
  };
}

export function getCustomers() {
  return Array.isArray(dbState.customers) ? dbState.customers : [];
}

function getFriendlyCustomerWriteError(error, lang = 'ID') {
  const isId = lang === 'ID';
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  if (
    msg.includes('customers_email_unique_idx') ||
    (code === '23505' && msg.includes('email'))
  ) {
    return isId
      ? 'Email ini sudah terdaftar untuk pelanggan lain.'
      : 'This email address is already registered to another customer.';
  }
  if (
    code === '23505' ||
    msg.includes('idx_customers_phone_unique') ||
    msg.includes('duplicate key')
  ) {
    return isId
      ? 'Nomor HP/WhatsApp ini sudah terdaftar untuk pelanggan lain.'
      : 'This phone/WhatsApp number is already registered to another customer.';
  }
  return formatSupabaseError(
    error,
    'Gagal menyimpan data pelanggan. Silakan coba beberapa saat lagi.',
    'Failed to save customer record. Please try again in a moment.',
  );
}

function validateAndPrepareCustomerInput(payload, { excludeId = null, lang = 'ID' } = {}) {
  const isId = lang === 'ID';
  const cleanName = String(payload?.name || '').trim();
  if (!cleanName) {
    throw new Error(isId ? 'Nama pelanggan wajib diisi.' : 'Customer name is required.');
  }

  const cleanPhone = String(payload?.phone || '').trim();
  const digits = normalizePhoneDigits(cleanPhone);
  if (cleanPhone && digits.length > 0 && digits.length < 7) {
    throw new Error(
      isId
        ? 'Nomor HP/WhatsApp minimal 7 digit angka.'
        : 'Phone/WhatsApp number must contain at least 7 digits.',
    );
  }

  const cleanEmail = normalizeCustomerEmail(payload?.email);
  if (cleanEmail && !isValidCustomerEmail(cleanEmail)) {
    throw new Error(
      isId
        ? 'Format email tidak valid. Contoh: contoh@email.com'
        : 'Invalid email format. Example: name@email.com',
    );
  }

  const allCustomers = getCustomers();
  if (digits) {
    const dupPhone = allCustomers.find(
      (c) => c.id !== excludeId && normalizePhoneDigits(c.phone) === digits,
    );
    if (dupPhone) {
      throw new Error(
        isId
          ? `Nomor HP/WhatsApp ini sudah terdaftar atas nama ${dupPhone.name}.`
          : `This phone number is already registered to ${dupPhone.name}.`,
      );
    }
  }

  if (cleanEmail) {
    const dupEmail = allCustomers.find(
      (c) => c.id !== excludeId && normalizeCustomerEmail(c.email) === cleanEmail,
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
    customerType: payload?.customerType || 'Reguler',
    address: payload?.address || '',
    notes: payload?.notes || '',
    isActive: payload?.isActive !== false,
  };
}

export async function fetchCustomers({ force = false } = {}) {
  if (!force && Array.isArray(dbState.customers) && dbState.customers.length > 0 && dbState.hydrated) {
    return dbState.customers;
  }
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal memuat daftar pelanggan. Silakan coba beberapa saat lagi.',
        'Failed to load customer list. Please try again in a moment.',
      ),
    );
  }

  const mapped = (data || []).map(mapCustomerFromDb);
  dbState.customers = mapped;
  emitDataSync('customers');
  return mapped;
}

export async function createCustomer(payload, lang = 'ID') {
  const prepared = validateAndPrepareCustomerInput(payload, { lang });
  const client = requireSupabaseClient();
  const dbRow = mapCustomerToDb(prepared);

  const { data, error } = await client
    .from('customers')
    .insert(dbRow)
    .select('*')
    .single();

  if (error) {
    throw new Error(getFriendlyCustomerWriteError(error, lang));
  }

  const mapped = mapCustomerFromDb(data);
  dbState.customers = [
    mapped,
    ...getCustomers().filter((item) => item.id !== mapped.id),
  ];
  emitDataSync('customers');
  return mapped;
}

export async function updateCustomer(customerId, payload, lang = 'ID') {
  const isId = lang === 'ID';
  if (!customerId) {
    throw new Error(isId ? 'ID pelanggan tidak valid.' : 'Invalid customer ID.');
  }
  const prepared = validateAndPrepareCustomerInput(payload, {
    excludeId: customerId,
    lang,
  });

  const client = requireSupabaseClient();
  const dbRow = mapCustomerToDb(prepared);

  const { data, error } = await client
    .from('customers')
    .update(dbRow)
    .eq('id', customerId)
    .select('*')
    .single();

  if (error) {
    throw new Error(getFriendlyCustomerWriteError(error, lang));
  }

  const mapped = mapCustomerFromDb(data);
  dbState.customers = getCustomers().map((item) =>
    item.id === customerId ? mapped : item,
  );
  emitDataSync('customers');
  return mapped;
}

export async function deleteCustomer(customerId, lang = 'ID') {
  const isId = lang === 'ID';
  if (!customerId) {
    throw new Error(isId ? 'ID pelanggan tidak valid.' : 'Invalid customer ID.');
  }

  const client = requireSupabaseClient();
  const { error } = await client.from('customers').delete().eq('id', customerId);

  if (error) {
    throw new Error(
      formatSupabaseError(
        error,
        'Gagal menghapus pelanggan. Hanya Owner yang dapat menghapus data pelanggan.',
        'Failed to delete customer. Only the Owner can delete customers.',
      ),
    );
  }

  dbState.customers = getCustomers().filter((item) => item.id !== customerId);
  dbState.transactions = (dbState.transactions || []).map((trx) =>
    trx.customerId === customerId ? { ...trx, customerId: null } : trx,
  );
  dbState.draftTransactions = (dbState.draftTransactions || []).map((trx) =>
    trx.customerId === customerId ? { ...trx, customerId: null } : trx,
  );
  emitDataSync('customers');
  emitDataSync('transactions');
  return true;
}

export async function fetchCompletedIncomeTransactions({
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
      .eq('type', 'income')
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
          'Gagal memuat transaksi pelanggan dari database.',
          'Failed to load customer transactions from database.',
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

export function computeCustomerDirectoryStats(customers = [], transactions = []) {
  const now = new Date();
  const monthBounds = getPeriodBounds('this_month', '', '', now);

  const byCustomerId = new Map();
  const ensureBucket = (custId) => {
    if (!byCustomerId.has(custId)) {
      byCustomerId.set(custId, {
        customerId: custId,
        completedCount: 0,
        totalSpend: 0,
        averageBasket: 0,
        lastTransactionAt: null,
        lastTransactionMs: 0,
        periodCompletedCount: 0,
        transactions: [],
      });
    }
    return byCustomerId.get(custId);
  };

  let registeredTransactionsCount = 0;
  const activeMonthCustomerIds = new Set();

  for (const trx of transactions) {
    if (!trx || trx.type !== 'income' || trx.status !== 'completed' || trx.isDemoSeed) {
      continue;
    }
    if (!trx.customerId) continue;

    registeredTransactionsCount += 1;
    const bucket = ensureBucket(trx.customerId);
    const amount = Math.max(0, Math.round(Number(trx.totalAmount ?? trx.amount) || 0));
    const tsMs = getTransactionTimestampMs(trx);

    bucket.completedCount += 1;
    bucket.totalSpend += amount;
    bucket.transactions.push(trx);

    if (tsMs >= bucket.lastTransactionMs) {
      bucket.lastTransactionMs = tsMs;
      bucket.lastTransactionAt = trx.transactionDate || trx.createdAt || null;
    }

    if (
      Number.isFinite(monthBounds.startMs) &&
      Number.isFinite(monthBounds.endMs) &&
      tsMs >= monthBounds.startMs &&
      tsMs <= monthBounds.endMs
    ) {
      bucket.periodCompletedCount += 1;
      activeMonthCustomerIds.add(trx.customerId);
    }
  }

  for (const bucket of byCustomerId.values()) {
    bucket.averageBasket =
      bucket.completedCount > 0
        ? Math.round(bucket.totalSpend / bucket.completedCount)
        : 0;
    bucket.transactions.sort(
      (a, b) => getTransactionTimestampMs(b) - getTransactionTimestampMs(a),
    );
  }

  let topCustomer = null;
  for (const customer of customers) {
    if (!customer || customer.isActive === false) continue;
    const stat = byCustomerId.get(customer.id);
    if (!stat || stat.completedCount === 0) continue;
    if (
      !topCustomer ||
      stat.totalSpend > topCustomer.totalSpend ||
      (stat.totalSpend === topCustomer.totalSpend &&
        stat.completedCount > topCustomer.completedCount)
    ) {
      topCustomer = {
        ...customer,
        totalSpend: stat.totalSpend,
        completedCount: stat.completedCount,
      };
    }
  }

  return {
    byCustomerId,
    kpis: {
      totalCustomers: customers.filter((c) => c && c.isActive !== false).length,
      activeCustomersThisMonth: activeMonthCustomerIds.size,
      registeredTransactionsCount,
      topCustomer,
    },
  };
}

export function computeCustomerReportAnalytics(
  transactions = [],
  customers = [],
  { period = 'this_month', customStartDate = '', customEndDate = '' } = {},
) {
  const bounds = getPeriodBounds(period, customStartDate, customEndDate, new Date());
  const customerById = new Map(customers.map((c) => [c.id, c]));

  let registeredRevenue = 0;
  let registeredCount = 0;
  let walkInRevenue = 0;
  let walkInCount = 0;

  const leaderboardMap = new Map();

  for (const trx of transactions) {
    if (!trx || trx.type !== 'income' || trx.status !== 'completed' || trx.isDemoSeed) {
      continue;
    }

    if (period !== 'all' && Number.isFinite(bounds.startMs) && Number.isFinite(bounds.endMs)) {
      const tsMs = getTransactionTimestampMs(trx);
      if (tsMs < bounds.startMs || tsMs > bounds.endMs) {
        continue;
      }
    }

    const amount = Math.max(0, Math.round(Number(trx.totalAmount ?? trx.amount) || 0));
    if (trx.customerId) {
      registeredRevenue += amount;
      registeredCount += 1;

      const custRecord = customerById.get(trx.customerId);
      const existing = leaderboardMap.get(trx.customerId) || {
        customerId: trx.customerId,
        name: custRecord?.name || trx.customerName || 'Pelanggan Terdaftar',
        phone: custRecord?.phone || '',
        email: custRecord?.email || '',
        customerType: custRecord?.customerType || 'Reguler',
        totalSpend: 0,
        transactionsCount: 0,
        averageBasket: 0,
        lastTransactionAt: null,
        lastTransactionMs: 0,
      };

      existing.totalSpend += amount;
      existing.transactionsCount += 1;
      const tsMs = getTransactionTimestampMs(trx);
      if (tsMs >= existing.lastTransactionMs) {
        existing.lastTransactionMs = tsMs;
        existing.lastTransactionAt = trx.transactionDate || trx.createdAt || null;
      }
      leaderboardMap.set(trx.customerId, existing);
    } else {
      walkInRevenue += amount;
      walkInCount += 1;
    }
  }

  const totalRevenue = registeredRevenue + walkInRevenue;
  const totalCount = registeredCount + walkInCount;

  const topCustomers = Array.from(leaderboardMap.values())
    .map((entry) => ({
      ...entry,
      averageBasket:
        entry.transactionsCount > 0
          ? Math.round(entry.totalSpend / entry.transactionsCount)
          : 0,
      revenueSharePct:
        totalRevenue > 0
          ? Math.round((entry.totalSpend / totalRevenue) * 1000) / 10
          : 0,
    }))
    .sort(
      (a, b) =>
        b.totalSpend - a.totalSpend ||
        b.transactionsCount - a.transactionsCount ||
        b.lastTransactionMs - a.lastTransactionMs,
    )
    .slice(0, 5);

  return {
    totalRevenue,
    totalCount,
    registered: {
      revenue: registeredRevenue,
      transactionsCount: registeredCount,
      shareRevenuePct:
        totalRevenue > 0 ? Math.round((registeredRevenue / totalRevenue) * 1000) / 10 : 0,
      shareCountPct:
        totalCount > 0 ? Math.round((registeredCount / totalCount) * 1000) / 10 : 0,
      averageBasket:
        registeredCount > 0 ? Math.round(registeredRevenue / registeredCount) : 0,
    },
    walkIn: {
      revenue: walkInRevenue,
      transactionsCount: walkInCount,
      shareRevenuePct:
        totalRevenue > 0 ? Math.round((walkInRevenue / totalRevenue) * 1000) / 10 : 0,
      shareCountPct:
        totalCount > 0 ? Math.round((walkInCount / totalCount) * 1000) / 10 : 0,
      averageBasket: walkInCount > 0 ? Math.round(walkInRevenue / walkInCount) : 0,
    },
    topCustomers,
  };
}
