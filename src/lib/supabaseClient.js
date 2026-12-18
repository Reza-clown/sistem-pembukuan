import { createClient } from '@supabase/supabase-js';
import { FRIENDLY_MESSAGES, getFriendlyErrorMessage } from '../utils/errorMessages';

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
    ? FRIENDLY_MESSAGES.EN.configMissing
    : FRIENDLY_MESSAGES.ID.configMissing;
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
    stack: error?.stack ?? null,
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
    fallback = FRIENDLY_MESSAGES.ID.genericFallback,
    context = '',
  } = {},
) {
  if (error) {
    logSupabaseError(context || 'Supabase', error);
  }

  return getFriendlyErrorMessage(error, {
    lang: 'ID',
    fallback,
  });
}

export function formatSupabaseError(
  error,
  fallbackId = FRIENDLY_MESSAGES.ID.genericFallback,
  fallbackEn = FRIENDLY_MESSAGES.EN.genericFallback,
  lang = 'ID',
) {
  if (error) {
    logSupabaseError('Supabase', error);
  }
  if (!error) return lang === 'EN' ? fallbackEn : fallbackId;

  return getFriendlyErrorMessage(error, {
    lang: lang === 'EN' ? 'EN' : 'ID',
    fallback: lang === 'EN' ? fallbackEn : fallbackId,
  });
}
