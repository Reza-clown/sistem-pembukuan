import React from 'react';
import { Sun, Moon } from 'lucide-react';

export default function TopRightControls({ lang, setLang, darkMode, setDarkMode }) {
  const isId = lang === 'ID';

  return (
    <div className="z-20 flex items-center gap-2.5">
      {/* Language Switcher */}
      <div
        role="group"
        aria-label={isId ? 'Pilih Bahasa' : 'Select Language'}
        className="flex h-10 items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-1 text-xs font-semibold text-[var(--app-text-secondary)] shadow-2xs dark:bg-[var(--app-input-bg)]"
      >
        {['ID', 'EN'].map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={lang === code}
            onClick={() => setLang(code)}
            className={`btn-press h-8 rounded-lg px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] ${
              lang === code
                ? 'bg-[var(--app-primary-light)] font-bold text-[var(--app-primary-accent)] dark:bg-[var(--app-surface-secondary)]'
                : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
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
        aria-pressed={darkMode}
        aria-label={
          darkMode
            ? isId
              ? 'Aktifkan mode terang'
              : 'Switch to light mode'
            : isId
              ? 'Aktifkan mode gelap'
              : 'Switch to dark mode'
        }
        title={
          darkMode
            ? isId
              ? 'Mode Terang'
              : 'Light Mode'
            : isId
              ? 'Mode Gelap'
              : 'Dark Mode'
        }
        className={`btn-press flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] shadow-2xs transition-colors hover:bg-[var(--app-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] dark:bg-[var(--app-input-bg)] dark:hover:bg-[var(--app-surface-secondary)] ${
          darkMode
            ? 'text-[var(--app-text-secondary)] hover:text-[var(--app-primary-accent)]'
            : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
        }`}
      >
        {darkMode ? (
          <Moon className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Sun className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
