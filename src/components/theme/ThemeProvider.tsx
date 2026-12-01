'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import api, { getCachedData } from '@/lib/api';

export type Theme = 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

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
 * Apply theme classes and attributes cleanly to <html> element.
 */
function applyThemeToDOM(theme: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  root.classList.remove('light', 'dark');
  root.classList.add(theme);
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-theme-preference', theme);
  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [mounted, setMounted] = useState(false);

  // Initialize theme from storage (strictly 'light' or 'dark', default is 'light')
  useEffect(() => {
    setMounted(true);

    let initialTheme: Theme = 'light';
    const stored = localStorage.getItem('tuntas_theme');
    if (stored === 'dark') {
      initialTheme = 'dark';
    } else {
      // Normalize 'cyber', 'system', null, or any legacy value to 'light' (putih)
      initialTheme = 'light';
      localStorage.setItem('tuntas_theme', 'light');
    }

    setThemeState(initialTheme);
    applyThemeToDOM(initialTheme);

    // Initial sync with backend if authenticated:
    // If local preference exists, ensure backend is synced; if not, adopt backend preference
    const token = localStorage.getItem('tuntas_token');
    const hasLocal = stored === 'dark' || stored === 'light';
    if (token && !hasLocal) {
      const cached = getCachedData<{ theme?: string }>('/settings');
      if (cached?.theme === 'dark' || cached?.theme === 'light') {
        setThemeState(cached.theme);
        localStorage.setItem('tuntas_theme', cached.theme);
        applyThemeToDOM(cached.theme);
      } else {
        api.get('/settings')
          .then((res) => {
            const backendTheme = res.data?.data?.theme;
            if (backendTheme === 'dark' || backendTheme === 'light') {
              setThemeState(backendTheme);
              localStorage.setItem('tuntas_theme', backendTheme);
              applyThemeToDOM(backendTheme);
            }
          })
          .catch(() => {
            // Gracefully continue with local preference
          });
      }
    }
  }, []);

  // Multi-tab synchronization via storage event
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'tuntas_theme' && e.newValue) {
        const nextTheme: Theme = e.newValue === 'dark' ? 'dark' : 'light';
        setThemeState(nextTheme);
        applyThemeToDOM(nextTheme);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Set theme function with persistence and backend sync
  const setTheme = useCallback((newTheme: Theme) => {
    const validTheme: Theme = newTheme === 'dark' ? 'dark' : 'light';

    setThemeState(validTheme);

    if (typeof window !== 'undefined') {
      localStorage.setItem('tuntas_theme', validTheme);
      applyThemeToDOM(validTheme);

      window.dispatchEvent(
        new CustomEvent('tuntas:theme-changed', {
          detail: { theme: validTheme, resolvedTheme: validTheme },
        })
      );

      // Asynchronously sync to backend if user is logged in
      const token = localStorage.getItem('tuntas_token');
      if (token) {
        api.put('/settings', { theme: validTheme }).catch(() => {
          // Graceful fallback: local preference remains valid
        });
      }
    }
  }, []);

  // Simple, direct toggle between light (putih) and dark (gelap) modes
  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const contextValue = useMemo(
    () => ({
      theme,
      resolvedTheme: theme,
      setTheme,
      toggleTheme,
      mounted,
    }),
    [theme, setTheme, toggleTheme, mounted]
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
