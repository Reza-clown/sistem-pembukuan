import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import HeroPanel from '../components/login/HeroPanel';
import LoginForm from '../components/login/LoginForm';
import '../components/login/login.css';
import { useAuth } from '../context/authStore';
import { verifyUserLoginCredentials } from '../services/permissionService';
import {
  getStaffMembers,
  recordStaffLastLogin,
} from '../services/staffService';

export default function LoginPage({ lang, setLang, darkMode, setDarkMode }) {
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleAuthenticate = useCallback(async ({ email, password }) => {
    return verifyUserLoginCredentials({
      email,
      password,
      staffList: getStaffMembers(),
    });
  }, []);

  const handleAuthSuccess = useCallback(
    (user) => {
      if (user?.id) {
        recordStaffLastLogin(user.id);
      }
      login(user);
      navigate('/dashboard', { replace: true });
    },
    [login, navigate],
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
      />
    </main>
  );
}
