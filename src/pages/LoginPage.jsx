import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import HeroPanel from '../components/login/HeroPanel';
import LoginForm from '../components/login/LoginForm';
import '../components/login/login.css';
import { useAuth } from '../context/authStore';
import { getDefaultLandingRoute } from '../constants/permissions';

export default function LoginPage({ lang, setLang, darkMode, setDarkMode }) {
  const navigate = useNavigate();
  const { signIn, permissions, authError } = useAuth();

  const handleAuthenticate = useCallback(
    async ({ email, password }) => {
      return signIn({ email, password });
    },
    [signIn],
  );

  const handleAuthSuccess = useCallback(
    (authResult) => {
      const user = authResult?.user || authResult;
      const effectivePerms = authResult?.permissions || permissions;
      const targetRoute = getDefaultLandingRoute(user?.role, effectivePerms);
      navigate(targetRoute, { replace: true });
    },
    [navigate, permissions],
  );

  return (
    <main className="login-page">
      <HeroPanel lang={lang} />
      <LoginForm
        lang={lang}
        setLang={setLang}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        onAuthenticate={handleAuthenticate}
        onAuthSuccess={handleAuthSuccess}
        externalAuthError={authError}
      />
    </main>
  );
}
