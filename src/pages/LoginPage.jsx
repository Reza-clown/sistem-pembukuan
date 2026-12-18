import React, { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import HeroPanel from '../components/login/HeroPanel';
import LoginForm from '../components/login/LoginForm';
import '../components/login/login.css';
import { useAuth } from '../context/authStore';
import { getDefaultLandingRoute } from '../constants/permissions';

export default function LoginPage({ lang, setLang, darkMode, setDarkMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, resendVerificationEmail, permissions, authError } = useAuth();

  const sessionExpiredNotice = useMemo(() => {
    const reason = new URLSearchParams(location.search).get('reason');
    if (reason !== 'session_expired') return '';
    return lang === 'EN'
      ? 'Your session has expired. Please sign in again to continue.'
      : 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.';
  }, [location.search, lang]);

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
        onResendVerification={resendVerificationEmail}
        onAuthSuccess={handleAuthSuccess}
        externalAuthError={authError}
        sessionNotice={sessionExpiredNotice}
      />
    </main>
  );
}
