import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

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

export function formatSupabaseError(
  error,
  fallbackId = 'Terjadi kesalahan saat mengakses database.',
  fallbackEn = 'A database request error occurred.',
  lang = 'ID',
) {
  if (!error) return lang === 'EN' ? fallbackEn : fallbackId;
  const code = error.code || '';
  const message = String(error.message || '');

  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    return lang === 'EN'
      ? 'Access denied by database security policy (RLS).'
      : 'Akses ditolak oleh kebijakan keamanan database (RLS). Pastikan Anda login dengan akun yang memiliki izin.';
  }
  if (code === '23505' || /duplicate key/i.test(message)) {
    return lang === 'EN'
      ? 'Duplicate record detected in database.'
      : 'Data duplikat terdeteksi di database (kode/ID/email sudah terdaftar).';
  }
  if (code === '23503' || /foreign key/i.test(message)) {
    return lang === 'EN'
      ? 'Cannot modify or delete record because it is referenced by other data.'
      : 'Data tidak dapat diubah atau dihapus karena masih terhubung dengan data lain.';
  }
  if (/Failed to fetch|NetworkError|fetch/i.test(message)) {
    return lang === 'EN'
      ? 'Unable to reach Supabase server. Check your internet connection and VITE_SUPABASE_URL.'
      : 'Tidak dapat terhubung ke server Supabase. Periksa koneksi internet dan VITE_SUPABASE_URL.';
  }

  return message || (lang === 'EN' ? fallbackEn : fallbackId);
}
