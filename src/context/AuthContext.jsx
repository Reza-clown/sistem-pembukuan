import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AUTH_SESSION_STORAGE_KEY, AuthContext } from './authStore';

function readStoredAuthSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.authenticated === true) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredAuthSession);

  useEffect(() => {
    const handleStorageSync = (event) => {
      if (event.key === AUTH_SESSION_STORAGE_KEY) {
        setSession(readStoredAuthSession());
      }
    };

    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  const login = useCallback((user = null) => {
    const nextSession = {
      authenticated: true,
      userId: user?.id ?? null,
      email: user?.email ?? null,
      name: user?.name ?? null,
      role: user?.role ?? null,
      loggedInAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(
        AUTH_SESSION_STORAGE_KEY,
        JSON.stringify(nextSession),
      );
    } catch {
      // Ignore storage quota errors in restricted browser contexts.
    }
    setSession(nextSession);
    return nextSession;
  }, []);

  const logout = useCallback(() => {
    try {
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted browser contexts.
    }
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      isAuthenticated: Boolean(session?.authenticated),
      login,
      logout,
    }),
    [session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
