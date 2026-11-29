'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import api from '@/lib/api';

export type Theme = 'light' | 'dark' | 'cyber' | 'system';
export type ResolvedTheme = 'light' | 'dark' | 'cyber';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  mounted: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  resolvedTheme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
  mounted: false,
});

/**
 * Determine the system's preferred color scheme.
 */
function getSystemPreference(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

/**
 * Apply theme classes and attributes cleanly to <html> element.
 */
function applyThemeToDOM(resolved: ResolvedTheme, preference: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  root.classList.remove('light', 'dark', 'cyber');
  root.classList.add(resolved);
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-preference', preference);
  root.style.colorScheme = resolved === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const [mounted, setMounted] = useState(false);

  // Initialize theme from storage or DOM attribute set by anti-FOIT inline script (default is strictly 'light')
  useEffect(() => {
    setMounted(true);

    let initialTheme: Theme = 'light';
    const stored = localStorage.getItem('tuntas_theme') as Theme | null;
    if (stored === 'dark' || stored === 'system') {
      initialTheme = stored;
    } else {
      // Default to light (putih) if none or legacy cyber
      initialTheme = 'light';
      localStorage.setItem('tuntas_theme', 'light');
    }

    const systemChoice = getSystemPreference();
    const initialResolved: ResolvedTheme =
      initialTheme === 'system' ? systemChoice : initialTheme;

    setThemeState(initialTheme);
    setResolvedTheme(initialResolved);
    applyThemeToDOM(initialResolved, initialTheme);

    // Initial sync from backend if authenticated
    const token = localStorage.getItem('tuntas_token');
    if (token) {
      api.get('/settings')
        .then((res) => {
          let backendTheme = res.data?.data?.theme as Theme | undefined;
          if (!backendTheme || backendTheme === 'cyber' || (backendTheme as string) === 'cyberpunk') {
            backendTheme = 'light';
          }
          if (['light', 'dark', 'system'].includes(backendTheme)) {
            setThemeState(backendTheme);
            localStorage.setItem('tuntas_theme', backendTheme);
            const resolved =
              backendTheme === 'system' ? getSystemPreference() : (backendTheme as ResolvedTheme);
            setResolvedTheme(resolved);
            applyThemeToDOM(resolved, backendTheme);
          }
        })
        .catch(() => {
          // Gracefully continue with local preference
        });
    }
  }, []);

  // Listen to OS system preference changes dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleSystemChange = (e: MediaQueryListEvent) => {
      if (theme === 'system') {
        const nextResolved: ResolvedTheme = e.matches ? 'dark' : 'light';
        setResolvedTheme(nextResolved);
        applyThemeToDOM(nextResolved, 'system');
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    return () => mediaQuery.removeEventListener('change', handleSystemChange);
  }, [theme]);

  // Multi-tab synchronization via storage event
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'tuntas_theme' && e.newValue) {
        const nextTheme = e.newValue as Theme;
        if (['light', 'dark', 'cyber', 'system'].includes(nextTheme)) {
          setThemeState(nextTheme);
          const nextResolved =
            nextTheme === 'system' ? getSystemPreference() : nextTheme;
          setResolvedTheme(nextResolved);
          applyThemeToDOM(nextResolved, nextTheme);
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Set theme function with persistence and backend sync
  const setTheme = useCallback((newTheme: Theme) => {
    if (!['light', 'dark', 'cyber', 'system'].includes(newTheme)) return;

    const nextResolved: ResolvedTheme =
      newTheme === 'system' ? getSystemPreference() : newTheme;

    setThemeState(newTheme);
    setResolvedTheme(nextResolved);

    if (typeof window !== 'undefined') {
      localStorage.setItem('tuntas_theme', newTheme);
      applyThemeToDOM(nextResolved, newTheme);

      window.dispatchEvent(
        new CustomEvent('tuntas:theme-changed', {
          detail: { theme: newTheme, resolvedTheme: nextResolved },
        })
      );

      // Asynchronously sync to backend if user is logged in
      const token = localStorage.getItem('tuntas_token');
      if (token) {
        api.put('/settings', { theme: newTheme }).catch(() => {
          // Graceful fallback: local preference remains valid
        });
      }
    }
  }, []);

  // Simple toggle between light (putih) and dark (gelap) modes
  const toggleTheme = useCallback(() => {
    if (theme === 'dark' || resolvedTheme === 'dark') {
      setTheme('light');
    } else {
      setTheme('dark');
    }
  }, [theme, resolvedTheme, setTheme]);

  const contextValue = useMemo(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
      mounted,
    }),
    [theme, resolvedTheme, setTheme, toggleTheme, mounted]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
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
