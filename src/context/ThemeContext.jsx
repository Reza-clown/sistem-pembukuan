import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {
  applyThemeToDocument,
  LANG_STORAGE_KEY,
  readStoredLang,
  resolveEffectiveTheme,
  THEME_CHANGED_EVENT,
  THEME_STORAGE_KEY,
  ThemeContext,
  writeStoredLang,
  writeStoredTheme,
} from './themeStore';

function notifyThemeChanged(detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail }));
}

export function ThemeProvider({ children }) {
  const [lang, setLangState] = useState(() => readStoredLang());
  const [theme, setThemeState] = useState(() => resolveEffectiveTheme());
  const darkMode = theme === 'dark';

  useLayoutEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    const handleStorageSync = (event) => {
      if (
        event.key === THEME_STORAGE_KEY &&
        (event.newValue === 'dark' || event.newValue === 'light')
      ) {
        applyThemeToDocument(event.newValue);
        setThemeState(event.newValue);
      } else if (
        event.key === LANG_STORAGE_KEY &&
        (event.newValue === 'ID' || event.newValue === 'EN')
      ) {
        setLangState(event.newValue);
      }
    };

    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  const setLang = useCallback((nextLang) => {
    const resolved = nextLang === 'EN' ? 'EN' : 'ID';
    writeStoredLang(resolved);
    setLangState(resolved);
    notifyThemeChanged({ lang: resolved });
  }, []);

  const setTheme = useCallback((nextThemeOrUpdater) => {
    setThemeState((prevTheme) => {
      const candidate =
        typeof nextThemeOrUpdater === 'function'
          ? nextThemeOrUpdater(prevTheme)
          : nextThemeOrUpdater;
      const resolved =
        candidate === 'dark' || candidate === true ? 'dark' : 'light';

      if (resolved === prevTheme) return prevTheme;
      writeStoredTheme(resolved);
      applyThemeToDocument(resolved);
      notifyThemeChanged({ theme: resolved, darkMode: resolved === 'dark' });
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
