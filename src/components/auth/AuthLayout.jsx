import React from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo';
import TopRightControls from '../common/TopRightControls';
import '../login/login.css';

export default function AuthLayout({
  children,
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  return (
    <div className="auth-shell">
      <div className="auth-bg" aria-hidden="true">
        <div className="auth-orb auth-orb-1" />
        <div className="auth-orb auth-orb-2" />
      </div>

      <header className="auth-header">
        <Link
          to="/login"
          className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--login-brand)]"
        >
          <BrandLogo variant="light" showBadge={true} />
        </Link>
        <TopRightControls
          lang={lang}
          setLang={setLang}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
        />
      </header>

      <main className="auth-main">{children}</main>

      <div className="h-4" aria-hidden="true" />
    </div>
  );
}
