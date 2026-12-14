import React, { createContext, useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS, THEME_MODES } from '../utils/constants';

export const ThemeContext = createContext(null);

function readStoredTheme() {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.THEME);
    if (val === THEME_MODES.LIGHT || val === THEME_MODES.DARK) return val;
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
  return null;
}

function getSystemTheme() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return THEME_MODES.LIGHT;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? THEME_MODES.DARK
    : THEME_MODES.LIGHT;
}

function applyThemeToDocument(themeMode) {
  if (typeof document === 'undefined') return;
  const isDark = themeMode === THEME_MODES.DARK;
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [hasStoredPreference, setHasStoredPreference] = useState(() => Boolean(readStoredTheme()));
  const [theme, setThemeState] = useState(() => readStoredTheme() || getSystemTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  // Enable subtle transitions only after initial mount so page loads never flash
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;
    const raf = window.requestAnimationFrame(() => {
      document.documentElement.classList.add('theme-transitions');
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Follow OS theme changes if user hasn't chosen a manual override, and sync cross-tab changes
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const handleMediaChange = (e) => {
      if (!readStoredTheme()) {
        setThemeState(e.matches ? THEME_MODES.DARK : THEME_MODES.LIGHT);
      }
    };

    const handleStorage = (e) => {
      if (e.key !== STORAGE_KEYS.THEME) return;
      const next = e.newValue;
      if (next === THEME_MODES.LIGHT || next === THEME_MODES.DARK) {
        setHasStoredPreference(true);
        setThemeState(next);
      } else {
        setHasStoredPreference(false);
        setThemeState(getSystemTheme());
      }
    };

    mediaQuery?.addEventListener?.('change', handleMediaChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mediaQuery?.removeEventListener?.('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const resolved = nextTheme === THEME_MODES.DARK ? THEME_MODES.DARK : THEME_MODES.LIGHT;
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, resolved);
    } catch {
      // Ignore storage errors
    }
    setHasStoredPreference(true);
    setThemeState(resolved);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === THEME_MODES.DARK ? THEME_MODES.LIGHT : THEME_MODES.DARK);
  }, [theme, setTheme]);

  const resetToSystem = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.THEME);
    } catch {
      // Ignore storage errors
    }
    setHasStoredPreference(false);
    setThemeState(getSystemTheme());
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === THEME_MODES.DARK,
        hasStoredPreference,
        setTheme,
        toggleTheme,
        resetToSystem,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
