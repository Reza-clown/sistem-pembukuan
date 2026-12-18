import { createContext, useContext } from 'react';

export const AUTH_SESSION_STORAGE_KEY = 'pumpkinut_auth_session_v1';

export const AuthContext = createContext({
  session: null,
  user: null,
  profile: null,
  staffMember: null,
  storeSettings: null,
  roleInfo: null,
  userIdentity: null,
  permissions: null,
  isAuthenticated: false,
  isAuthLoading: true,
  isHydrating: false,
  authError: '',
  signIn: async () => ({ ok: false }),
  signUp: async () => ({ ok: false }),
  login: () => null,
  logout: async () => {},
  resetPassword: async () => ({ ok: false }),
  resendVerificationEmail: async () => ({ ok: false }),
  refreshSessionAndWorkspace: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}
