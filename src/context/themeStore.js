import { createContext, useContext } from 'react';

export const THEME_STORAGE_KEY = 'pumpkinut_theme';
export const LEGACY_THEME_STORAGE_KEY = 'pumpkinut_theme_v1';

export function readStoredTheme() {
  if (typeof window === 'undefined') return null;
  try {
    const primary = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (primary === 'dark' || primary === 'light') {
      return primary;
    }
    const legacy = window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy === 'dark' || legacy === 'light') {
      window.localStorage.setItem(THEME_STORAGE_KEY, legacy);
      return legacy;
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
  return null;
}

export function resolveEffectiveTheme() {
  return readStoredTheme() || 'light';
}

export function writeStoredTheme(nextTheme) {
  if (typeof window === 'undefined') return;
  const resolved = nextTheme === 'dark' ? 'dark' : 'light';
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, resolved);
    window.localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

export function applyThemeToDocument(nextTheme) {
  if (typeof document === 'undefined') return;
  const isDark = nextTheme === 'dark' || nextTheme === true;
  const themeLabel = isDark ? 'dark' : 'light';
  const scheme = isDark ? 'dark' : 'only light';
  const root = document.documentElement;
  root.classList.remove('theme-transitioning');
  root.classList.toggle('dark', isDark);
  root.dataset.theme = themeLabel;
  root.style.colorScheme = scheme;

  const metaScheme = document.getElementById('app-color-scheme');
  if (metaScheme) {
    metaScheme.setAttribute('content', scheme);
  }
}

export function mergeWithBrowserThemePreference(settings) {
  if (!settings || typeof settings !== 'object') return settings;
  const storedTheme = readStoredTheme();
  if (!storedTheme) return settings;
  return {
    ...settings,
    system: {
      ...(settings.system || {}),
      darkMode: storedTheme === 'dark',
    },
  };
}

export const ThemeContext = createContext({
  theme: 'light',
  darkMode: false,
  setTheme: () => {},
  setDarkMode: () => {},
  toggleTheme: () => {},
  lang: 'ID',
  setLang: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}
