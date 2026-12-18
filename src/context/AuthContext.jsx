import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearStoredAuthCaches,
  forceRedirectToLogin,
  isNetworkOrTransientError,
  isPublicAuthPath,
  isSessionExpiredError,
  isSessionLocallyExpired,
  registerAuthSessionCleanup,
  validateOrRefreshSession,
} from '../utils/authSession';
import { clearAllSwrCaches } from '../lib/swrCache';
import { AUTH_SESSION_STORAGE_KEY, AuthContext } from './authStore';
import {
  formatSupabaseError,
  getSupabaseConfigErrorMessage,
  isSupabaseConfigured,
  logSupabaseError,
  supabase,
  translateErrorMessage,
} from '../lib/supabaseClient';
import {
  DATA_SYNC_EVENT,
  dbState,
  emitDataSync,
  hydrateWorkspaceData,
  resetWorkspaceCache,
} from '../lib/workspaceSync';
import {
  mapRoleFromDb,
  mapStoreSettingsFromDb,
} from '../lib/supabaseMappers';
import {
  computeEffectivePermissions,
  normalizeRoleKey,
} from '../constants/permissions';
import {
  formatDisplayNameFromEmail,
  resolveActiveUserIdentity,
} from '../utils/userIdentity';
import { mergeWithBrowserThemePreference } from './themeStore';
import {
  readAuthContextCache,
  writeAuthContextCache,
} from '../lib/swrCache';
import {
  fetchDashboardAnalytics,
  fetchLatestDashboardTransactions,
} from '../services/dashboardService';
import { getDefaultChartModeForPeriod } from '../constants/dashboardData';

function arePermissionMapsEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (Boolean(a[key]) !== Boolean(b[key])) return false;
  }
  return true;
}

function normalizeAuthError(error) {
  if (error) {
    logSupabaseError('Supabase Auth', error);
  }

  const code = String(error?.code || '').trim().toLowerCase();
  const msg = String(error?.message || '').toLowerCase();

  if (
    code === 'invalid_credentials' ||
    msg.includes('invalid login credentials') ||
    msg.includes('invalid_credentials')
  ) {
    return {
      messageId: 'Email atau kata sandi yang Anda masukkan tidak cocok.',
      messageEn: 'The email or password you entered does not match.',
    };
  }

  if (
    code === 'email_address_invalid' ||
    code === 'invalid_email' ||
    /email address .* is invalid|unable to validate email address/i.test(msg)
  ) {
    return {
      messageId:
        'Alamat email tidak valid atau ditolak server. Gunakan email aktif (untuk Gmail, minimal 6 karakter sebelum @gmail.com).',
      messageEn:
        'Email address is invalid or rejected by the server. Use an active email (for Gmail, at least 6 characters before @gmail.com).',
    };
  }

  if (
    code === 'email_address_not_authorized' ||
    msg.includes('email address not authorized')
  ) {
    return {
      messageId:
        'Server email bawaan belum mengizinkan pengiriman ke alamat ini. Nonaktifkan Confirm Email di Supabase atau atur Custom SMTP.',
      messageEn:
        'The built-in email service cannot send to this address. Disable Confirm Email in Supabase or configure Custom SMTP.',
    };
  }

  if (
    code === 'over_email_send_rate_limit' ||
    msg.includes('email rate limit exceeded')
  ) {
    return {
      messageId:
        'Batas kirim email konfirmasi tercapai. Tunggu beberapa saat atau nonaktifkan Confirm Email di Supabase.',
      messageEn:
        'Confirmation email rate limit reached. Wait a moment or disable Confirm Email in Supabase.',
    };
  }

  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    msg.includes('user already registered') ||
    msg.includes('already been registered') ||
    msg.includes('email already exists')
  ) {
    return {
      messageId: 'Email ini sudah terdaftar. Silakan masuk melalui halaman Login.',
      messageEn: 'This email is already registered. Please sign in from the Login page.',
    };
  }

  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return {
      messageId:
        'Email belum dikonfirmasi. Cek kotak masuk atau aktifkan akun dari Dashboard Supabase.',
      messageEn:
        'Email is not confirmed yet. Check your inbox or confirm the account in Supabase Dashboard.',
    };
  }

  if (
    code === 'signup_disabled' ||
    code === 'email_provider_disabled' ||
    msg.includes('signups not allowed') ||
    msg.includes('signup is disabled')
  ) {
    return {
      messageId: 'Pendaftaran akun sedang dinonaktifkan di pengaturan Supabase Auth.',
      messageEn: 'Account registration is currently disabled in Supabase Auth settings.',
    };
  }

  if (
    code === 'weak_password' ||
    msg.includes('password should be at least') ||
    msg.includes('weak password')
  ) {
    return {
      messageId:
        'Kata sandi terlalu lemah. Gunakan minimal 6–8 karakter kombinasi huruf dan angka.',
      messageEn:
        'Password is too weak. Use at least 6–8 characters combining letters and numbers.',
    };
  }

  if (
    code === 'over_request_rate_limit' ||
    msg.includes('too many requests') ||
    msg.includes('rate limit')
  ) {
    return {
      messageId: 'Terlalu banyak percobaan. Silakan tunggu beberapa menit lalu coba lagi.',
      messageEn: 'Too many attempts. Please wait a few minutes and try again.',
    };
  }

  return {
    messageId: formatSupabaseError(
      error,
      'Gagal melakukan autentikasi ke server Supabase.',
      'Failed to authenticate with Supabase server.',
      'ID',
    ),
    messageEn: formatSupabaseError(
      error,
      'Gagal melakukan autentikasi ke server Supabase.',
      'Failed to authenticate with Supabase server.',
      'EN',
    ),
  };
}

function withAuthTimeout(promise, ms, label) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`Timeout saat ${label} (${Math.round(ms / 1000)} detik).`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== null) clearTimeout(timerId);
  });
}

export function AuthProvider({ children }) {
  const [supabaseSession, setSupabaseSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [storeSettings, setStoreSettings] = useState(null);
  const [roleInfo, setRoleInfo] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [rbacRevision, setRbacRevision] = useState(0);
  const [isAuthLoading, setIsAuthLoading] = useState(Boolean(isSupabaseConfigured && supabase));
  const [isHydrating, setIsHydrating] = useState(false);
  const [authError, setAuthError] = useState('');
  const activeAuthUserIdRef = useRef(null);
  const isSigningInRef = useRef(false);
  const manualSignOutRef = useRef(false);
  const contextLoadRef = useRef({ userId: null, promise: null });
  const mountedRef = useRef(true);

  const clearAuthAndWorkspaceState = useCallback(() => {
    activeAuthUserIdRef.current = null;
    contextLoadRef.current = { userId: null, promise: null };
    setSupabaseSession(null);
    setProfile(null);
    setStoreSettings(null);
    setRoleInfo(null);
    setPermissions(null);
    setRbacRevision(0);
    clearAllSwrCaches();
    resetWorkspaceCache();
    try {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  useEffect(() => registerAuthSessionCleanup(clearAuthAndWorkspaceState), [
    clearAuthAndWorkspaceState,
  ]);

  const runWorkspaceHydration = useCallback(async (userId, { force = false } = {}) => {
    if (mountedRef.current) {
      setIsHydrating(true);
    }
    try {
      await hydrateWorkspaceData({
        force,
        userId,
      });
    } catch (hydrateErr) {
      if (isSessionExpiredError(hydrateErr)) {
        void forceRedirectToLogin('session_expired');
        return;
      }
      if (mountedRef.current) {
        setAuthError(
          translateErrorMessage(hydrateErr, {
            fallback: 'Gagal memuat sebagian data toko.',
            context: 'AuthContext Hydration',
          }),
        );
      }
    } finally {
      if (mountedRef.current) {
        setIsHydrating(false);
      }
    }
  }, []);

  const loadUserContextAndWorkspace = useCallback(
    async (
      authSession,
      { commitSession = true, awaitHydration = false, forceHydrate = false } = {},
    ) => {
      if (!authSession?.user || !supabase) {
        clearAuthAndWorkspaceState();
        return { ok: false, reason: 'no_session' };
      }

      let authUser = authSession.user;
      const previousUserId = dbState.activeUserId;
      const isUserSwitch = Boolean(previousUserId && previousUserId !== authUser.id);
      if (isUserSwitch) {
        resetWorkspaceCache();
      }

      if (
        contextLoadRef.current.promise &&
        contextLoadRef.current.userId === authUser.id &&
        !forceHydrate &&
        !isUserSwitch
      ) {
        const existingResult = await contextLoadRef.current.promise;
        if (existingResult?.ok && commitSession && mountedRef.current) {
          setSupabaseSession(authSession);
        }
        return existingResult;
      }

      const task = (async () => {
        if (commitSession) {
          activeAuthUserIdRef.current = authUser.id;
          setSupabaseSession(authSession);
        }
        setAuthError('');

        // Parallelize critical initial load (profile, roles, store_settings, dashboard RPC, 10 recent transactions)
        const initialChartMode = getDefaultChartModeForPeriod('year_2026');
        const [
          profileRes,
          rolesRes,
          storeSettingsRes,
        ] = await withAuthTimeout(
          Promise.all([
            supabase
              .from('profiles')
              .select('*')
              .eq('id', authUser.id)
              .maybeSingle(),
            supabase.from('roles').select('*'),
            supabase
              .from('store_settings')
              .select('*')
              .eq('id', 1)
              .maybeSingle(),
            fetchDashboardAnalytics({
              period: 'year_2026',
              chartMode: initialChartMode,
            }).catch(() => null),
            fetchLatestDashboardTransactions(10).catch(() => null),
          ]),
          8000,
          'memuat profil, hak akses, dan ringkasan toko',
        );

        let profileRow = profileRes?.data || null;
        if (profileRes?.error) {
          throw profileRes.error;
        }

        const resolvedRoleId = normalizeRoleKey(
          profileRow?.role_id || authUser.user_metadata?.role_id || 'cashier',
        );

        const derivedFullName =
          String(authUser.user_metadata?.full_name || authUser.user_metadata?.name || '').trim() ||
          formatDisplayNameFromEmail(authUser.email) ||
          'Pengguna';

        if (!profileRow) {
          const { data: createdProfile } = await withAuthTimeout(
            supabase
              .from('profiles')
              .upsert(
                {
                  id: authUser.id,
                  full_name: derivedFullName,
                  email: authUser.email || null,
                  role_id: resolvedRoleId,
                  status: 'active',
                  is_active: true,
                  last_login_at: new Date().toISOString(),
                },
                { onConflict: 'id' },
              )
              .select('*')
              .maybeSingle(),
            8000,
            'membuat profil pengguna',
          );

          if (createdProfile) {
            profileRow = createdProfile;
          }
        } else {
          const normalizedAuthEmail = String(authUser.email || '').trim().toLowerCase();
          const profilePatch = {};
          if (normalizedAuthEmail && String(profileRow.email || '').trim().toLowerCase() !== normalizedAuthEmail) {
            profilePatch.email = normalizedAuthEmail;
          }
          if (!String(profileRow.full_name || '').trim()) {
            profilePatch.full_name = derivedFullName;
          }
          if (Object.keys(profilePatch).length > 0) {
            void supabase
              .from('profiles')
              .update(profilePatch)
              .eq('id', authUser.id);
          }
        }

        // Check active status
        const isAccountInactive =
          profileRow?.is_active === false || profileRow?.status === 'inactive';

        if (isAccountInactive) {
          await supabase.auth.signOut();
          clearAuthAndWorkspaceState();
          setAuthError('Akun Anda berstatus nonaktif. Hubungi Owner untuk mengaktifkan kembali.');
          return { ok: false, reason: 'inactive' };
        }

        // Update real-time last_login_at on PostgreSQL (non-blocking)
        const nowIso = new Date().toISOString();
        if (profileRow) {
          profileRow = { ...profileRow, last_login_at: nowIso };
        }
        supabase
          .from('profiles')
          .update({ last_login_at: nowIso })
          .eq('id', authUser.id)
          .then(() => {})
          .catch(() => {});

        const allRoleRows = Array.isArray(rolesRes?.data) ? rolesRes.data : [];
        const roleRow =
          allRoleRows.find((r) => r.id === resolvedRoleId) || null;
        const storeSettingsRow = storeSettingsRes?.data || null;

        const mappedRole = mapRoleFromDb(roleRow);
        const mappedSettings = mergeWithBrowserThemePreference(
          mapStoreSettingsFromDb(storeSettingsRow),
        );

        const effectivePerms = computeEffectivePermissions({
          roleId: resolvedRoleId,
          roleMatrix: roleRow?.capabilities ? { [resolvedRoleId]: roleRow.capabilities } : null,
          customPermissions: profileRow?.custom_permissions,
        });

        const finalProfile = profileRow || {
          id: authUser.id,
          full_name: derivedFullName,
          email: authUser.email,
          role_id: resolvedRoleId,
          status: 'active',
          is_active: true,
          last_login_at: nowIso,
        };

        dbState.activeUserId = authUser.id;
        dbState.activeUserEmail = authUser.email || finalProfile.email || null;
        dbState.profile = finalProfile;
        dbState.activeRole = mappedRole;
        if (mappedSettings) {
          dbState.storeSettings = mappedSettings;
        }

        activeAuthUserIdRef.current = authUser.id;
        setSupabaseSession(authSession);
        setProfile(finalProfile);
        setStoreSettings(mappedSettings);
        setRoleInfo(mappedRole);
        setPermissions(effectivePerms);

        writeAuthContextCache({
          userId: authUser.id,
          profile: finalProfile,
          roleInfo: mappedRole,
          storeSettings: mappedSettings,
          permissions: effectivePerms,
        });

        const hydrationPromise = runWorkspaceHydration(authUser.id, {
          force: forceHydrate || isUserSwitch,
        });

        if (awaitHydration) {
          await hydrationPromise;
        }

        return {
          ok: true,
          profile: finalProfile,
          storeSettings: mappedSettings,
          role: mappedRole,
          permissions: effectivePerms,
        };
      })();

      contextLoadRef.current = { userId: authUser.id, promise: task };
      try {
        return await task;
      } finally {
        if (contextLoadRef.current.promise === task) {
          contextLoadRef.current = { userId: null, promise: null };
        }
      }
    },
    [clearAuthAndWorkspaceState, runWorkspaceHydration],
  );

  useEffect(() => {
    mountedRef.current = true;
    try {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
      // ignore storage cleanup errors
    }

    if (!isSupabaseConfigured || !supabase) {
      return undefined;
    }

    let isMounted = true;

    const initSession = async () => {
      try {
        const { data, error } = await withAuthTimeout(
          supabase.auth.getSession(),
          8000,
          'memeriksa sesi login',
        );
        if (!isMounted) return;
        if (error) {
          if (isSessionExpiredError(error)) {
            await forceRedirectToLogin('session_expired');
            return;
          }
          setAuthError(normalizeAuthError(error).messageId);
          return;
        }

        if (!data?.session?.user || !data?.session?.access_token) {
          clearAuthAndWorkspaceState();
          return;
        }

        let activeSession = data.session;
        if (isSessionLocallyExpired(activeSession, 60)) {
          try {
            const refreshedValid = await validateOrRefreshSession();
            if (!isMounted) return;
            if (!refreshedValid) {
              await forceRedirectToLogin('session_expired');
              return;
            }
            const { data: latest } = await supabase.auth.getSession();
            if (!isMounted) return;
            if (!latest?.session?.user || !latest?.session?.access_token) {
              await forceRedirectToLogin('session_expired');
              return;
            }
            activeSession = latest.session;
          } catch (refreshErr) {
            if (!isMounted) return;
            if (!isNetworkOrTransientError(refreshErr)) {
              await forceRedirectToLogin('session_expired');
              return;
            }
          }
        }

        const sessionUser = activeSession.user;
        activeAuthUserIdRef.current = sessionUser.id;
        setSupabaseSession(activeSession);

        // Stale-While-Revalidate instant restore from localStorage cache
        const cachedAuth = readAuthContextCache(sessionUser.id);
        if (cachedAuth?.permissions) {
          const cachedSettings = mergeWithBrowserThemePreference(
            cachedAuth.storeSettings || null,
          );
          dbState.activeUserId = sessionUser.id;
          dbState.activeUserEmail =
            sessionUser.email || cachedAuth.profile?.email || null;
          dbState.profile = cachedAuth.profile || null;
          dbState.activeRole = cachedAuth.roleInfo || null;
          if (cachedSettings) {
            dbState.storeSettings = cachedSettings;
          }
          setProfile(cachedAuth.profile || null);
          setStoreSettings(cachedSettings);
          setRoleInfo(cachedAuth.roleInfo || null);
          setPermissions(cachedAuth.permissions);
          setIsAuthLoading(false);

          void loadUserContextAndWorkspace(activeSession, {
            commitSession: true,
            awaitHydration: false,
          }).catch((err) => {
            if (isMounted && isSessionExpiredError(err)) {
              void forceRedirectToLogin('session_expired');
            }
          });
        } else {
          await loadUserContextAndWorkspace(activeSession, {
            commitSession: true,
            awaitHydration: false,
          }).catch((err) => {
            if (!isMounted) return;
            if (isSessionExpiredError(err)) {
              void forceRedirectToLogin('session_expired');
              return;
            }
            setAuthError(normalizeAuthError(err).messageId);
          });
        }
      } catch (err) {
        if (!isMounted) return;
        if (isSessionExpiredError(err)) {
          await forceRedirectToLogin('session_expired');
          return;
        }
        setAuthError(normalizeAuthError(err).messageId);
      } finally {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      }
    };

    initSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!isMounted) return;

        if (event === 'SIGNED_OUT' || !nextSession?.user) {
          if (isSigningInRef.current) return;
          clearAuthAndWorkspaceState();
          setIsAuthLoading(false);

          if (manualSignOutRef.current) {
            manualSignOutRef.current = false;
            return;
          }

          const currentPath =
            typeof window !== 'undefined' ? window.location.pathname : '';
          if (currentPath && !isPublicAuthPath(currentPath)) {
            void forceRedirectToLogin('session_expired');
          }
          return;
        }

        if (event === 'TOKEN_REFRESHED') {
          activeAuthUserIdRef.current = nextSession.user.id;
          setSupabaseSession(nextSession);
          setAuthError('');
          return;
        }

        if (isSigningInRef.current) {
          return;
        }

        const shouldLoadContext =
          event === 'USER_UPDATED' ||
          activeAuthUserIdRef.current !== nextSession.user.id ||
          !dbState.hydrated;

        activeAuthUserIdRef.current = nextSession.user.id;
        setSupabaseSession(nextSession);
        setIsAuthLoading(false);

        if (shouldLoadContext) {
          window.setTimeout(() => {
            if (!isMounted) return;
            loadUserContextAndWorkspace(nextSession, {
              commitSession: true,
              awaitHydration: false,
            }).catch((err) => {
              if (!isMounted) return;
              if (isSessionExpiredError(err)) {
                void forceRedirectToLogin('session_expired');
                return;
              }
              setAuthError(normalizeAuthError(err).messageId);
            });
          }, 0);
        }
      },
    );

    return () => {
      isMounted = false;
      mountedRef.current = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [clearAuthAndWorkspaceState, loadUserContextAndWorkspace]);

  // Keep effective permissions synced when Role Matrix or user permissions change live (local same-tab sync)
  useEffect(() => {
    const syncPermissions = (event) => {
      const scope = event?.detail?.scope;
      if (scope !== 'permissions' && scope !== 'all') return;
      if (!dbState.profile?.id) return;

      const isInactive =
        dbState.profile.is_active === false || dbState.profile.status === 'inactive';
      if (isInactive) {
        if (supabase) {
          void supabase.auth.signOut().catch(() => {});
        }
        clearAuthAndWorkspaceState();
        setAuthError('Akun Anda telah dinonaktifkan oleh Owner.');
        return;
      }

      const roleId = normalizeRoleKey(dbState.profile.role_id || 'cashier');
      const customCaps = dbState.profile.custom_permissions || {};
      const nextPerms = computeEffectivePermissions({
        roleId,
        roleMatrix: dbState.rolePermissionsMatrix,
        customPermissions: customCaps,
      });

      setProfile((prev) => {
        if (prev?.role_id !== dbState.profile.role_id) {
          setRbacRevision((r) => r + 1);
        }
        return { ...dbState.profile };
      });
      setPermissions((prev) => {
        if (prev && !arePermissionMapsEqual(prev, nextPerms)) {
          setRbacRevision((r) => r + 1);
        }
        return nextPerms;
      });
    };
    const syncSettingsFromEvent = (event) => {
      const scope = event?.detail?.scope;
      if (scope && scope !== 'storeSettings' && scope !== 'all' && scope !== 'reset') {
        return;
      }
      setStoreSettings(dbState.storeSettings || null);
    };

    window.addEventListener(DATA_SYNC_EVENT, syncPermissions);
    window.addEventListener(DATA_SYNC_EVENT, syncSettingsFromEvent);
    return () => {
      window.removeEventListener(DATA_SYNC_EVENT, syncPermissions);
      window.removeEventListener(DATA_SYNC_EVENT, syncSettingsFromEvent);
    };
  }, [clearAuthAndWorkspaceState]);

  // Supabase Realtime RBAC subscription: listen to active user's profile & roles matrix changes live
  useEffect(() => {
    const activeUserId = supabaseSession?.user?.id;
    if (!isSupabaseConfigured || !supabase || !activeUserId) {
      return undefined;
    }

    let isActiveSubscription = true;
    let profileSyncTimerId = null;

    const applyUpdatedProfile = async (nextProfile) => {
      if (!isActiveSubscription || !nextProfile?.id) return;

      const isInactive =
        nextProfile.is_active === false || nextProfile.status === 'inactive';
      if (isInactive) {
        await supabase.auth.signOut().catch(() => {});
        if (!isActiveSubscription) return;
        clearAuthAndWorkspaceState();
        setAuthError('Akun Anda telah dinonaktifkan oleh Owner/Admin.');
        return;
      }

      const nextRoleId = normalizeRoleKey(nextProfile.role_id || 'cashier');
      const prevRoleId = normalizeRoleKey(dbState.profile?.role_id || 'cashier');

      let matrixSnapshot =
        dbState.rolePermissionsMatrix && typeof dbState.rolePermissionsMatrix === 'object'
          ? { ...dbState.rolePermissionsMatrix }
          : {};

      if (nextRoleId !== prevRoleId || !matrixSnapshot[nextRoleId]) {
        const { data: fetchedRole } = await supabase
          .from('roles')
          .select('*')
          .eq('id', nextRoleId)
          .maybeSingle();
        if (!isActiveSubscription) return;
        if (fetchedRole) {
          const mappedRole = mapRoleFromDb(fetchedRole);
          matrixSnapshot[nextRoleId] = fetchedRole.capabilities || {};
          dbState.rolePermissionsMatrix = matrixSnapshot;
          dbState.activeRole = mappedRole;
          setRoleInfo(mappedRole);
        }
      }

      const customCaps =
        nextProfile.custom_permissions && typeof nextProfile.custom_permissions === 'object'
          ? nextProfile.custom_permissions
          : {};

      dbState.profile = nextProfile;

      const nextPerms = computeEffectivePermissions({
        roleId: nextRoleId,
        roleMatrix: matrixSnapshot,
        customPermissions: customCaps,
      });

      const roleChanged = nextRoleId !== prevRoleId;
      let permsChanged = roleChanged;

      setProfile({ ...nextProfile });
      setPermissions((prev) => {
        if (prev && !arePermissionMapsEqual(prev, nextPerms)) {
          permsChanged = true;
        }
        return nextPerms;
      });

      if (roleChanged || permsChanged) {
        setRbacRevision((r) => r + 1);
      }
      emitDataSync('permissions');
    };

    const applyUpdatedRoleRow = (nextRoleRow) => {
      if (!isActiveSubscription || !nextRoleRow?.id) return;
      const roleKey = normalizeRoleKey(nextRoleRow.id);
      const nextMatrix = {
        ...(dbState.rolePermissionsMatrix || {}),
        [roleKey]: nextRoleRow.capabilities || {},
      };
      dbState.rolePermissionsMatrix = nextMatrix;

      const currentRoleId = normalizeRoleKey(dbState.profile?.role_id || 'cashier');
      if (roleKey !== currentRoleId) return;

      const mappedRole = mapRoleFromDb(nextRoleRow);
      dbState.activeRole = mappedRole;
      setRoleInfo(mappedRole);

      const nextPerms = computeEffectivePermissions({
        roleId: currentRoleId,
        roleMatrix: nextMatrix,
        customPermissions: dbState.profile?.custom_permissions || {},
      });

      setPermissions((prev) => {
        if (prev && !arePermissionMapsEqual(prev, nextPerms)) {
          setRbacRevision((r) => r + 1);
        }
        return nextPerms;
      });
    };

    const channel = supabase
      .channel(`rbac-sync-${activeUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${activeUserId}`,
        },
        (payload) => {
          if (payload?.eventType === 'DELETE') {
            if (profileSyncTimerId) {
              window.clearTimeout(profileSyncTimerId);
              profileSyncTimerId = null;
            }
            void supabase.auth.signOut().catch(() => {});
            clearAuthAndWorkspaceState();
            setAuthError('Profil akun Anda tidak lagi tersedia di sistem.');
            return;
          }
          if (payload?.new) {
            if (profileSyncTimerId) {
              window.clearTimeout(profileSyncTimerId);
            }
            profileSyncTimerId = window.setTimeout(() => {
              profileSyncTimerId = null;
              void applyUpdatedProfile(payload.new);
            }, 250);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'roles',
        },
        (payload) => {
          if (payload?.new) {
            applyUpdatedRoleRow(payload.new);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'store_settings',
        },
        (payload) => {
          if (payload?.new) {
            const mapped = mergeWithBrowserThemePreference(
              mapStoreSettingsFromDb(payload.new),
            );
            dbState.storeSettings = mapped;
            setStoreSettings(mapped);
            try {
              window.localStorage.setItem(
                'pumpkinut_outlet_settings_v1',
                JSON.stringify(mapped),
              );
            } catch {
              // Ignore storage quota errors.
            }
            emitDataSync('storeSettings');
          }
        },
      )
      .subscribe();

    return () => {
      isActiveSubscription = false;
      if (profileSyncTimerId) {
        window.clearTimeout(profileSyncTimerId);
      }
      supabase.removeChannel(channel);
    };
  }, [supabaseSession?.user?.id, clearAuthAndWorkspaceState]);

  const signIn = useCallback(
    async ({ email, password }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          messageId: getSupabaseConfigErrorMessage('ID'),
          messageEn: getSupabaseConfigErrorMessage('EN'),
        };
      }

      const cleanEmail = String(email || '').trim().toLowerCase();
      const rawPassword = String(password || '');
      if (!cleanEmail || !rawPassword) {
        return {
          ok: false,
          messageId: 'Email dan kata sandi wajib diisi.',
          messageEn: 'Email and password are required.',
        };
      }

      isSigningInRef.current = true;
      try {
        const { data, error } = await withAuthTimeout(
          supabase.auth.signInWithPassword({
            email: cleanEmail,
            password: rawPassword,
          }),
          12000,
          'login ke Supabase Auth',
        );

        if (error || !data?.session?.user) {
          return {
            ok: false,
            ...normalizeAuthError(error || new Error('Invalid login credentials')),
          };
        }

        const ctx = await loadUserContextAndWorkspace(data.session, {
          commitSession: false,
          awaitHydration: false,
        });
        if (!ctx.ok && ctx.reason === 'inactive') {
          return {
            ok: false,
            messageId: 'Akun Anda berstatus nonaktif. Hubungi Owner atau Admin toko.',
            messageEn: 'Your account is inactive. Contact the store Owner or Admin.',
          };
        }

        const nowIso = new Date().toISOString();
        supabase
          .from('profiles')
          .update({ last_login_at: nowIso })
          .eq('id', data.session.user.id)
          .then(() => {})
          .catch(() => {});

        const userSummary = {
          id: data.session.user.id,
          authUserId: data.session.user.id,
          name:
            ctx.profile?.full_name ||
            formatDisplayNameFromEmail(data.session.user.email || cleanEmail) ||
            cleanEmail,
          email: data.session.user.email || cleanEmail,
          role: normalizeRoleKey(ctx.profile?.role_id || 'cashier'),
        };

        return {
          ok: true,
          user: userSummary,
          permissions: ctx.permissions || null,
        };
      } catch (err) {
        return {
          ok: false,
          ...normalizeAuthError(err),
        };
      } finally {
        isSigningInRef.current = false;
      }
    },
    [loadUserContextAndWorkspace],
  );

  const signUp = useCallback(
    async ({ fullName, email, password }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          messageId: getSupabaseConfigErrorMessage('ID'),
          messageEn: getSupabaseConfigErrorMessage('EN'),
        };
      }

      const cleanEmail = String(email || '').trim().toLowerCase();
      const collapsedName = String(fullName || '').trim().replace(/\s+/g, ' ');
      const cleanName = collapsedName || formatDisplayNameFromEmail(cleanEmail) || 'Pengguna';
      const rawPassword = String(password || '');

      if (!cleanEmail || rawPassword.length < 6) {
        return {
          ok: false,
          messageId: 'Email valid dan kata sandi minimal 6 karakter wajib diisi.',
          messageEn: 'Valid email and password (min 6 characters) are required.',
        };
      }

      isSigningInRef.current = true;
      try {
        const { data, error } = await withAuthTimeout(
          supabase.auth.signUp({
            email: cleanEmail,
            password: rawPassword,
            options: {
              data: {
                full_name: cleanName,
                role_id: 'cashier',
              },
            },
          }),
          12000,
          'mendaftarkan akun baru',
        );

        if (error) {
          return {
            ok: false,
            ...normalizeAuthError(error),
          };
        }

        // Jika Confirm Email AKTIF, session belum terbentuk — jangan jalankan query terautentikasi
        if (!data?.session?.user) {
          if (!data?.user) {
            return {
              ok: false,
              messageId: 'Pendaftaran gagal diproses oleh server autentikasi.',
              messageEn: 'Registration failed to complete on the authentication server.',
            };
          }
          return {
            ok: true,
            requiresEmailConfirmation: true,
            user: data.user,
          };
        }

        const ctx = await loadUserContextAndWorkspace(data.session, {
          commitSession: true,
          awaitHydration: false,
        });

        const userSummary = {
          id: data.session.user.id,
          authUserId: data.session.user.id,
          name: ctx.profile?.full_name || cleanName,
          email: data.session.user.email || cleanEmail,
          role: normalizeRoleKey(ctx.profile?.role_id || 'cashier'),
        };

        emitDataSync('permissions');

        return {
          ok: true,
          requiresEmailConfirmation: false,
          user: userSummary,
          permissions: ctx.permissions || null,
        };
      } catch (err) {
        return {
          ok: false,
          ...normalizeAuthError(err),
        };
      } finally {
        isSigningInRef.current = false;
      }
    },
    [loadUserContextAndWorkspace],
  );

  // Kept for compatibility if any caller calls login(user) directly after auth
  const login = useCallback((userObj = null) => {
    if (userObj && !profile) {
      setProfile((prev) =>
        prev || {
          id: userObj.authUserId || userObj.id,
          full_name: userObj.name || userObj.email,
          email: userObj.email,
          role_id: normalizeRoleKey(userObj.role || 'cashier'),
          is_active: true,
        },
      );
    }
    return userObj;
  }, [profile]);

  const logout = useCallback(async () => {
    manualSignOutRef.current = true;
    try {
      if (supabase) {
        try {
          supabase.removeAllChannels();
        } catch {
          // ignore channel cleanup errors
        }
        await supabase.auth.signOut({ scope: 'local' });
      }
    } catch (error) {
      console.error('[AuthContext] signOut error:', error);
    } finally {
      clearStoredAuthCaches();
      clearAuthAndWorkspaceState();
      setAuthError('');
    }
  }, [clearAuthAndWorkspaceState]);

  const resetPassword = useCallback(async (email) => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        messageId: getSupabaseConfigErrorMessage('ID'),
        messageEn: getSupabaseConfigErrorMessage('EN'),
      };
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo,
    });

    if (error) {
      return {
        ok: false,
        ...normalizeAuthError(error),
      };
    }

    return { ok: true };
  }, []);

  const refreshSessionAndWorkspace = useCallback(async () => {
    if (!supabaseSession?.user) return null;
    return loadUserContextAndWorkspace(supabaseSession, {
      commitSession: true,
      awaitHydration: true,
      forceHydrate: true,
    });
  }, [supabaseSession, loadUserContextAndWorkspace]);

  const userIdentity = useMemo(() => {
    if (!supabaseSession?.user) return null;
    return resolveActiveUserIdentity({
      user: supabaseSession.user,
      profile,
      storeSettings,
      roleInfo,
    });
  }, [supabaseSession, profile, storeSettings, roleInfo]);

  const session = useMemo(() => {
    if (!supabaseSession?.user || !userIdentity) return null;
    return {
      authenticated: true,
      userId: userIdentity.userId,
      authUserId: userIdentity.authUserId,
      email: userIdentity.email,
      name: userIdentity.name,
      initials: userIdentity.initials,
      role: userIdentity.roleId,
      roleLabelId: userIdentity.roleLabelId,
      roleLabelEn: userIdentity.roleLabelEn,
      storeName: userIdentity.storeName,
      storeAddress: userIdentity.storeAddress,
      accessToken: supabaseSession.access_token,
      loggedInAt: profile?.last_login_at || supabaseSession.user.last_sign_in_at,
    };
  }, [supabaseSession, userIdentity, profile]);

  const value = useMemo(
    () => ({
      session,
      user: supabaseSession?.user || null,
      profile,
      storeSettings,
      roleInfo,
      userIdentity,
      permissions,
      rbacRevision,
      isAuthenticated: Boolean(supabaseSession?.user && supabaseSession?.access_token),
      isAuthLoading,
      isHydrating,
      authError,
      signIn,
      signUp,
      login,
      logout,
      resetPassword,
      refreshSessionAndWorkspace,
    }),
    [
      session,
      supabaseSession,
      profile,
      storeSettings,
      roleInfo,
      userIdentity,
      permissions,
      rbacRevision,
      isAuthLoading,
      isHydrating,
      authError,
      signIn,
      signUp,
      login,
      logout,
      resetPassword,
      refreshSessionAndWorkspace,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
