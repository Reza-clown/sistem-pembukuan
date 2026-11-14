import React from 'react';
import { Sun, Moon } from 'lucide-react';

export default function TopRightControls({ lang, setLang, darkMode, setDarkMode }) {
  return (
    <div className="flex items-center gap-2.5 z-20">
      {/* Language Switcher */}
      <div
        className={`flex items-center p-1 rounded-lg border text-xs font-semibold transition-colors ${
          darkMode
            ? 'bg-slate-800 border-slate-700 text-slate-300'
            : 'bg-slate-50 border-slate-200 text-slate-500'
        }`}
      >
        {['ID', 'EN'].map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
              lang === code
                ? darkMode
                  ? 'bg-slate-700 text-orange-400 shadow-sm'
                  : 'bg-white text-[#D9531E] shadow-sm'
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
        className={`p-2 rounded-lg border transition-colors cursor-pointer ${
          darkMode
            ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700'
            : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
        }`}
      >
        {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
      </button>
    </div>
  );
}