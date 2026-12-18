import { AUTH_SESSION_STORAGE_KEY } from '../context/authStore';
import { isSupabaseConfigured, supabase, translateErrorMessage } from '../lib/supabaseClient';
import { clearAllSwrCaches } from '../lib/swrCache';
import { resetWorkspaceCache } from '../lib/workspaceSync';

const REFRESH_BUFFER_SECONDS = 60;
const REDIRECT_SIGNOUT_TIMEOUT_MS = 1500;
const PUBLIC_AUTH_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/contact-admin',
]);

let isRedirectingToLogin = false;
let inFlightRefreshPromise = null;
let authStateCleanupFn = null;

/**
 * Registers AuthContext's state-reset callback so forceRedirectToLogin can
 * immediately clear React session/profile/permissions state prior to redirect.
 */
export function registerAuthSessionCleanup(fn) {
  authStateCleanupFn = typeof fn === 'function' ? fn : null;
  return () => {
    if (authStateCleanupFn === fn) {
      authStateCleanupFn = null;
    }
  };
}

function getErrorCandidates(error) {
  const list = [];
  if (error) list.push(error);
  if (error && typeof error === 'object' && error.cause) {
    list.push(error.cause);
  }
  return list;
}

/**
 * Identifies transient network, timeout, or server-busy failures that should
 * NOT trigger an automatic logout.
 */
export function isNetworkOrTransientError(error) {
  if (!error) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }

  for (const target of getErrorCandidates(error)) {
    const status = Number(target?.status ?? target?.statusCode ?? 0);
    const name = String(target?.name || '').trim();
    const message = String(
      typeof target === 'string'
        ? target
        : target?.message || target?.error_description || '',
    ).toLowerCase();
    const details = String(target?.details || '').toLowerCase();
    const combined = `${message} ${details}`;

    if (
      status === 408 ||
      status === 429 ||
      (status >= 500 && status <= 599)
    ) {
      return true;
    }

    if (
      name === 'AbortError' ||
      /\b(failed to fetch|networkerror|load failed|network request failed|err_network|err_internet_disconnected|econnrefused|etimedout|timeout|timed out|aborterror)\b/i.test(
        combined,
      )
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Returns true ONLY for errors that definitively prove the auth session/JWT
 * is expired, invalid, or revoked. Never classifies network issues, 5xx,
 * rate limits (429), timeouts (408), or ordinary RLS rejections (42501/403)
 * as an expired session.
 */
export function isSessionExpiredError(error) {
  if (!error) return false;

  for (const target of getErrorCandidates(error)) {
    const status = Number(target?.status ?? target?.statusCode ?? 0);
    const code = String(target?.code || '').trim();
    const codeLower = code.toLowerCase();
    const name = String(target?.name || '').trim();
    const message = String(
      typeof target === 'string'
        ? target
        : target?.message || target?.error_description || '',
    ).toLowerCase();
    const details = String(target?.details || '').toLowerCase();
    const combined = `${codeLower} ${message} ${details}`;

    // Explicit exclusions: never misclassify network, busy server, rate limit, timeout, or RLS 42501/403
    if (
      code === '42501' ||
      status === 403 ||
      status === 408 ||
      status === 429 ||
      (status >= 500 && status <= 599) ||
      name === 'AbortError'
    ) {
      continue;
    }

    if (
      /\b(failed to fetch|networkerror|load failed|network request failed|err_network|err_internet_disconnected|econnrefused|etimedout)\b/i.test(
        combined,
      )
    ) {
      continue;
    }

    if (
      status === 401 ||
      code === '401' ||
      code.toUpperCase() === 'PGRST301' ||
      codeLower === 'refresh_token_not_found' ||
      codeLower === 'refresh_token_already_used' ||
      codeLower === 'session_not_found' ||
      codeLower === 'bad_jwt'
    ) {
      return true;
    }

    if (
      /\b(jwt expired|invalid jwt|token is expired|invalid refresh token|auth session missing|authsessionmissingerror|refresh_token_not_found|refresh_token_already_used|session_not_found|bad_jwt|pgrst301)\b/i.test(
        combined,
      ) ||
      combined.includes('session from session_id claim in jwt does not exist') ||
      /sesi (?:login )?(?:anda )?(?:telah|sudah) berakhir/i.test(combined) ||
      /your (?:login )?session has expired/i.test(combined)
    ) {
      return true;
    }
  }

  return false;
}

export function isSessionLocallyExpired(session, bufferSeconds = REFRESH_BUFFER_SECONDS) {
  if (!session?.access_token || !session?.user) return true;
  const expiresAt = Number(session.expires_at || 0);
  if (!Number.isFinite(expiresAt) || expiresAt <= 0) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  return expiresAt - nowSec <= bufferSeconds;
}

/**
 * Validates the current Supabase Auth session and performs at most 1 refresh attempt
 * when the JWT is expired or near expiry.
 * Returns `true` if a valid session exists, `false` if session is dead/missing,
 * and throws if refresh fails strictly due to a temporary network/server outage.
 */
export async function validateOrRefreshSession() {
  if (!isSupabaseConfigured || !supabase) {
    return false;
  }

  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  const task = (async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      if (isSessionExpiredError(error)) return false;
      if (isNetworkOrTransientError(error)) throw error;
      return false;
    }

    const activeSession = data?.session;
    if (!activeSession?.access_token || !activeSession?.user) {
      return false;
    }

    if (!isSessionLocallyExpired(activeSession, REFRESH_BUFFER_SECONDS)) {
      return true;
    }

    const { data: refreshed, error: refreshError } =
      await supabase.auth.refreshSession();

    if (refreshError) {
      if (isSessionExpiredError(refreshError)) {
        return false;
      }
      if (isNetworkOrTransientError(refreshError)) {
        throw refreshError;
      }
      return false;
    }

    const nextSession = refreshed?.session;
    if (!nextSession?.access_token || !nextSession?.user) {
      return false;
    }

    return !isSessionLocallyExpired(nextSession, 0);
  })();

  inFlightRefreshPromise = task;
  try {
    return await task;
  } finally {
    if (inFlightRefreshPromise === task) {
      inFlightRefreshPromise = null;
    }
  }
}

/**
 * Clears auth/profile/workspace caches while strictly preserving theme
 * (`pumpkinut_theme` / `pumpkinut_theme_v1`) and language preferences.
 */
export function clearStoredAuthCaches() {
  clearAllSwrCaches();
  resetWorkspaceCache();

  if (typeof window === 'undefined') return;

  const cleanStorage = (storage) => {
    try {
      storage.removeItem(AUTH_SESSION_STORAGE_KEY);
      const keysToRemove = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key) continue;
        if (
          (key.startsWith('sb-') && key.includes('-auth-token')) ||
          key === 'supabase.auth.token'
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => storage.removeItem(k));
    } catch {
      // Ignore storage access errors in private mode.
    }
  };

  cleanStorage(window.localStorage);
  cleanStorage(window.sessionStorage);
}

export function isPublicAuthPath(pathname = '') {
  return PUBLIC_AUTH_PATHS.has(pathname);
}

/**
 * Stops realtime channels, clears local Supabase session & caches (without touching
 * Dark Mode/language preferences), resets React auth state, and redirects cleanly
 * to `/login?reason=session_expired` with a duplicate-redirect guard.
 */
export async function forceRedirectToLogin(reason = 'session_expired') {
  if (typeof window === 'undefined') return;
  if (isRedirectingToLogin) return;
  isRedirectingToLogin = true;

  const isManualLogout = reason === 'manual_logout' || !reason;
  const targetUrl = isManualLogout
    ? '/login'
    : `/login?reason=${encodeURIComponent(reason)}`;

  try {
    if (supabase) {
      try {
        supabase.removeAllChannels();
      } catch {
        // Ignore channel cleanup failures.
      }

      try {
        await Promise.race([
          supabase.auth.signOut({ scope: 'local' }),
          new Promise((resolve) =>
            window.setTimeout(resolve, REDIRECT_SIGNOUT_TIMEOUT_MS),
          ),
        ]);
      } catch {
        // Continue cleanup even if Supabase rejects stale token during signOut.
      }
    }

    clearStoredAuthCaches();
    if (authStateCleanupFn) {
      try {
        authStateCleanupFn();
      } catch {
        // Ignore state cleanup error during teardown.
      }
    }

    if (window.location.pathname === '/login') {
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (!isManualLogout && currentFull !== targetUrl) {
        window.history.replaceState(null, '', targetUrl);
      }
      isRedirectingToLogin = false;
      return;
    }

    window.location.replace(targetUrl);
  } catch {
    if (window.location.pathname !== '/login') {
      window.location.replace(targetUrl);
    } else {
      isRedirectingToLogin = false;
    }
  }
}

/**
 * Builds a clean user-facing error message for non-auth failures such as offline
 * or temporary server connectivity loss.
 */
export function getFriendlyPageErrorMessage(
  error,
  {
    lang = 'ID',
    fallback = 'Terjadi kendala saat memproses permintaan. Silakan coba beberapa saat lagi atau hubungi admin toko.',
  } = {},
) {
  if (isNetworkOrTransientError(error)) {
    return lang === 'EN'
      ? 'Connection issue. Please make sure your internet is active and try again.'
      : 'Koneksi sedang bermasalah. Pastikan internet aktif lalu coba lagi.';
  }

  return translateErrorMessage(error, { fallback });
}

/**
 * Shared handler for page-level retry buttons:
 * displays checking-session loading, validates/refreshes session before re-fetching,
 * forces redirect on expired session, and preserves user session on network errors.
 */
export async function retryWithSessionCheck({
  setRetrying,
  onValid,
  onError,
  lang = 'ID',
  fallbackError = 'Gagal memuat data.',
  context = 'Retry Action',
}) {
  if (typeof setRetrying === 'function') {
    setRetrying(true);
  }
  try {
    let valid = false;
    try {
      valid = await validateOrRefreshSession();
    } catch (sessionCheckErr) {
      if (isSessionExpiredError(sessionCheckErr)) {
        await forceRedirectToLogin('session_expired');
        return false;
      }
      if (typeof onError === 'function') {
        onError(
          getFriendlyPageErrorMessage(sessionCheckErr, {
            lang,
            fallback: fallbackError,
            context,
          }),
          sessionCheckErr,
        );
      }
      return false;
    }

    if (!valid) {
      await forceRedirectToLogin('session_expired');
      return false;
    }

    if (typeof onValid === 'function') {
      await onValid();
    }
    return true;
  } catch (err) {
    if (isSessionExpiredError(err)) {
      await forceRedirectToLogin('session_expired');
      return false;
    }
    if (typeof onError === 'function') {
      onError(
        getFriendlyPageErrorMessage(err, {
          lang,
          fallback: fallbackError,
          context,
        }),
        err,
      );
    }
    return false;
  } finally {
    if (typeof setRetrying === 'function') {
      setRetrying(false);
    }
  }
}
