import { createContext, useContext } from 'react';

export const THEME_STORAGE_KEY = 'pumpkinut_theme_v1';

export const ThemeContext = createContext({
  theme: 'light',
  darkMode: false,
  setDarkMode: () => {},
  toggleTheme: () => {},
  lang: 'ID',
  setLang: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}
