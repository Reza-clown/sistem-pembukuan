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
    <div
      className={`min-h-screen flex flex-col justify-between bg-[var(--app-page-bg)] p-6 text-[var(--app-text-primary)] transition-colors duration-200 sm:p-8 relative overflow-hidden ${
        darkMode ? 'dark' : ''
      }`}
    >
      {/* Header */}
      <header className="flex items-center justify-between relative z-10 max-w-7xl w-full mx-auto">
        <Link to="/login">
          <BrandLogo variant="light" showBadge={true} />
        </Link>
        <TopRightControls
          lang={lang}
          setLang={setLang}
          darkMode={darkMode}
          setDarkMode={setDarkMode}
        />
      </header>

      {/* Main Content */}
      <main className="my-auto py-8 relative z-10 flex flex-col items-center">
        {children}
      </main>

      <div className="h-4" />
    </div>
  );
}