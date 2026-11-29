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
} from 'lucide-react';
import api from '@/lib/api';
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

type DropdownType = 'notifications' | 'theme' | 'profile' | null;

const THEME_OPTIONS: Array<{
  id: 'light' | 'dark' | 'system';
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'light', label: 'Terang', sublabel: 'Putih bersih', icon: Sun },
  { id: 'dark', label: 'Gelap', sublabel: 'Nuansa gelap', icon: Moon },
  { id: 'system', label: 'Sistem', sublabel: 'Ikuti perangkat', icon: Monitor },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { toggleMobile } = useSidebar();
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
      <header className="sticky top-0 z-30 flex flex-col border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md theme-transition">
        {/* Row 1: Mobile Hamburger & Title on left, Notification Bell, Theme Switcher, and User Profile on right */}
        <div className="flex items-center justify-between px-4 sm:px-6 md:px-8 pt-4 pb-2">
          {/* Left: Mobile Trigger & Responsive Route Title */}
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Hamburger Menu Button */}
            <button
              type="button"
              onClick={toggleMobile}
              aria-label="Buka Menu Navigasi"
              className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition shadow-2xs cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              title="Buka Navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                {title}
              </h1>
            </div>
          </div>

          {/* Right: Exact order: 1. Notification Bell, 2. Theme Toggle, 3. User Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* 1. Notification Bell */}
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

            {/* 2. Theme Toggle (Direct 1-Click Toggle between Light & Dark + Menu Dropdown) */}
            <div className="relative flex items-center" ref={themeAnchorRef}>
              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 shadow-2xs">
                <button
                  type="button"
                  onClick={toggleTheme}
                  title={`Klik untuk ganti ke mode ${resolvedTheme === 'dark' ? 'Terang (Putih)' : 'Gelap'}`}
                  aria-label="Ganti Mode Tema Terang/Gelap"
                  className="relative inline-flex items-center justify-center h-9 w-9 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white rounded-l-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition cursor-pointer select-none"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={theme === 'system' ? 'system' : resolvedTheme}
                      initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
                      transition={{ duration: 0.15 }}
                    >
                      {theme === 'system' ? (
                        <Monitor className="h-4 w-4 text-sky-500" />
                      ) : resolvedTheme === 'dark' ? (
                        <Moon className="h-4 w-4 text-indigo-400" />
                      ) : (
                        <Sun className="h-4 w-4 text-amber-500" />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === 'theme' ? null : 'theme'))}
                  title="Pilihan Tema (Terang, Gelap, Sistem)"
                  aria-label="Buka Menu Tema"
                  aria-haspopup="menu"
                  aria-expanded={activeDropdown === 'theme'}
                  className="h-9 px-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-r-xl border-l border-slate-200 dark:border-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition cursor-pointer"
                >
                  <ChevronDown className="h-3 w-3" />
                </button>
              </div>

              {/* Theme Dropdown Menu */}
              <AnimatePresence>
                {activeDropdown === 'theme' && (
                  <motion.div
                    role="menu"
                    aria-orientation="vertical"
                    variants={dropdown}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-2xl z-50 text-xs space-y-0.5"
                  >
                    <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      Tema Tuntas
                    </div>
                    {THEME_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const isSelected = theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setTheme(opt.id);
                            setActiveDropdown(null);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                            isSelected
                              ? 'bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 ${
                                opt.id === 'light'
                                  ? 'text-amber-500'
                                  : opt.id === 'dark'
                                  ? 'text-indigo-400'
                                  : 'text-sky-500'
                              }`}
                            />
                            <div>
                              <p className="leading-tight">{opt.label}</p>
                              <p className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                                {opt.sublabel}
                              </p>
                            </div>
                          </div>
                          {isSelected && <Check className="h-3.5 w-3.5 text-sky-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 3. User Profile Button & Dropdown */}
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
                className="flex items-center gap-2 h-9 px-1.5 sm:px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition shadow-2xs cursor-pointer select-none"
              >
                {userAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={userAvatar}
                    alt={userName}
                    className="h-6 w-6 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                    onError={() => setUserAvatar(null)}
                  />
                ) : (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 dark:bg-slate-700 text-white font-bold text-[10px] ring-1 ring-slate-200 dark:ring-slate-600 shadow-2xs shrink-0">
                    {userName
                      ? userName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()
                      : 'U'}
                  </div>
                )}
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 hidden sm:inline max-w-[110px] truncate">
                  {userName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden sm:inline shrink-0" />
              </button>

              {/* Profile Dropdown Menu */}
              <AnimatePresence>
                {activeDropdown === 'profile' && (
                  <motion.div
                    role="menu"
                    aria-orientation="vertical"
                    variants={dropdown}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="absolute right-0 top-full mt-1.5 w-56 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-2xl z-50 text-xs space-y-1"
                  >
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <p className="font-bold text-slate-900 dark:text-white truncate">{userName}</p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                        {userEmail || 'Active User'}
                      </p>
                    </div>

                    <Link
                      href="/settings"
                      onClick={() => setActiveDropdown(null)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      <User className="h-4 w-4 text-slate-400" />
                      <span>My Profile</span>
                    </Link>

                    <Link
                      href="/settings"
                      onClick={() => setActiveDropdown(null)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      <Settings className="h-4 w-4 text-slate-400" />
                      <span>Account Settings</span>
                    </Link>

                    <div className="border-t border-slate-100 dark:border-slate-800 my-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDropdown(null);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer text-left font-semibold"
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

        {/* Row 2: Centralized Breadcrumbs on left, Real Activity & Invite actions on right */}
        <div className="flex items-center justify-between px-4 sm:px-6 md:px-8 pb-3.5">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 font-medium truncate pr-2">
            <span>{parent}</span>
            <span>/</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{title}</span>
          </div>

          {/* Right Tools: Activity & Invite People */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Real Activity Button */}
            <button
              type="button"
              onClick={() => setIsActivityOpen(true)}
              title="Buka Catatan Aktivitas & Audit Trail"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <History className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <span>Activity</span>
            </button>

            {/* Invite People Button */}
            <button
              type="button"
              onClick={() => setIsInviteOpen(true)}
              title="Kolaborasi Workspace & Proyek"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 px-2 sm:px-2.5 py-1.5 rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Invite People</span>
            </button>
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
