// Smart Summary: sends one month of transactions to the FastAPI service (ai/api/main.py, POST /summary),
// which computes the numbers and asks Gemini to describe them. Contract: docs/API_CONTRACT.md section 5.
import { supabase } from '../lib/supabaseClient';
import { mapTransactionFromDb } from '../lib/supabaseMappers';
import { dbState } from '../lib/workspaceSync';
import { getWibDateKey } from '../utils/transactionValidation';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TIMEOUT_MS = 30_000;

const CLIENT_MESSAGES = {
  API_NOT_CONFIGURED: 'Alamat API belum diatur (VITE_API_URL di .env).',
  API_UNREACHABLE: 'Server AI tidak bisa dihubungi. Pastikan API berjalan lalu coba lagi.',
  API_TIMEOUT: 'Server AI terlalu lama merespons. Coba lagi.',
  DATA_FETCH_FAILED: 'Data transaksi gagal diambil dari database. Coba lagi.',
};

export class SummaryError extends Error {
  constructor(code, message, metrics = null) {
    super(message || CLIENT_MESSAGES[code] || code);
    this.code = code;
    this.metrics = metrics;
  }
}

async function fetchMonthTransactions(period) {
  const [year, month] = period.split('-').map(Number);
  // WIB month boundaries (UTC+7, no DST)
  const start = new Date(Date.UTC(year, month - 1, 1, -7));
  const end = new Date(Date.UTC(year, month, 1, -7));

  if (!supabase) {
    return (dbState.transactions || []).filter((t) => {
      const ms = new Date(t.transactionDate).getTime();
      return ms >= start.getTime() && ms < end.getTime() && !t.isDemoSeed;
    });
  }
  // Same filter as the financial reports: real bookings only, no demo seed, no cancelled.
  const { data, error } = await supabase
    .from('transactions')
    .select('type, status, category, product_name, qty, amount, channel, menu_items, transaction_date, is_demo_seed')
    .eq('is_demo_seed', false)
    .neq('status', 'cancelled')
    .gte('transaction_date', start.toISOString())
    .lt('transaction_date', end.toISOString());
  if (error) throw new SummaryError('DATA_FETCH_FAILED');
  return (data || []).map(mapTransactionFromDb);
}

function toApiTransaction(trx) {
  const isIncome = trx.type === 'income';
  // shortcut: a multi-item sale is credited to its first product; split per line if the POS starts mixing products often
  const lineQty = trx.menuItems?.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
  return {
    date: getWibDateKey(trx.transactionDate),
    type: isIncome ? 'income' : 'expense',
    category: trx.category || (isIncome ? 'Penjualan' : 'Lain-lain'),
    product: isIncome ? trx.productName || trx.menuItems?.[0]?.productName || null : null,
    qty: isIncome ? lineQty || trx.qty || null : null,
    amount: Math.max(0, Number(trx.amount) || 0),
    channel: isIncome ? trx.channel || null : null,
  };
}

/** Resolves { period, summary, model, metrics }; rejects with SummaryError (code, message, metrics). */
export async function fetchSmartSummary(period) {
  if (!API_URL) throw new SummaryError('API_NOT_CONFIGURED');

  let transactions;
  try {
    transactions = (await fetchMonthTransactions(period)).map(toApiTransaction);
  } catch (err) {
    throw err instanceof SummaryError ? err : new SummaryError('DATA_FETCH_FAILED');
  }

  // The API checks this token with Supabase before spending Gemini quota.
  const accessToken = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null;

  let res;
  try {
    res = await fetch(`${API_URL}/summary`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ period, transactions }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new SummaryError(err?.name === 'TimeoutError' ? 'API_TIMEOUT' : 'API_UNREACHABLE');
  }

  const body = await res.json().catch(() => null);
  if (!res.ok || !body) {
    throw new SummaryError(body?.error?.code || 'API_UNREACHABLE', body?.error?.message, body?.metrics || null);
  }
  return body;
}
