import { createContext, useContext } from 'react';

export const AUTH_SESSION_STORAGE_KEY = 'pumpkinut_auth_session_v1';

export const AuthContext = createContext({
  session: null,
  isAuthenticated: false,
  login: () => null,
  logout: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}
