import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import HeroPanel from '../components/login/HeroPanel';
import LoginForm from '../components/login/LoginForm';
import '../components/login/login.css';
import { useAuth } from '../context/authStore';

export default function LoginPage({ lang, setLang, darkMode, setDarkMode }) {
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const handleAuthenticate = useCallback(
    async ({ email, password }) => {
      return signIn({ email, password });
    },
    [signIn],
  );

  const handleAuthSuccess = useCallback(() => {
    navigate('/dashboard', { replace: true });
  }, [navigate]);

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
      />
    </main>
  );
}
