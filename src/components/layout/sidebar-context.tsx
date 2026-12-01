'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { CurrentUser } from '@/lib/api';

export type SecondarySidebarMode = 'expanded' | 'compact' | 'hidden';

const DEFAULT_USER: CurrentUser = { name: 'User', email: '', avatar: null };

interface SidebarContextType {
  isSecondaryCollapsed: boolean;
  secondaryMode: SecondarySidebarMode;
  toggleSecondarySidebar: () => void;
  setSecondaryCollapsed: (collapsed: boolean) => void;
  setSecondaryMode: (mode: SecondarySidebarMode) => void;
  isMobileOpen: boolean;
  closeMobile: () => void;
  toggleMobile: () => void;
  currentUser: CurrentUser;
  setCurrentUser: React.Dispatch<React.SetStateAction<CurrentUser>>;
}

const SidebarContext = createContext<SidebarContextType>({
  isSecondaryCollapsed: false,
  secondaryMode: 'expanded',
  toggleSecondarySidebar: () => {},
  setSecondaryCollapsed: () => {},
  setSecondaryMode: () => {},
  isMobileOpen: false,
  closeMobile: () => {},
  toggleMobile: () => {},
  currentUser: DEFAULT_USER,
  setCurrentUser: () => {},
});

function persistSecondaryMode(mode: SecondarySidebarMode) {
  try {
    localStorage.setItem('tuntas_secondary_sidebar_mode', mode);
    localStorage.setItem('tuntas_secondary_sidebar_collapsed', String(mode !== 'expanded'));
    localStorage.setItem('tuntas_sidebar_collapsed', String(mode !== 'expanded'));
  } catch {
    // ignore storage errors
  }
}

export function SidebarProvider({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser?: CurrentUser | null;
}) {
  const [secondaryMode, setSecondaryModeState] = useState<SecondarySidebarMode>('expanded');
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser>(() => {
    if (initialUser) return initialUser;
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('tuntas_user');
        if (stored && stored !== 'undefined') {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            return {
              id: parsed.id,
              name: parsed.name || 'User',
              email: parsed.email || '',
              avatar: parsed.avatar ?? null,
            };
          }
        }
      } catch {
        // ignore
      }
    }
    return DEFAULT_USER;
  });

  useEffect(() => {
    if (initialUser) {
      setCurrentUser(initialUser);
    }
  }, [initialUser]);

  useEffect(() => {
    try {
      const savedMode = localStorage.getItem('tuntas_secondary_sidebar_mode') as SecondarySidebarMode | null;
      const savedSecondary = localStorage.getItem('tuntas_secondary_sidebar_collapsed');
      const legacySaved = localStorage.getItem('tuntas_sidebar_collapsed');

      if (savedMode === 'expanded' || savedMode === 'compact' || savedMode === 'hidden') {
        setSecondaryModeState(savedMode);
      } else if (savedSecondary !== null) {
        setSecondaryModeState(savedSecondary === 'true' ? 'compact' : 'expanded');
      } else if (legacySaved !== null) {
        setSecondaryModeState(legacySaved === 'true' ? 'compact' : 'expanded');
      }
    } catch {
      // ignore
    }

    const handleProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<Partial<CurrentUser>>).detail;
      if (!detail) return;
      setCurrentUser((prev) => ({
        ...prev,
        ...(detail.name ? { name: detail.name } : {}),
        ...(detail.email ? { email: detail.email } : {}),
        ...(detail.avatar !== undefined ? { avatar: detail.avatar } : {}),
      }));
    };

    window.addEventListener('tuntas:profile-updated', handleProfileUpdated);
    return () => window.removeEventListener('tuntas:profile-updated', handleProfileUpdated);
  }, []);

  const setSecondaryMode = useCallback((mode: SecondarySidebarMode) => {
    setSecondaryModeState(mode);
    persistSecondaryMode(mode);
  }, []);

  const toggleSecondarySidebar = useCallback(() => {
    setSecondaryModeState((prev) => {
      const next: SecondarySidebarMode = prev === 'expanded' ? 'compact' : 'expanded';
      persistSecondaryMode(next);
      return next;
    });
  }, []);

  const setSecondaryCollapsed = useCallback(
    (collapsed: boolean) => setSecondaryMode(collapsed ? 'compact' : 'expanded'),
    [setSecondaryMode]
  );

  const closeMobile = useCallback(() => setIsMobileOpen(false), []);
  const toggleMobile = useCallback(() => setIsMobileOpen((prev) => !prev), []);

  return (
    <SidebarContext.Provider
      value={{
        isSecondaryCollapsed: secondaryMode !== 'expanded',
        secondaryMode,
        toggleSecondarySidebar,
        setSecondaryCollapsed,
        setSecondaryMode,
        isMobileOpen,
        closeMobile,
        toggleMobile,
        currentUser,
        setCurrentUser,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  return useContext(SidebarContext);
}
