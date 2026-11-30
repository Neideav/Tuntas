'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type SecondarySidebarMode = 'expanded' | 'compact' | 'hidden';

interface SidebarContextType {
  // Primary Sidebar state
  isPrimaryCollapsed: boolean;
  togglePrimarySidebar: () => void;
  setPrimaryCollapsed: (collapsed: boolean) => void;

  // Secondary Sidebar state (compatible with legacy isCollapsed)
  isCollapsed: boolean;
  isSecondaryCollapsed: boolean;
  secondaryMode: SecondarySidebarMode;
  toggleSidebar: () => void;
  toggleSecondarySidebar: () => void;
  setCollapsed: (collapsed: boolean) => void;
  setSecondaryCollapsed: (collapsed: boolean) => void;
  setSecondaryMode: (mode: SecondarySidebarMode) => void;

  // Contextual Navigation state
  activeModule: string;
  setActiveModule: (module: string) => void;
  selectedProjectId: number | null;
  setSelectedProjectId: (id: number | null) => void;

  // Mobile Drawer state
  isMobileOpen: boolean;
  openMobile: () => void;
  closeMobile: () => void;
  toggleMobile: () => void;
}

const SidebarContext = createContext<SidebarContextType>({
  isPrimaryCollapsed: false,
  togglePrimarySidebar: () => {},
  setPrimaryCollapsed: () => {},

  isCollapsed: false,
  isSecondaryCollapsed: false,
  secondaryMode: 'expanded',
  toggleSidebar: () => {},
  toggleSecondarySidebar: () => {},
  setCollapsed: () => {},
  setSecondaryCollapsed: () => {},
  setSecondaryMode: () => {},

  activeModule: 'dashboard',
  setActiveModule: () => {},
  selectedProjectId: null,
  setSelectedProjectId: () => {},

  isMobileOpen: false,
  openMobile: () => {},
  closeMobile: () => {},
  toggleMobile: () => {},
});

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [isPrimaryCollapsed, setIsPrimaryCollapsed] = useState<boolean>(false);
  const [secondaryMode, setSecondaryModeState] = useState<SecondarySidebarMode>('expanded');
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

  // Restore persistence on client mount
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem('tuntas_secondary_sidebar_mode') as SecondarySidebarMode | null;
      const savedSecondary = localStorage.getItem('tuntas_secondary_sidebar_collapsed');
      const legacySaved = localStorage.getItem('tuntas_sidebar_collapsed');

      if (savedMode && (savedMode === 'expanded' || savedMode === 'compact' || savedMode === 'hidden')) {
        setSecondaryModeState(savedMode);
      } else if (savedSecondary !== null) {
        setSecondaryModeState(savedSecondary === 'true' ? 'compact' : 'expanded');
      } else if (legacySaved !== null) {
        setSecondaryModeState(legacySaved === 'true' ? 'compact' : 'expanded');
      }

      const savedPrimary = localStorage.getItem('tuntas_primary_sidebar_collapsed');
      if (savedPrimary !== null) {
        setIsPrimaryCollapsed(savedPrimary === 'true');
      }
    } catch {
      // ignore
    }
  }, []);

  // Lock body scroll on mobile when drawer is open
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isMobileOpen) {
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      }
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      }
    };
  }, [isMobileOpen]);

  // Primary Sidebar handlers
  const togglePrimarySidebar = useCallback(() => {
    setIsPrimaryCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tuntas_primary_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setPrimaryCollapsed = useCallback((collapsed: boolean) => {
    setIsPrimaryCollapsed(collapsed);
    try {
      localStorage.setItem('tuntas_primary_sidebar_collapsed', String(collapsed));
    } catch {
      // ignore
    }
  }, []);

  // Secondary Sidebar handlers
  const setSecondaryMode = useCallback((mode: SecondarySidebarMode) => {
    setSecondaryModeState(mode);
    try {
      localStorage.setItem('tuntas_secondary_sidebar_mode', mode);
      localStorage.setItem('tuntas_secondary_sidebar_collapsed', String(mode !== 'expanded'));
      localStorage.setItem('tuntas_sidebar_collapsed', String(mode !== 'expanded'));
    } catch {
      // ignore
    }
  }, []);

  const toggleSecondarySidebar = useCallback(() => {
    setSecondaryModeState((prev) => {
      const next: SecondarySidebarMode = prev === 'expanded' ? 'compact' : 'expanded';
      try {
        localStorage.setItem('tuntas_secondary_sidebar_mode', next);
        localStorage.setItem('tuntas_secondary_sidebar_collapsed', String(next !== 'expanded'));
        localStorage.setItem('tuntas_sidebar_collapsed', String(next !== 'expanded'));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setSecondaryCollapsed = useCallback((collapsed: boolean) => {
    const next: SecondarySidebarMode = collapsed ? 'compact' : 'expanded';
    setSecondaryMode(next);
  }, [setSecondaryMode]);

  const isSecondaryCollapsed = secondaryMode !== 'expanded';

  // Mobile drawer handlers
  const openMobile = useCallback(() => setIsMobileOpen(true), []);
  const closeMobile = useCallback(() => setIsMobileOpen(false), []);
  const toggleMobile = useCallback(() => setIsMobileOpen((prev) => !prev), []);

  return (
    <SidebarContext.Provider
      value={{
        isPrimaryCollapsed,
        togglePrimarySidebar,
        setPrimaryCollapsed,

        isCollapsed: isSecondaryCollapsed,
        isSecondaryCollapsed,
        secondaryMode,
        toggleSidebar: toggleSecondarySidebar,
        toggleSecondarySidebar,
        setCollapsed: setSecondaryCollapsed,
        setSecondaryCollapsed,
        setSecondaryMode,

        activeModule,
        setActiveModule,
        selectedProjectId,
        setSelectedProjectId,

        isMobileOpen,
        openMobile,
        closeMobile,
        toggleMobile,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  return useContext(SidebarContext);
}
