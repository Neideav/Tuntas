'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';

export type Theme = 'light' | 'dark' | 'cyber';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [mounted, setMounted] = useState(false);

  // Apply theme classes and attributes to <html>
  const applyThemeToDOM = useCallback((newTheme: Theme) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    root.classList.remove('light', 'dark', 'cyber');
    root.classList.add(newTheme);
    root.setAttribute('data-theme', newTheme);
  }, []);

  // Initialize theme from localStorage or system preference
  useEffect(() => {
    setMounted(true);
    let initialTheme: Theme = 'light';

    const storedTheme = localStorage.getItem('tuntas_theme') as Theme | null;
    if (storedTheme && ['light', 'dark', 'cyber'].includes(storedTheme)) {
      initialTheme = storedTheme;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      initialTheme = 'dark';
    }

    setThemeState(initialTheme);
    applyThemeToDOM(initialTheme);

    // Sync from backend user_settings if authenticated
    const token = localStorage.getItem('tuntas_token');
    if (token) {
      api.get('/settings')
        .then((res) => {
          const backendTheme = res.data?.data?.theme as Theme | undefined;
          if (backendTheme && ['light', 'dark', 'cyber'].includes(backendTheme)) {
            setThemeState(backendTheme);
            localStorage.setItem('tuntas_theme', backendTheme);
            applyThemeToDOM(backendTheme);
          }
        })
        .catch(() => {
          // Fallback to local theme silently
        });
    }
  }, [applyThemeToDOM]);

  const setTheme = useCallback(
    (newTheme: Theme) => {
      setThemeState(newTheme);
      if (typeof window !== 'undefined') {
        localStorage.setItem('tuntas_theme', newTheme);
        applyThemeToDOM(newTheme);

        // Notify other components of theme update
        window.dispatchEvent(
          new CustomEvent('tuntas:theme-changed', {
            detail: { theme: newTheme },
          })
        );

        // Sync with backend asynchronously if authenticated
        const token = localStorage.getItem('tuntas_token');
        if (token) {
          api.put('/settings', { theme: newTheme }).catch(() => {});
        }
      }
    },
    [applyThemeToDOM]
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
