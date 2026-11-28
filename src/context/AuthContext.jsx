import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AUTH_SESSION_STORAGE_KEY, AuthContext } from './authStore';
import {
  formatSupabaseError,
  getSupabaseConfigErrorMessage,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabaseClient';
import {
  dbState,
  hydrateWorkspaceData,
  resetWorkspaceCache,
} from '../lib/workspaceSync';
import { INITIAL_ROLE_PERMISSIONS } from '../constants/staffData';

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

export function AuthProvider({ children }) {
  const [supabaseSession, setSupabaseSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [staffMember, setStaffMember] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(Boolean(isSupabaseConfigured && supabase));
  const [isHydrating, setIsHydrating] = useState(false);
  const [authError, setAuthError] = useState('');
  const activeAuthUserIdRef = useRef(null);

  const loadUserContextAndWorkspace = useCallback(async (authSession) => {
    if (!authSession?.user || !supabase) {
      activeAuthUserIdRef.current = null;
      setSupabaseSession(null);
      setProfile(null);
      setStaffMember(null);
      setPermissions(null);
      resetWorkspaceCache();
      return { ok: false, reason: 'no_session' };
    }

    const authUser = authSession.user;
    activeAuthUserIdRef.current = authUser.id;
    setSupabaseSession(authSession);
    setAuthError('');

    // Ensure profile exists & load role/staff/permissions from PostgreSQL
    let { data: profileRow, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (profileErr) {
      throw profileErr;
    }

    let matchedStaff = null;
    if (profileRow?.staff_id) {
      const { data: stf } = await supabase
        .from('staff_members')
        .select('*')
        .eq('id', profileRow.staff_id)
        .maybeSingle();
      matchedStaff = stf || null;
    } else if (authUser.email) {
      const { data: stf } = await supabase
        .from('staff_members')
        .select('*')
        .ilike('email', authUser.email)
        .maybeSingle();
      matchedStaff = stf || null;
    }

    const resolvedOutletId =
      profileRow?.outlet_id || matchedStaff?.outlet_id || 'OUTLET-001';
    const resolvedRoleId =
      profileRow?.role_id || matchedStaff?.permission_role || 'owner';

    if (!profileRow) {
      const fallbackName =
        matchedStaff?.name ||
        authUser.user_metadata?.full_name ||
        (authUser.email ? authUser.email.split('@')[0] : 'Pengguna');

      const { data: createdProfile } = await supabase
        .from('profiles')
        .upsert(
          {
            id: authUser.id,
            staff_id: matchedStaff?.id || null,
            outlet_id: resolvedOutletId,
            full_name: fallbackName,
            email: authUser.email || matchedStaff?.email || null,
            role_id: resolvedRoleId,
            is_active: matchedStaff ? matchedStaff.status !== 'inactive' : true,
            last_login_at: new Date().toISOString(),
          },
          { onConflict: 'id' },
        )
        .select('*')
        .maybeSingle();

      if (createdProfile) {
        profileRow = createdProfile;
      }
    }

    // Check active status
    const isAccountInactive =
      profileRow?.is_active === false || matchedStaff?.status === 'inactive';

    if (isAccountInactive) {
      await supabase.auth.signOut();
      activeAuthUserIdRef.current = null;
      setSupabaseSession(null);
      setProfile(null);
      setStaffMember(null);
      setPermissions(null);
      resetWorkspaceCache();
      return { ok: false, reason: 'inactive' };
    }

    const [{ data: roleRow }, { data: staffPermRow }] = await Promise.all([
      supabase.from('roles').select('*').eq('id', resolvedRoleId).maybeSingle(),
      matchedStaff?.id
        ? supabase
            .from('staff_permissions')
            .select('*')
            .eq('staff_id', matchedStaff.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const effectivePerms = buildEffectivePermissions(
      resolvedRoleId,
      roleRow?.capabilities,
      profileRow?.custom_permissions,
      staffPermRow?.capabilities,
    );

    dbState.activeUserId = authUser.id;
    dbState.activeOutletId = resolvedOutletId;
    dbState.profile = profileRow || {
      id: authUser.id,
      staff_id: matchedStaff?.id || null,
      outlet_id: resolvedOutletId,
      full_name: matchedStaff?.name || authUser.email,
      email: authUser.email,
      role_id: resolvedRoleId,
      is_active: true,
    };

    setProfile(dbState.profile);
    setStaffMember(matchedStaff);
    setPermissions(effectivePerms);

    setIsHydrating(true);
    try {
      await hydrateWorkspaceData({
        force: true,
        userId: authUser.id,
        outletId: resolvedOutletId,
      });
    } catch (hydrateErr) {
      console.error('[AuthContext] Workspace hydration warning:', hydrateErr);
      setAuthError(hydrateErr?.message || 'Gagal memuat sebagian data gerai.');
    } finally {
      setIsHydrating(false);
    }

    return { ok: true, profile: dbState.profile, staff: matchedStaff, permissions: effectivePerms };
  }, []);

  useEffect(() => {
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
        const { data, error } = await supabase.auth.getSession();
        if (!isMounted) return;
        if (error) {
          setAuthError(normalizeAuthError(error).messageId);
          return;
        }
        if (data?.session?.user) {
          await loadUserContextAndWorkspace(data.session);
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
      async (event, nextSession) => {
        if (!isMounted) return;
        if (event === 'SIGNED_OUT' || !nextSession?.user) {
          activeAuthUserIdRef.current = null;
          setSupabaseSession(null);
          setProfile(null);
          setStaffMember(null);
          setPermissions(null);
          resetWorkspaceCache();
          setIsAuthLoading(false);
          return;
        }

        if (event === 'TOKEN_REFRESHED') {
          setSupabaseSession(nextSession);
          return;
        }

        if (
          event === 'SIGNED_IN' ||
          event === 'USER_UPDATED' ||
          activeAuthUserIdRef.current !== nextSession.user.id
        ) {
          try {
            await loadUserContextAndWorkspace(nextSession);
          } catch (err) {
            setAuthError(normalizeAuthError(err).messageId);
          } finally {
            if (isMounted) setIsAuthLoading(false);
          }
        }
      },
    );

    return () => {
      isMounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [loadUserContextAndWorkspace]);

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

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: rawPassword,
      });

      if (error || !data?.session?.user) {
        return {
          ok: false,
          ...normalizeAuthError(error || new Error('Invalid login credentials')),
        };
      }

      try {
        const ctx = await loadUserContextAndWorkspace(data.session);
        if (!ctx.ok && ctx.reason === 'inactive') {
          return {
            ok: false,
            messageId: 'Akun Anda berstatus nonaktif. Hubungi Owner atau Admin gerai.',
            messageEn: 'Your account is inactive. Contact the outlet Owner or Admin.',
          };
        }

        const nowIso = new Date().toISOString();
        await Promise.allSettled([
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
        ]);

        const userSummary = {
          id: ctx.staff?.id || data.session.user.id,
          authUserId: data.session.user.id,
          name: ctx.profile?.full_name || ctx.staff?.name || cleanEmail,
          email: data.session.user.email || cleanEmail,
          role: ctx.profile?.role_id || ctx.staff?.permission_role || 'owner',
          outletId: ctx.profile?.outlet_id || ctx.staff?.outlet_id || 'OUTLET-001',
        };

        return {
          ok: true,
          user: userSummary,
        };
      } catch (err) {
        return {
          ok: false,
          ...normalizeAuthError(err),
        };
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
      activeAuthUserIdRef.current = null;
      setSupabaseSession(null);
      setProfile(null);
      setStaffMember(null);
      setPermissions(null);
      setAuthError('');
      resetWorkspaceCache();
    }
  }, []);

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
    return loadUserContextAndWorkspace(supabaseSession);
  }, [supabaseSession, loadUserContextAndWorkspace]);

  const session = useMemo(() => {
    if (!supabaseSession?.user) return null;
    const authUser = supabaseSession.user;
    return {
      authenticated: true,
      userId: profile?.staff_id || staffMember?.id || authUser.id,
      authUserId: authUser.id,
      email: authUser.email || profile?.email || '',
      name:
        profile?.full_name ||
        staffMember?.name ||
        authUser.user_metadata?.full_name ||
        authUser.email ||
        'Owner',
      role: profile?.role_id || staffMember?.permission_role || 'owner',
      outletId: profile?.outlet_id || staffMember?.outlet_id || 'OUTLET-001',
      accessToken: supabaseSession.access_token,
      loggedInAt: profile?.last_login_at || supabaseSession.user.last_sign_in_at,
    };
  }, [supabaseSession, profile, staffMember]);

  const value = useMemo(
    () => ({
      session,
      user: supabaseSession?.user || null,
      profile,
      permissions,
      isAuthenticated: Boolean(supabaseSession?.user),
      isAuthLoading,
      isHydrating,
      authError,
      signIn,
      login,
      logout,
      resetPassword,
      refreshSessionAndWorkspace,
    }),
    [
      session,
      supabaseSession,
      profile,
      permissions,
      isAuthLoading,
      isHydrating,
      authError,
      signIn,
      login,
      logout,
      resetPassword,
      refreshSessionAndWorkspace,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
