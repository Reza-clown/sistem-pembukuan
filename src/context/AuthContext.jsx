import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AUTH_SESSION_STORAGE_KEY, AuthContext } from './authStore';
import {
  formatSupabaseError,
  getSupabaseConfigErrorMessage,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabaseClient';
import {
  DATA_SYNC_EVENT,
  dbState,
  hydrateWorkspaceData,
  resetWorkspaceCache,
} from '../lib/workspaceSync';
import {
  mapOutletFromDb,
  mapOutletSettingsFromDb,
  mapRoleFromDb,
  mapStaffFromDb,
} from '../lib/supabaseMappers';
import { INITIAL_ROLE_PERMISSIONS } from '../constants/staffData';
import {
  formatDisplayNameFromEmail,
  resolveActiveUserIdentity,
} from '../utils/userIdentity';

function buildEffectivePermissions(roleId, roleCaps = {}, customCaps = {}, staffCaps = {}) {
  const baseDefaults = INITIAL_ROLE_PERMISSIONS[roleId] || INITIAL_ROLE_PERMISSIONS.cashier || {};
  return {
    ...baseDefaults,
    ...(roleCaps || {}),
    ...(staffCaps || {}),
    ...(customCaps || {}),
  };
}

function normalizeAuthError(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return {
      messageId: 'Email atau kata sandi yang Anda masukkan tidak cocok.',
      messageEn: 'The email or password you entered does not match.',
    };
  }
  if (msg.includes('email not confirmed')) {
    return {
      messageId: 'Email akun belum terverifikasi. Cek kotak masuk email atau konfirmasi di Supabase Auth.',
      messageEn: 'Email is not verified yet. Check your inbox or confirm it in Supabase Auth.',
    };
  }
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return {
      messageId: 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba lagi.',
      messageEn: 'Too many login attempts. Please wait a few minutes and try again.',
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
  const [staffMember, setStaffMember] = useState(null);
  const [activeOutlet, setActiveOutlet] = useState(null);
  const [roleInfo, setRoleInfo] = useState(null);
  const [outletSettingsMeta, setOutletSettingsMeta] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(Boolean(isSupabaseConfigured && supabase));
  const [isHydrating, setIsHydrating] = useState(false);
  const [authError, setAuthError] = useState('');
  const activeAuthUserIdRef = useRef(null);
  const isSigningInRef = useRef(false);
  const contextLoadRef = useRef({ userId: null, promise: null });
  const mountedRef = useRef(true);

  const clearAuthAndWorkspaceState = useCallback(() => {
    activeAuthUserIdRef.current = null;
    contextLoadRef.current = { userId: null, promise: null };
    setSupabaseSession(null);
    setProfile(null);
    setStaffMember(null);
    setActiveOutlet(null);
    setRoleInfo(null);
    setOutletSettingsMeta(null);
    setPermissions(null);
    resetWorkspaceCache();
    try {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  const runWorkspaceHydration = useCallback(async (userId, outletId, { force = false } = {}) => {
    if (mountedRef.current) {
      setIsHydrating(true);
    }
    try {
      await hydrateWorkspaceData({
        force,
        userId,
        outletId,
      });
    } catch (hydrateErr) {
      console.error('[AuthContext] Workspace hydration warning:', hydrateErr);
      if (mountedRef.current) {
        setAuthError(hydrateErr?.message || 'Gagal memuat sebagian data gerai.');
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

        // Refresh active auth user metadata when reachable
        try {
          const { data: userRes } = await withAuthTimeout(
            supabase.auth.getUser(),
            5000,
            'memverifikasi user aktif',
          );
          if (userRes?.user?.id === authUser.id) {
            authUser = userRes.user;
          }
        } catch {
          // Keep session user fallback if getUser times out
        }

        const effectiveSession = { ...authSession, user: authUser };

        // Load profile by auth.uid()
        let { data: profileRow, error: profileErr } = await withAuthTimeout(
          supabase
            .from('profiles')
            .select('*')
            .eq('id', authUser.id)
            .maybeSingle(),
          10000,
          'memuat profil pengguna',
        );

        if (profileErr) {
          throw profileErr;
        }

        // Match staff_members by staff_id -> auth_user_id -> email
        let matchedStaffRow = null;
        if (profileRow?.staff_id) {
          const { data: stf } = await withAuthTimeout(
            supabase
              .from('staff_members')
              .select('*')
              .eq('id', profileRow.staff_id)
              .maybeSingle(),
            10000,
            'memuat data staf',
          );
          matchedStaffRow = stf || null;
        }
        if (!matchedStaffRow) {
          const { data: stfByUid } = await withAuthTimeout(
            supabase
              .from('staff_members')
              .select('*')
              .eq('auth_user_id', authUser.id)
              .maybeSingle(),
            10000,
            'mencocokkan auth_user_id staf',
          );
          matchedStaffRow = stfByUid || null;
        }
        if (!matchedStaffRow && authUser.email) {
          const { data: stfByEmail } = await withAuthTimeout(
            supabase
              .from('staff_members')
              .select('*')
              .ilike('email', authUser.email)
              .maybeSingle(),
            10000,
            'mencocokkan email staf',
          );
          matchedStaffRow = stfByEmail || null;
        }

        // Resolve outlet from DB (profile -> staff -> first active outlet)
        const candidateOutletId =
          profileRow?.outlet_id || matchedStaffRow?.outlet_id || null;

        let outletRow = null;
        if (candidateOutletId) {
          const { data: outData } = await withAuthTimeout(
            supabase
              .from('outlets')
              .select('*')
              .eq('id', candidateOutletId)
              .maybeSingle(),
            10000,
            'memuat gerai aktif',
          );
          outletRow = outData || null;
        }
        if (!outletRow) {
          const { data: fallbackOutlet } = await withAuthTimeout(
            supabase
              .from('outlets')
              .select('*')
              .order('created_at', { ascending: true })
              .limit(1)
              .maybeSingle(),
            10000,
            'memuat gerai utama',
          );
          outletRow = fallbackOutlet || null;
        }

        const resolvedOutletId =
          outletRow?.id || candidateOutletId || 'OUTLET-001';
        const resolvedRoleId =
          profileRow?.role_id || matchedStaffRow?.permission_role || 'owner';

        const derivedFullName =
          matchedStaffRow?.name ||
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
                  staff_id: matchedStaffRow?.id || null,
                  outlet_id: resolvedOutletId,
                  full_name: derivedFullName,
                  email: authUser.email || matchedStaffRow?.email || null,
                  role_id: resolvedRoleId,
                  is_active: matchedStaffRow ? matchedStaffRow.status !== 'inactive' : true,
                  last_login_at: new Date().toISOString(),
                },
                { onConflict: 'id' },
              )
              .select('*')
              .maybeSingle(),
            10000,
            'membuat profil pengguna',
          );

          if (createdProfile) {
            profileRow = createdProfile;
          }
        } else {
          const profilePatch = {};
          if (!profileRow.staff_id && matchedStaffRow?.id) {
            profilePatch.staff_id = matchedStaffRow.id;
          }
          if (authUser.email && profileRow.email !== authUser.email) {
            profilePatch.email = authUser.email;
          }
          if (!String(profileRow.full_name || '').trim()) {
            profilePatch.full_name = derivedFullName;
          }
          if (!profileRow.outlet_id && resolvedOutletId) {
            profilePatch.outlet_id = resolvedOutletId;
          }
          if (Object.keys(profilePatch).length > 0) {
            const { data: syncedProfile } = await withAuthTimeout(
              supabase
                .from('profiles')
                .update(profilePatch)
                .eq('id', authUser.id)
                .select('*')
                .maybeSingle(),
              10000,
              'menyelaraskan profil pengguna',
            );
            if (syncedProfile) {
              profileRow = syncedProfile;
            }
          }
        }

        if (matchedStaffRow?.id && !matchedStaffRow.auth_user_id) {
          supabase
            .from('staff_members')
            .update({ auth_user_id: authUser.id })
            .eq('id', matchedStaffRow.id)
            .then(() => {})
            .catch(() => {});
        }

        // Check active status
        const isAccountInactive =
          profileRow?.is_active === false ||
          profileRow?.status === 'inactive' ||
          matchedStaffRow?.status === 'inactive';

        if (isAccountInactive) {
          await supabase.auth.signOut();
          clearAuthAndWorkspaceState();
          return { ok: false, reason: 'inactive' };
        }

        // Update real-time last_login_at on PostgreSQL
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

        const [{ data: roleRow }, { data: staffPermRow }, { data: outletSettingsRow }] =
          await withAuthTimeout(
            Promise.all([
              supabase.from('roles').select('*').eq('id', resolvedRoleId).maybeSingle(),
              matchedStaffRow?.id
                ? supabase
                    .from('staff_permissions')
                    .select('*')
                    .eq('staff_id', matchedStaffRow.id)
                    .maybeSingle()
                : Promise.resolve({ data: null }),
              supabase
                .from('outlet_settings')
                .select('*')
                .eq('outlet_id', resolvedOutletId)
                .maybeSingle(),
            ]),
            10000,
            'memuat hak akses dan gerai',
          );

        const mappedStaff = mapStaffFromDb(matchedStaffRow);
        const mappedOutlet = mapOutletFromDb(outletRow);
        const mappedRole = mapRoleFromDb(roleRow);
        const mappedSettings = mapOutletSettingsFromDb(outletSettingsRow);

        const effectivePerms = buildEffectivePermissions(
          resolvedRoleId,
          roleRow?.capabilities,
          profileRow?.custom_permissions,
          staffPermRow?.capabilities,
        );

        const finalProfile = profileRow || {
          id: authUser.id,
          staff_id: matchedStaffRow?.id || null,
          outlet_id: resolvedOutletId,
          full_name: derivedFullName,
          email: authUser.email,
          role_id: resolvedRoleId,
          status: 'active',
          is_active: true,
          last_login_at: nowIso,
        };

        if (mappedStaff?.id) {
          supabase
            .from('staff_members')
            .update({ last_login_at: nowIso, auth_user_id: authUser.id })
            .eq('id', mappedStaff.id)
            .then(() => {})
            .catch(() => {});
        }

        dbState.activeUserId = authUser.id;
        dbState.activeUserEmail = authUser.email || finalProfile.email || null;
        dbState.activeOutletId = resolvedOutletId;
        dbState.profile = finalProfile;
        dbState.activeStaffMember = mappedStaff;
        dbState.activeOutlet = mappedOutlet;
        dbState.activeRole = mappedRole;
        if (mappedSettings) {
          dbState.outletSettings = mappedSettings;
        }

        activeAuthUserIdRef.current = authUser.id;
        setSupabaseSession(effectiveSession);
        setProfile(finalProfile);
        setStaffMember(mappedStaff);
        setActiveOutlet(mappedOutlet);
        setRoleInfo(mappedRole);
        setOutletSettingsMeta(mappedSettings);
        setPermissions(effectivePerms);

        const hydrationPromise = runWorkspaceHydration(authUser.id, resolvedOutletId, {
          force: forceHydrate || isUserSwitch,
        });

        if (awaitHydration) {
          await hydrationPromise;
        }

        return {
          ok: true,
          profile: finalProfile,
          staff: mappedStaff,
          outlet: mappedOutlet,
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
          setAuthError(normalizeAuthError(error).messageId);
          return;
        }
        if (data?.session?.user) {
          activeAuthUserIdRef.current = data.session.user.id;
          setSupabaseSession(data.session);
          setIsAuthLoading(false);
          loadUserContextAndWorkspace(data.session, {
            commitSession: true,
            awaitHydration: false,
          }).catch((err) => {
            if (isMounted) {
              setAuthError(normalizeAuthError(err).messageId);
            }
          });
        }
      } catch (err) {
        if (isMounted) {
          setAuthError(normalizeAuthError(err).messageId);
        }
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
          return;
        }

        if (event === 'TOKEN_REFRESHED') {
          setSupabaseSession(nextSession);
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
              if (isMounted) {
                setAuthError(normalizeAuthError(err).messageId);
              }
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

  // Keep effective permissions synced when Role Matrix or user permissions change live
  useEffect(() => {
    const syncPermissions = (event) => {
      const scope = event?.detail?.scope;
      if (scope !== 'permissions' && scope !== 'all' && scope !== 'staff') return;
      if (!dbState.profile?.id) return;
      const roleId = dbState.profile.role_id || 'cashier';
      const matrixCaps = dbState.rolePermissionsMatrix?.[roleId] || {};
      const staffCaps = dbState.profile.staff_id
        ? dbState.staffPermissionsMap?.[dbState.profile.staff_id]?.capabilities
        : {};
      const customCaps = dbState.profile.custom_permissions || {};
      setPermissions(buildEffectivePermissions(roleId, matrixCaps, customCaps, staffCaps));
      setProfile({ ...dbState.profile });
    };
    window.addEventListener(DATA_SYNC_EVENT, syncPermissions);
    return () => window.removeEventListener(DATA_SYNC_EVENT, syncPermissions);
  }, []);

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
            messageId: 'Akun Anda berstatus nonaktif. Hubungi Owner atau Admin gerai.',
            messageEn: 'Your account is inactive. Contact the outlet Owner or Admin.',
          };
        }

        const nowIso = new Date().toISOString();
        Promise.allSettled([
          supabase
            .from('profiles')
            .update({ last_login_at: nowIso })
            .eq('id', data.session.user.id),
          ctx.staff?.id
            ? supabase
                .from('staff_members')
                .update({ last_login_at: nowIso, auth_user_id: data.session.user.id })
                .eq('id', ctx.staff.id)
            : Promise.resolve(),
        ]).catch(() => {});

        const userSummary = {
          id: ctx.staff?.id || data.session.user.id,
          authUserId: data.session.user.id,
          name:
            ctx.profile?.full_name ||
            ctx.staff?.name ||
            formatDisplayNameFromEmail(data.session.user.email || cleanEmail) ||
            cleanEmail,
          email: data.session.user.email || cleanEmail,
          role: ctx.profile?.role_id || ctx.staff?.permissionRole || 'owner',
          outletId: ctx.profile?.outlet_id || ctx.staff?.outletId || 'OUTLET-001',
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
    async ({ fullName, email, password, outletId = 'OUTLET-001', roleId = 'cashier' }) => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          messageId: getSupabaseConfigErrorMessage('ID'),
          messageEn: getSupabaseConfigErrorMessage('EN'),
        };
      }

      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(fullName || '').trim() || formatDisplayNameFromEmail(cleanEmail) || 'Pengguna';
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
                outlet_id: outletId || 'OUTLET-001',
                role_id: roleId || 'cashier',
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

        if (!data?.session?.user) {
          return {
            ok: true,
            requiresEmailConfirmation: true,
            user: data?.user || null,
          };
        }

        const ctx = await loadUserContextAndWorkspace(data.session, {
          commitSession: true,
          awaitHydration: false,
        });

        const userSummary = {
          id: ctx.staff?.id || data.session.user.id,
          authUserId: data.session.user.id,
          name: ctx.profile?.full_name || cleanName,
          email: data.session.user.email || cleanEmail,
          role: ctx.profile?.role_id || roleId || 'cashier',
          outletId: ctx.profile?.outlet_id || outletId || 'OUTLET-001',
        };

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
          staff_id: userObj.id,
          outlet_id: userObj.outletId || 'OUTLET-001',
          full_name: userObj.name || userObj.email,
          email: userObj.email,
          role_id: userObj.role || 'owner',
          is_active: true,
        },
      );
    }
    return userObj;
  }, [profile]);

  const logout = useCallback(async () => {
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
    } catch (error) {
      console.error('[AuthContext] signOut error:', error);
    } finally {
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
      staffMember,
      activeOutlet,
      outletSettings: outletSettingsMeta,
      roleInfo,
    });
  }, [
    supabaseSession,
    profile,
    staffMember,
    activeOutlet,
    outletSettingsMeta,
    roleInfo,
  ]);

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
      outletId: userIdentity.outletId,
      outletName: userIdentity.outletName,
      outletAddress: userIdentity.outletAddress,
      accessToken: supabaseSession.access_token,
      loggedInAt: profile?.last_login_at || supabaseSession.user.last_sign_in_at,
    };
  }, [supabaseSession, userIdentity, profile]);

  const value = useMemo(
    () => ({
      session,
      user: supabaseSession?.user || null,
      profile,
      staffMember,
      activeOutlet,
      roleInfo,
      userIdentity,
      permissions,
      isAuthenticated: Boolean(supabaseSession?.user),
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
      staffMember,
      activeOutlet,
      roleInfo,
      userIdentity,
      permissions,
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
