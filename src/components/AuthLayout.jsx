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
      className={`min-h-screen flex flex-col justify-between p-6 sm:p-8 relative overflow-hidden transition-colors duration-300 ${
        darkMode ? 'dark ' : ''
      }${
        darkMode ? 'bg-slate-900 text-white' : 'bg-[#FFFDFB] text-slate-900'
      }`}
    >
      {/* Ambient Glow Background */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-orange-200/40 dark:bg-orange-900/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 -right-24 w-96 h-96 bg-amber-200/40 dark:bg-amber-900/15 rounded-full blur-3xl pointer-events-none" />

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