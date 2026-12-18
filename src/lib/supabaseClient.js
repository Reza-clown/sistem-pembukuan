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

const loggedErrorCache = new WeakSet();
const recentErrorMessages = new Map();

export function logSupabaseError(context, error) {
  if (!error) return;
  if (!import.meta.env?.DEV) return;

  if (typeof error === 'object') {
    if (loggedErrorCache.has(error)) return;
    loggedErrorCache.add(error);
  }

  const code = error?.code ?? null;
  const status = error?.status ?? null;
  const message = error?.message ?? String(error);
  const fingerprint = `${context || 'Supabase'}|${code ?? ''}|${status ?? ''}|${message}`;
  const now = Date.now();
  const lastLoggedAt = recentErrorMessages.get(fingerprint);
  if (lastLoggedAt && now - lastLoggedAt < 500) {
    return;
  }
  recentErrorMessages.set(fingerprint, now);
  if (recentErrorMessages.size > 50) {
    const oldestKey = recentErrorMessages.keys().next().value;
    if (oldestKey) recentErrorMessages.delete(oldestKey);
  }

  console.error(`[${context || 'Supabase'}]`, {
    code,
    status,
    message,
    details: error?.details ?? null,
    hint: error?.hint ?? null,
  });
}

/**
 * Centralized error translator & logger.
 * Ensures UI alerts/toasts always show clear, actionable Indonesian messages
 * while preserving full structured Supabase error details in console.error.
 */
export function translateErrorMessage(
  error,
  {
    fallback = 'Gagal memproses permintaan. Silakan coba beberapa saat lagi.',
    context = '',
  } = {},
) {
  if (error) {
    logSupabaseError(context || 'Supabase', error);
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
  const rawDetails = String(error?.details || '').trim();
  const combined = `${rawName} ${rawMessage} ${rawDetails} ${code}`.toLowerCase();

  // 1. JavaScript Runtime Errors
  if (
    isJsRuntimeError ||
    /\b(is not defined|is not a function|cannot read propert|cannot set propert|reading '|setting '|typeerror|referenceerror|syntaxerror|rangeerror)\b/i.test(
      combined,
    )
  ) {
    return 'Terjadi kendala pada aplikasi saat memproses data. Muat ulang halaman lalu coba lagi.';
  }

  // 2. Session / Auth Expired (strictly exclude 42501/403, 408, 429, 5xx, network errors)
  const numericStatus = Number(error?.status ?? error?.statusCode ?? 0);
  const codeUpper = code.toUpperCase();
  const codeLower = code.toLowerCase();
  const isNetworkBlocked =
    rawName === 'AbortError' ||
    /\b(failed to fetch|networkerror|load failed|network request failed|err_network|err_internet_disconnected|econnrefused|etimedout)\b/i.test(
      combined,
    );

  if (
    !isNetworkBlocked &&
    code !== '42501' &&
    numericStatus !== 403 &&
    numericStatus !== 408 &&
    numericStatus !== 429 &&
    !(numericStatus >= 500 && numericStatus <= 599) &&
    (numericStatus === 401 ||
      code === '401' ||
      codeUpper === 'PGRST301' ||
      codeLower === 'refresh_token_not_found' ||
      codeLower === 'refresh_token_already_used' ||
      codeLower === 'session_not_found' ||
      codeLower === 'bad_jwt' ||
      /\b(jwt expired|invalid jwt|token is expired|invalid refresh token|auth session missing|authsessionmissingerror|refresh_token_not_found|refresh_token_already_used|session_not_found|bad_jwt|pgrst301)\b/i.test(
        combined,
      ) ||
      combined.includes('session from session_id claim in jwt does not exist'))
  ) {
    return 'Sesi login sudah berakhir. Silakan masuk kembali.';
  }

  // 3. Missing column / stale PostgREST schema cache
  if (
    code === 'PGRST204' ||
    code === '42703' ||
    /could not find the ['"].+['"] column|column .+ does not exist|schema cache/i.test(
      combined,
    )
  ) {
    const colMatch = rawMessage.match(/column\s+["']?([a-zA-Z0-9_.]+)["']?/i) ||
      rawMessage.match(/find the ['"]([^'"]+)['"] column/i);
    const colInfo = colMatch?.[1] ? ` (${colMatch[1]})` : '';
    return `Skema database belum sinkron${colInfo}. Jalankan migrasi SQL terbaru di Supabase lalu muat ulang aplikasi.`;
  }

  // 4. Permission / RLS Supabase
  if (
    code === '42501' ||
    code === '403' ||
    /\b(row-level security|permission denied|insufficient_privilege|forbidden|unauthorized|not allowed)\b/i.test(
      combined,
    )
  ) {
    return 'Akses ditolak oleh kebijakan keamanan database (RLS). Pastikan peran akun memiliki izin yang sesuai.';
  }

  // 5. CHECK constraint violation
  if (
    code === '23514' ||
    /\b(violates check constraint|check constraint)\b/i.test(combined)
  ) {
    return 'Data yang dikirim tidak sesuai aturan validasi database (constraint). Periksa metode pembayaran atau kanal transaksi.';
  }

  // 6. Invalid input syntax (UUID / numeric)
  if (
    code === '22P02' ||
    /\b(invalid input syntax)\b/i.test(combined)
  ) {
    return 'Format data ID atau angka tidak valid saat dikirim ke database.';
  }

  // 7. Connection / Network / Timeout
  if (
    rawName === 'AbortError' ||
    /\b(failed to fetch|networkerror|load failed|network request failed|err_network|err_internet_disconnected|econnrefused|etimedout|timeout|timed out|aborterror)\b/i.test(
      combined,
    )
  ) {
    return 'Koneksi internet bermasalah atau terlalu lambat. Periksa jaringan lalu coba lagi.';
  }

  // 8. Database Duplicate / Foreign Key Relation
  if (
    code === '23505' ||
    /\b(duplicate key|unique constraint|already exists)\b/i.test(combined)
  ) {
    return 'Data sudah tercatat di database (nomor nota atau kode duplikat).';
  }
  if (
    code === '23503' ||
    /\b(foreign key|violates foreign key)\b/i.test(combined)
  ) {
    return 'Referensi data (produk, pelanggan, atau akun) tidak ditemukan atau masih terhubung dengan transaksi lain.';
  }

  // 9. Specific Stock & Transaction patterns
  if (/insufficient stock|out of stock|not enough stock/i.test(combined)) {
    return 'Stok produk tidak mencukupi untuk menyelesaikan transaksi ini.';
  }

  // 10. Keep clean Indonesian messages intact; replace raw English/technical errors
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
    logSupabaseError('Supabase', error);
    const code = String(error.code || '');
    const codeUpper = code.toUpperCase();
    const codeLower = code.toLowerCase();
    const numericStatus = Number(error?.status ?? error?.statusCode ?? 0);
    const message = String(error.message || '');
    const messageLower = message.toLowerCase();
    if (
      code !== '42501' &&
      numericStatus !== 403 &&
      numericStatus !== 408 &&
      numericStatus !== 429 &&
      !(numericStatus >= 500 && numericStatus <= 599) &&
      !/Failed to fetch|NetworkError/i.test(message) &&
      (numericStatus === 401 ||
        code === '401' ||
        codeUpper === 'PGRST301' ||
        codeLower === 'refresh_token_not_found' ||
        codeLower === 'refresh_token_already_used' ||
        codeLower === 'session_not_found' ||
        codeLower === 'bad_jwt' ||
        /\b(jwt expired|invalid jwt|token is expired|invalid refresh token|auth session missing|authsessionmissingerror|pgrst301|bad_jwt)\b/i.test(
          messageLower,
        ) ||
        messageLower.includes('session from session_id claim in jwt does not exist'))
    ) {
      return 'Your login session has expired. Please sign in again.';
    }
    if (code === 'PGRST204' || code === '42703' || /does not exist|schema cache/i.test(message)) {
      return 'Database schema is out of sync (missing column). Run the latest SQL migration in Supabase.';
    }
    if (code === '42501' || /row-level security|permission denied/i.test(message)) {
      return 'Access denied by database security policy (RLS).';
    }
    if (code === '23514' || /check constraint/i.test(message)) {
      return 'Submitted value violates a database validation constraint.';
    }
    if (code === '23505' || /duplicate key/i.test(message)) {
      return 'Duplicate record detected in database.';
    }
    if (code === '23503' || /foreign key/i.test(message)) {
      return 'Cannot save or delete record because a referenced record is missing or still linked.';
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
