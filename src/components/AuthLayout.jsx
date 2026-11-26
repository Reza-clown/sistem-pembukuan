import React from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';
import TopRightControls from './TopRightControls';

export default function AuthLayout({
  children,
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[var(--app-page-bg)] p-6 text-[var(--app-text-primary)] sm:p-8">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between">
        <Link
          to="/login"
          className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary-accent)]"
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

      <main className="anim-page-enter relative z-10 my-auto flex flex-col items-center py-8">
        {children}
      </main>

      <div className="h-4" />
    </div>
  );
}
