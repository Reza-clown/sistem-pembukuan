import React from 'react';
import { Sun, Moon } from 'lucide-react';

export default function TopRightControls({ lang, setLang, darkMode, setDarkMode }) {
  return (
    <div className="flex items-center gap-2.5 z-20">
      {/* Language Switcher */}
      <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-semibold text-slate-500 transition-colors dark:border-[var(--app-border)] dark:bg-[var(--app-surface-secondary)] dark:text-[var(--app-text-secondary)]">
        {['ID', 'EN'].map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
              lang === code
                ? 'bg-white text-[#D9531E] shadow-xs dark:bg-[var(--app-card-bg)] dark:text-[var(--app-primary-accent)]'
                : 'hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            {code}
          </button>
        ))}
      </div>

      {/* Theme Toggle */}
      <button
        type="button"
        onClick={() => setDarkMode(!darkMode)}
        aria-label="Toggle Theme"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:bg-slate-100 cursor-pointer dark:border-[var(--app-border)] dark:bg-[var(--app-surface-secondary)] dark:text-[var(--app-primary-accent)] dark:hover:bg-[var(--app-surface-elevated)]"
      >
        {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
      </button>
    </div>
  );
}