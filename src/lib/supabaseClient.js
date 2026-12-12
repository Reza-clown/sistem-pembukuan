import { createClient } from '@supabase/supabase-js';

const rawUrl =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SUPABASE_URL
    : '';
const rawAnonKey =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SUPABASE_ANON_KEY
    : '';

const supabaseUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';
const supabaseAnonKey = typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '';

const hasValidUrl = /^https?:\/\/.+/i.test(supabaseUrl);
const hasAnonKey = supabaseAnonKey.length > 0;

export const isSupabaseConfigured = hasValidUrl && hasAnonKey;

if (!isSupabaseConfigured) {
  const missingVars = [];
  if (!hasValidUrl) missingVars.push('VITE_SUPABASE_URL');
  if (!hasAnonKey) missingVars.push('VITE_SUPABASE_ANON_KEY');

  console.error(
    `[Supabase] Konfigurasi environment belum lengkap (${missingVars.join(', ')}). ` +
      'Salin .env.example ke .env di root proyek lalu isi URL dan Anon Key dari Supabase Dashboard (Project Settings > API), kemudian restart Vite dev server.',
  );
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabaseConfigErrorMessage(lang = 'ID') {
  return lang === 'EN'
    ? 'Supabase is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    : 'Koneksi Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env lalu muat ulang aplikasi.';
}

export function requireSupabaseClient(lang = 'ID') {
  if (!supabase) {
    throw new Error(getSupabaseConfigErrorMessage(lang));
  }
  return supabase;
}

/**
 * Centralized error translator & logger.
 * Ensures UI alerts/toasts always show friendly Indonesian messages
 * while preserving raw technical details in console.error for debugging.
 */
export function translateErrorMessage(
  error,
  {
    fallback = 'Gagal memproses permintaan. Silakan coba beberapa saat lagi.',
    context = '',
  } = {},
) {
  if (context && error) {
    console.error(`[${context}]`, error);
  }

  if (!error) return fallback;

  const isJsRuntimeError =
    error instanceof TypeError ||
    error instanceof ReferenceError ||
    error instanceof SyntaxError ||
    error instanceof RangeError;

  const code = String(error?.code || error?.status || '').trim();
  const rawName = String(error?.name || '').trim();
  const rawMessage = String(
    typeof error === 'string'
      ? error
      : error?.message || error?.error_description || '',
  ).trim();
  const combined = `${rawName} ${rawMessage} ${code}`.toLowerCase();

  // 1. JavaScript Runtime Errors
  if (
    isJsRuntimeError ||
    /\b(is not defined|is not a function|cannot read propert|cannot set propert|reading '|setting '|typeerror|referenceerror|syntaxerror|rangeerror)\b/i.test(
      combined,
    )
  ) {
    if (!context) {
      console.error('[AppRuntimeError]', error);
    }
    return 'Terjadi kendala pada sistem saat memproses data. Silakan muat ulang halaman lalu coba lagi.';
  }

  // 2. Session / Auth Expired
  if (
    code === '401' ||
    /\b(jwt expired|invalid refresh token|refresh token not found|authsessionmissingerror|session_not_found|session missing|token.*expired|not authenticated)\b/i.test(
      combined,
    )
  ) {
    return 'Sesi login sudah berakhir. Silakan masuk kembali.';
  }

  // 3. Permission / RLS Supabase
  if (
    code === '42501' ||
    code === '403' ||
    /\b(row-level security|permission denied|insufficient_privilege|forbidden|unauthorized|not allowed)\b/i.test(
      combined,
    )
  ) {
    return 'Anda tidak memiliki izin untuk melakukan tindakan ini.';
  }

  // 4. Connection / Network / Timeout
  if (
    rawName === 'AbortError' ||
    /\b(failed to fetch|networkerror|load failed|network request failed|err_network|err_internet_disconnected|econnrefused|etimedout|timeout|timed out|aborterror)\b/i.test(
      combined,
    )
  ) {
    return 'Koneksi internet bermasalah atau terlalu lambat. Periksa jaringan lalu coba lagi.';
  }

  // 5. Database Duplicate / Foreign Key Relation
  if (
    code === '23505' ||
    code === '23503' ||
    /\b(duplicate key|unique constraint|already exists|foreign key|violates foreign key)\b/i.test(
      combined,
    )
  ) {
    return 'Data sudah ada atau masih terhubung dengan transaksi lain.';
  }

  // 6. Specific Stock & Transaction patterns
  if (/insufficient stock|out of stock|not enough stock/i.test(combined)) {
    return 'Stok produk tidak mencukupi untuk menyelesaikan transaksi ini.';
  }

  // 7. Keep clean Indonesian messages intact; replace raw English/technical errors
  if (rawMessage) {
    const looksTechnicalOrEnglish =
      /\b(failed to|cannot |unable to |invalid |unexpected |exception|pgrst|postgrest|postgres|supabase|sqlstate|syntax error|column |relation |function |constraint |null value|undefined|stack|http \d{3}|status \d{3}|internal server error|bad request|not found|fetch)\b/i.test(
        rawMessage,
      ) ||
      (/\b(the |this |that |with |from |into |must |please |error )\b/i.test(
        rawMessage,
      ) &&
        !/\b(yang|tidak|gagal|silakan|berhasil|harus|wajib|pilih|stok|pelanggan|transaksi)\b/i.test(
          rawMessage,
        ));

    if (!looksTechnicalOrEnglish && rawMessage.length <= 260) {
      return rawMessage;
    }
  }

  return fallback;
}

export function formatSupabaseError(
  error,
  fallbackId = 'Terjadi kesalahan saat mengakses database.',
  fallbackEn = 'A database request error occurred.',
  lang = 'ID',
) {
  if (!error) return lang === 'EN' ? fallbackEn : fallbackId;
  if (lang === 'EN') {
    const code = error.code || '';
    const message = String(error.message || '');
    if (code === '42501' || /row-level security|permission denied/i.test(message)) {
      return 'Access denied by database security policy (RLS).';
    }
    if (code === '23505' || /duplicate key/i.test(message)) {
      return 'Duplicate record detected in database.';
    }
    if (code === '23503' || /foreign key/i.test(message)) {
      return 'Cannot modify or delete record because it is referenced by other data.';
    }
    if (/Failed to fetch|NetworkError|fetch/i.test(message)) {
      return 'Unable to reach Supabase server. Check your internet connection.';
    }
    return message || fallbackEn;
  }

  return translateErrorMessage(error, {
    fallback: fallbackId,
    context: 'Supabase',
  });
}
