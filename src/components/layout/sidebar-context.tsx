'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface SidebarContextType {
  // Primary Sidebar state
  isPrimaryCollapsed: boolean;
  togglePrimarySidebar: () => void;
  setPrimaryCollapsed: (collapsed: boolean) => void;

  // Secondary Sidebar state (compatible with legacy isCollapsed)
  isCollapsed: boolean;
  isSecondaryCollapsed: boolean;
  toggleSidebar: () => void;
  toggleSecondarySidebar: () => void;
  setCollapsed: (collapsed: boolean) => void;
  setSecondaryCollapsed: (collapsed: boolean) => void;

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
  toggleSidebar: () => {},
  toggleSecondarySidebar: () => {},
  setCollapsed: () => {},
  setSecondaryCollapsed: () => {},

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
  const [isSecondaryCollapsed, setIsSecondaryCollapsed] = useState<boolean>(false);
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

  // Restore persistence on client mount
  useEffect(() => {
    try {
      const savedSecondary = localStorage.getItem('tuntas_secondary_sidebar_collapsed');
      const legacySaved = localStorage.getItem('tuntas_sidebar_collapsed');
      if (savedSecondary !== null) {
        setIsSecondaryCollapsed(savedSecondary === 'true');
      } else if (legacySaved !== null) {
        setIsSecondaryCollapsed(legacySaved === 'true');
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

  // Secondary Sidebar handlers (sync with isCollapsed for backward compatibility)
  const toggleSecondarySidebar = useCallback(() => {
    setIsSecondaryCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tuntas_secondary_sidebar_collapsed', String(next));
        localStorage.setItem('tuntas_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setSecondaryCollapsed = useCallback((collapsed: boolean) => {
    setIsSecondaryCollapsed(collapsed);
    try {
      localStorage.setItem('tuntas_secondary_sidebar_collapsed', String(collapsed));
      localStorage.setItem('tuntas_sidebar_collapsed', String(collapsed));
    } catch {
      // ignore
    }
  }, []);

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
        toggleSidebar: toggleSecondarySidebar,
        toggleSecondarySidebar,
        setCollapsed: setSecondaryCollapsed,
        setSecondaryCollapsed,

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
