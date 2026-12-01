'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  History,
  UserPlus,
  ChevronDown,
  Menu,
  User,
  Settings,
  LogOut,
  Sun,
  Moon,
  Monitor,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import api, { clearApiCache } from '@/lib/api';
import { useTheme } from '@/components/theme/ThemeProvider';
import { dropdown } from '@/lib/animations';
import { useSidebar } from './sidebar-context';
import { ActivityDrawer } from './ActivityDrawer';
import { InviteModal } from './InviteModal';
import {
  NotificationBell,
  NotificationDropdown,
  NotificationCenter,
  useNotifications,
} from '@/components/notifications/NotificationCenter';

// Centralized Route Meta Configuration
const ROUTE_META: Record<string, { title: string; parent: string }> = {
  dashboard: { title: 'Dashboard', parent: 'Workspace' },
  notifications: { title: 'Notifications', parent: 'Workspace' },
  tasks: { title: 'Tasks', parent: 'Workspace' },
  notes: { title: 'Notes', parent: 'Workspace' },
  reports: { title: 'Reports', parent: 'Workspace' },
  calendar: { title: 'Calendar', parent: 'Workspace' },
  projects: { title: 'Projects', parent: 'Management' },
  habits: { title: 'Habits', parent: 'Management' },
  goals: { title: 'Goals', parent: 'Management' },
  learning: { title: 'Learning Management', parent: 'Learning' },
  examinations: { title: 'Examinations', parent: 'Learning' },
  analytics: { title: 'Analytics', parent: 'Insights' },
  settings: { title: 'Settings', parent: 'Support' },
  categories: { title: 'Categories & Tags', parent: 'Workspace' },
};

type DropdownType = 'notifications' | 'profile' | null;

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { toggleMobile, isSecondaryCollapsed, toggleSecondarySidebar } = useSidebar();
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

  const [userName, setUserName] = useState('User');
  const [userEmail, setUserEmail] = useState('');
  const [userAvatar, setUserAvatar] = useState<string | null>(null);

  // Single source of truth for mutual exclusion of dropdowns
  const [activeDropdown, setActiveDropdown] = useState<DropdownType>(null);

  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isNotifCenterOpen, setIsNotifCenterOpen] = useState(false);

  const { unreadCount, refresh: refreshNotifs } = useNotifications();

  // Anchors for outside-click and positioning
  const notifAnchorRef = useRef<HTMLDivElement>(null);
  const themeAnchorRef = useRef<HTMLDivElement>(null);
  const profileAnchorRef = useRef<HTMLDivElement>(null);

  // Load real authenticated user profile
  const loadUser = useCallback(async () => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('tuntas_user');
      if (stored && stored !== 'undefined') {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            if (parsed.name) setUserName(parsed.name);
            if (parsed.email) setUserEmail(parsed.email);
            if (parsed.avatar !== undefined) setUserAvatar(parsed.avatar);
          }
        } catch {
          // ignore
        }
      }
    }

    try {
      const res = await api.get('/auth/me');
      if (res.data?.success && res.data.data) {
        const u = res.data.data;
        if (u.name) setUserName(u.name);
        if (u.email) setUserEmail(u.email);
        if (u.avatar !== undefined) setUserAvatar(u.avatar);
        localStorage.setItem('tuntas_user', JSON.stringify(u));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadUser();

    // Listen to profile update events dispatched from Settings
    const handleProfileUpdated = (e: any) => {
      if (e.detail?.name) setUserName(e.detail.name);
      if (e.detail?.email) setUserEmail(e.detail.email);
      if (e.detail?.avatar !== undefined) setUserAvatar(e.detail.avatar);
    };

    window.addEventListener('tuntas:profile-updated', handleProfileUpdated);
    return () => {
      window.removeEventListener('tuntas:profile-updated', handleProfileUpdated);
    };
  }, [loadUser]);

  // Click outside and Escape key handler for coordinated mutual exclusion
  useEffect(() => {
    if (!activeDropdown) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !notifAnchorRef.current?.contains(target) &&
        !themeAnchorRef.current?.contains(target) &&
        !profileAnchorRef.current?.contains(target)
      ) {
        setActiveDropdown(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeDropdown]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('tuntas_token');
      localStorage.removeItem('tuntas_user');
      clearApiCache();
      router.replace('/login');
    }
  };

  // Determine title & breadcrumb parent from centralized config
  const cleanPath = pathname?.replace(/^\//, '') || 'dashboard';
  const segments = cleanPath.split('/');
  const rootSegment = segments[0] || 'dashboard';

  let title = ROUTE_META[rootSegment]?.title || rootSegment.charAt(0).toUpperCase() + rootSegment.slice(1);
  let parent = ROUTE_META[rootSegment]?.parent || 'Workspace';

  // Handle nested exam routes
  if (rootSegment === 'examinations' && segments.length > 1) {
    if (segments[1] === 'take') {
      title = 'Assessment in Progress';
      parent = 'Examinations';
    } else if (segments[1] === 'review') {
      title = 'Assessment Review';
      parent = 'Examinations';
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 flex flex-col border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black theme-transition">
        {/* Single Sleek Top Bar matching exact design concept */}
        <div className="flex items-center justify-between px-4 sm:px-6 md:px-8 py-3">
          {/* Left: Mobile Trigger & Responsive Route Title with Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Hamburger Menu Button */}
            <button
              type="button"
              onClick={toggleMobile}
              aria-label="Buka Menu Navigasi"
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer shrink-0"
              title="Buka Navigasi"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            {/* Desktop Secondary Sidebar Toggle Button (matching [|] icon in reference image) */}
            <button
              type="button"
              onClick={toggleSecondarySidebar}
              title={isSecondaryCollapsed ? 'Buka Panel Kontekstual' : 'Ciutkan Panel Kontekstual'}
              aria-label="Toggle Secondary Navigation"
              className="hidden lg:inline-flex items-center justify-center h-8.5 w-8.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer shrink-0"
            >
              {isSecondaryCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 dark:text-neutral-500 font-medium truncate">
                <span>{parent}</span>
                <span>/</span>
                <span className="font-semibold text-neutral-700 dark:text-neutral-300 truncate">{title}</span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-foreground tracking-tight truncate leading-tight">
                {title}
              </h1>
            </div>
          </div>

          {/* Right: Exact order: 1. Notification Bell, 2. Theme Toggle, 3. User Profile */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Quick Action: Invite Collaborators */}
            <button
              type="button"
              onClick={() => setIsInviteOpen(true)}
              title="Undang Rekan Tim (Invite People)"
              aria-label="Undang Rekan Tim"
              className="p-2 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-opacity hover:opacity-80 rounded-lg cursor-pointer select-none"
            >
              <UserPlus className="h-4.5 w-4.5 stroke-[1.75]" />
            </button>

            {/* 1. Notification Bell (Frameless, hover opacity) */}
            <div className="relative" ref={notifAnchorRef}>
              <NotificationBell
                unreadCount={unreadCount}
                ariaExpanded={activeDropdown === 'notifications'}
                onClick={() =>
                  setActiveDropdown((prev) => (prev === 'notifications' ? null : 'notifications'))
                }
              />
              <NotificationDropdown
                isOpen={activeDropdown === 'notifications'}
                onClose={() => setActiveDropdown(null)}
                onOpenCenter={() => {
                  setActiveDropdown(null);
                  setIsNotifCenterOpen(true);
                }}
                anchorRef={notifAnchorRef}
              />
            </div>

            {/* 2. Theme Toggle (Frameless, single icon, direct 1-click toggle) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={`Ganti ke mode ${theme === 'dark' ? 'Terang (Putih)' : 'Gelap'}`}
              aria-label="Ganti Mode Tema Terang/Gelap"
              className="p-2 text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400 rounded-lg cursor-pointer select-none"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={theme}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.12 }}
                >
                  {theme === 'dark' ? (
                    <Moon className="h-5 w-5 stroke-[1.75]" />
                  ) : (
                    <Sun className="h-5 w-5 stroke-[1.75]" />
                  )}
                </motion.div>
              </AnimatePresence>
            </button>

            {/* 3. User Profile (Frameless, transparent avatar + name + chevron) */}
            <div className="relative" ref={profileAnchorRef}>
              <button
                type="button"
                onClick={() =>
                  setActiveDropdown((prev) => (prev === 'profile' ? null : 'profile'))
                }
                title={userName ? `Profil (${userName})` : 'Menu Pengguna'}
                aria-label="Menu Pengguna"
                aria-haspopup="menu"
                aria-expanded={activeDropdown === 'profile'}
                className="flex items-center gap-2 p-1 text-neutral-800 dark:text-neutral-200 hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400 rounded-lg cursor-pointer select-none"
              >
                {userAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={userAvatar}
                    alt={userName}
                    className="h-7 w-7 rounded-full object-cover shrink-0"
                    onError={() => setUserAvatar(null)}
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-xs shrink-0">
                    {userName
                      ? userName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()
                      : 'AP'}
                  </div>
                )}
                <span className="text-sm font-medium text-foreground hidden sm:inline max-w-[120px] truncate">
                  {userName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-neutral-400 hidden sm:inline shrink-0" />
              </button>

              {/* Profile Dropdown Menu: Strictly 100% Opaque Solid Background */}
              <AnimatePresence>
                {activeDropdown === 'profile' && (
                  <motion.div
                    role="menu"
                    aria-orientation="vertical"
                    variants={dropdown}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 top-full mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] p-2 shadow-2xl z-50 text-xs space-y-1 opacity-100 ring-1 ring-black/5 dark:ring-white/10"
                    style={{ backgroundColor: theme === 'dark' ? '#171717' : '#FFFFFF' }}
                  >
                    <div className="px-3 py-2 border-b border-neutral-200 dark:border-neutral-800 mb-1">
                      <p className="font-bold text-foreground truncate">{userName}</p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                        {userEmail || 'Active User'}
                      </p>
                    </div>

                    <Link
                      href="/settings"
                      onClick={() => setActiveDropdown(null)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                    >
                      <User className="h-4 w-4 text-neutral-400" />
                      <span>My Profile</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveDropdown(null);
                        setIsInviteOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition text-left cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4 text-neutral-400" />
                      <span>Invite Collaborators</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveDropdown(null);
                        setIsActivityOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition text-left cursor-pointer"
                    >
                      <History className="h-4 w-4 text-neutral-400" />
                      <span>Activity Log</span>
                    </button>

                    <Link
                      href="/settings"
                      onClick={() => setActiveDropdown(null)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                    >
                      <Settings className="h-4 w-4 text-neutral-400" />
                      <span>Account Settings</span>
                    </Link>

                    <div className="border-t border-neutral-200 dark:border-neutral-800 my-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDropdown(null);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer text-left font-semibold"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Notification Center Full Modal */}
      <NotificationCenter
        isOpen={isNotifCenterOpen}
        onClose={() => {
          setIsNotifCenterOpen(false);
          refreshNotifs();
        }}
      />

      {/* Activity Drawer Component */}
      <ActivityDrawer isOpen={isActivityOpen} onClose={() => setIsActivityOpen(false)} />

      {/* Invite People Honest Modal */}
      <InviteModal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} />
    </>
  );
}
