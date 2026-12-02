import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
  updateAppearancePreference,
} from '../services/outletSettingsService';
import {
  applyThemeToDocument,
  resolveEffectiveTheme,
  THEME_STORAGE_KEY,
  ThemeContext,
  writeStoredTheme,
} from './themeStore';

export function ThemeProvider({ children }) {
  const [lang, setLangState] = useState(
    () => getOutletSettings()?.system?.lang || 'ID',
  );
  const [theme, setThemeState] = useState(() => resolveEffectiveTheme());
  const darkMode = theme === 'dark';

  useLayoutEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    const handleSettingsUpdate = (event) => {
      const next = event?.detail || getOutletSettings();
      if (next?.system?.lang) {
        const nextLang = next.system.lang === 'EN' ? 'EN' : 'ID';
        setLangState((prev) => (prev === nextLang ? prev : nextLang));
      }
    };

    const handleStorageSync = (event) => {
      if (
        event.key === THEME_STORAGE_KEY &&
        (event.newValue === 'dark' || event.newValue === 'light')
      ) {
        applyThemeToDocument(event.newValue);
        setThemeState(event.newValue);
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

  const setTheme = useCallback((nextThemeOrUpdater) => {
    setThemeState((prevTheme) => {
      const candidate =
        typeof nextThemeOrUpdater === 'function'
          ? nextThemeOrUpdater(prevTheme)
          : nextThemeOrUpdater;
      const resolved =
        candidate === 'dark' || candidate === true ? 'dark' : 'light';

      writeStoredTheme(resolved);
      applyThemeToDocument(resolved);
      updateAppearancePreference({ darkMode: resolved === 'dark' });
      return resolved;
    });
  }, []);

  const setDarkMode = useCallback(
    (nextDarkOrUpdater) => {
      setTheme((prevTheme) => {
        const prevDark = prevTheme === 'dark';
        const resolvedDark =
          typeof nextDarkOrUpdater === 'function'
            ? Boolean(nextDarkOrUpdater(prevDark))
            : Boolean(nextDarkOrUpdater);
        return resolvedDark ? 'dark' : 'light';
      });
    },
    [setTheme],
  );

  const toggleTheme = useCallback(() => {
    setTheme((prevTheme) => (prevTheme === 'dark' ? 'light' : 'dark'));
  }, [setTheme]);

  const value = useMemo(
    () => ({
      theme,
      darkMode,
      setTheme,
      setDarkMode,
      toggleTheme,
      lang,
      setLang,
    }),
    [theme, darkMode, setTheme, setDarkMode, toggleTheme, lang, setLang],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
