import React from 'react';
import { Moon, Sun } from 'lucide-react';
import '../login/login.css';

export default function TopRightControls({
  lang,
  setLang,
  darkMode,
  setDarkMode,
}) {
  const isId = lang === 'ID';
  const isEn = lang === 'EN';

  const toLightLabel = isId ? 'Aktifkan mode terang' : 'Switch to light mode';
  const toDarkLabel = isId ? 'Aktifkan mode gelap' : 'Switch to dark mode';

  return (
    <div className="z-20 flex items-center gap-2.5">
      <div
        className="login-lang-seg"
        role="group"
        aria-label={isId ? 'Pilih bahasa' : 'Select language'}
      >
        <span
          className={`login-lang-thumb${isEn ? ' is-en' : ''}`}
          aria-hidden="true"
        />
        {['ID', 'EN'].map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={lang === code}
            onClick={() => setLang(code)}
            className={lang === code ? 'is-active' : ''}
          >
            {code}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="login-theme-btn"
        onClick={() => setDarkMode(!darkMode)}
        aria-pressed={darkMode}
        aria-label={darkMode ? toLightLabel : toDarkLabel}
        title={darkMode ? toLightLabel : toDarkLabel}
      >
        {darkMode ? (
          <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
        ) : (
          <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
