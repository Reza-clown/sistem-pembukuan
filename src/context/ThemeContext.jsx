import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
  OUTLET_SETTINGS_STORAGE_KEY,
  updateAppearancePreference,
} from '../services/outletSettingsService';
import { THEME_STORAGE_KEY, ThemeContext } from './themeStore';

function resolveInitialDarkMode() {
  if (typeof window === 'undefined') return false;
  try {
    const explicitTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (explicitTheme === 'dark') return true;
    if (explicitTheme === 'light') return false;

    const settings = getOutletSettings();
    if (typeof settings?.system?.darkMode === 'boolean') {
      return settings.system.darkMode;
    }

    return false;
  } catch {
    return false;
  }
}

function applyThemeToDocument(isDark) {
  if (typeof document === 'undefined') return;
  const scheme = isDark ? 'dark' : 'only light';
  const root = document.documentElement;
  root.classList.remove('theme-transitioning');
  root.classList.toggle('dark', isDark);
  root.dataset.theme = isDark ? 'dark' : 'light';
  root.style.colorScheme = scheme;

  const metaScheme = document.getElementById('app-color-scheme');
  if (metaScheme) {
    metaScheme.setAttribute('content', scheme);
  }
}

export function ThemeProvider({ children }) {
  const [lang, setLangState] = useState(
    () => getOutletSettings()?.system?.lang || 'ID',
  );
  const [darkMode, setDarkModeState] = useState(resolveInitialDarkMode);

  useLayoutEffect(() => {
    applyThemeToDocument(darkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage restrictions.
    }
  }, [darkMode]);

  useEffect(() => {
    const handleSettingsUpdate = (event) => {
      const next = event?.detail || getOutletSettings();
      if (typeof next?.system?.darkMode === 'boolean') {
        setDarkModeState((prev) =>
          prev === next.system.darkMode ? prev : next.system.darkMode,
        );
      }
      if (next?.system?.lang) {
        const nextLang = next.system.lang === 'EN' ? 'EN' : 'ID';
        setLangState((prev) => (prev === nextLang ? prev : nextLang));
      }
    };

    const handleStorageSync = (event) => {
      if (event.key === THEME_STORAGE_KEY && event.newValue) {
        setDarkModeState(event.newValue === 'dark');
      } else if (event.key === OUTLET_SETTINGS_STORAGE_KEY) {
        handleSettingsUpdate({});
      }
    };

    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  const setLang = useCallback((nextLang) => {
    const resolved = nextLang === 'EN' ? 'EN' : 'ID';
    setLangState(resolved);
    updateAppearancePreference({ lang: resolved });
  }, []);

  const setDarkMode = useCallback((nextDarkOrUpdater) => {
    setDarkModeState((prev) => {
      const resolved =
        typeof nextDarkOrUpdater === 'function'
          ? Boolean(nextDarkOrUpdater(prev))
          : Boolean(nextDarkOrUpdater);
      applyThemeToDocument(resolved);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, resolved ? 'dark' : 'light');
      } catch {
        // Ignore storage restrictions.
      }
      updateAppearancePreference({ darkMode: resolved });
      return resolved;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, [setDarkMode]);

  const value = useMemo(
    () => ({
      theme: darkMode ? 'dark' : 'light',
      darkMode,
      setDarkMode,
      toggleTheme,
      lang,
      setLang,
    }),
    [darkMode, setDarkMode, toggleTheme, lang, setLang],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
