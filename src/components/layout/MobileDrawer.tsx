'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Home,
  CheckSquare,
  Calendar,
  FolderKanban,
  Flame,
  Target,
  BookOpen,
  GraduationCap,
  BarChart3,
  Settings,
  HelpCircle,
  Folder,
  Plus,
  LogOut,
  X,
  FileText,
  ClipboardCheck,
} from 'lucide-react';
import api, { clearApiCache } from '@/lib/api';
import { SPRING_TRANSITIONS } from '@/lib/animations';
import { useSidebar } from './sidebar-context';
import { HelpModal } from '@/components/ui/HelpModal';
import { showToast } from '@/components/ui/Toast';

interface NavigationItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavigationGroup {
  title: string;
  items: NavigationItem[];
}

const navigationGroups: NavigationGroup[] = [
  {
    title: 'Workspace',
    items: [
      { name: 'Dashboard', href: '/dashboard', icon: Home },
      { name: 'Tasks', href: '/tasks', icon: CheckSquare },
      { name: 'Notes', href: '/notes', icon: FileText },
      { name: 'Reports', href: '/reports', icon: ClipboardCheck },
      { name: 'Calendar', href: '/calendar', icon: Calendar },
    ],
  },
  {
    title: 'Management',
    items: [
      { name: 'Projects', href: '/projects', icon: FolderKanban },
      { name: 'Habits', href: '/habits', icon: Flame },
      { name: 'Goals', href: '/goals', icon: Target },
    ],
  },
  {
    title: 'Learning',
    items: [
      { name: 'Learning', href: '/learning', icon: BookOpen },
      { name: 'Examinations', href: '/examinations', icon: GraduationCap },
    ],
  },
  {
    title: 'Insights',
    items: [
      { name: 'Analytics', href: '/analytics', icon: BarChart3 },
    ],
  },
];

interface CategoryItem {
  id: number;
  name: string;
  color?: string;
  tasks_count?: number;
}

export function MobileDrawer() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isMobileOpen, closeMobile } = useSidebar();

  const [userName, setUserName] = useState('User');
  const [userEmail, setUserEmail] = useState('');
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Sync user profile data & categories
  const loadUserData = useCallback(async () => {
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
      const [userRes, catRes] = await Promise.allSettled([
        api.get('/auth/me'),
        api.get('/categories'),
      ]);

      if (userRes.status === 'fulfilled' && userRes.value.data?.success) {
        const u = userRes.value.data.data;
        if (u.name) setUserName(u.name);
        if (u.email) setUserEmail(u.email);
        if (u.avatar !== undefined) setUserAvatar(u.avatar);
        localStorage.setItem('tuntas_user', JSON.stringify(u));
      }

      if (catRes.status === 'fulfilled' && catRes.value.data?.success) {
        setCategories(catRes.value.data.data || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadUserData();

    const handleProfileUpdated = (e: any) => {
      if (e.detail?.name) setUserName(e.detail.name);
      if (e.detail?.email) setUserEmail(e.detail.email);
      if (e.detail?.avatar !== undefined) setUserAvatar(e.detail.avatar);
    };

    window.addEventListener('tuntas:profile-updated', handleProfileUpdated);
    return () => {
      window.removeEventListener('tuntas:profile-updated', handleProfileUpdated);
    };
  }, [loadUserData]);

  // Requirement 10: Auto-close drawer on route change
  useEffect(() => {
    if (isMobileOpen) {
      closeMobile();
    }
  }, [pathname, searchParams]);

  // Requirement 6 & 14: Lock body scroll when mobile drawer is open, restore on close or unmount
  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (isMobileOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';

      // Requirement 13: Focus the close button for accessibility
      setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 50);

      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isMobileOpen]);

  // Requirement 9: Close on Escape key press
  useEffect(() => {
    if (!isMobileOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMobile();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, closeMobile]);

  const handleLogout = async () => {
    closeMobile();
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

  const isGeneralTasksActive =
    pathname === '/tasks' && (!searchParams || !searchParams.get('category'));

  return (
    <>
      <AnimatePresence>
        {isMobileOpen && (
          <div className="lg:hidden fixed inset-0 z-[60] flex">
            {/* Requirement 3 & 7: Backdrop overlay with semi-transparent solid tint and click to close */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={closeMobile}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer select-none"
              aria-hidden="true"
            />

            {/* Requirement 2, 4, 11, 12: Drawer slides from left, 100% opaque solid background, higher z-index than navbar */}
            <motion.aside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Menu Navigasi Mobile"
              tabIndex={-1}
              initial={{ x: '-100%' }}
              animate={{ x: '0%' }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative w-[280px] sm:w-[320px] max-w-[85vw] h-full bg-white dark:bg-[#0a0a0a] border-r border-neutral-200 dark:border-neutral-800 shadow-2xl z-10 flex flex-col overflow-hidden outline-none select-none"
            >
              {/* Header: Brand + Requirement 8: Close Button */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-xs shadow-xs">
                    T
                  </div>
                  <div>
                    <span className="text-sm font-bold text-foreground block leading-tight">Tuntas</span>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-medium">Workspace</span>
                  </div>
                </div>

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeMobile}
                  aria-label="Tutup Menu Navigasi"
                  className="h-9 w-9 rounded-xl flex items-center justify-center text-neutral-500 hover:text-foreground hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Workspace Indicator Card */}
              <div className="p-3 border-b border-neutral-100 dark:border-neutral-800/80 shrink-0 bg-white dark:bg-[#0a0a0a]">
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-xs">
                    <Home className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="font-bold text-xs text-foreground truncate">Personal Workspace</p>
                    <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                      {userEmail || 'Active Workspace'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Scrollable Navigation Groups */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 no-scrollbar bg-white dark:bg-[#0a0a0a]">
                {navigationGroups.map((group) => (
                  <div key={group.title}>
                    <p className="px-3 mb-1 text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                      {group.title}
                    </p>
                    <nav className="space-y-0.5">
                      {group.items.map((item) => {
                        let isActive = false;
                        if (item.href === '/dashboard') {
                          isActive = pathname === '/dashboard';
                        } else if (item.href === '/tasks') {
                          isActive = isGeneralTasksActive;
                        } else {
                          isActive =
                            pathname === item.href ||
                            (pathname?.startsWith(item.href) && !pathname?.startsWith('/tasks'));
                        }

                        const Icon = item.icon;

                        return (
                          <Link
                            key={item.name}
                            href={item.href}
                            onClick={closeMobile}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                              isActive
                                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-bold shadow-xs'
                                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/80'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isActive ? 'text-white dark:text-neutral-950' : 'text-neutral-400'
                              }`}
                            />
                            <span className="truncate">{item.name}</span>
                          </Link>
                        );
                      })}
                    </nav>
                  </div>
                ))}

                {/* Categories Navigation */}
                {categories.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between px-3 mb-1">
                      <p className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                        Categories
                      </p>
                      <Link
                        href="/categories"
                        onClick={closeMobile}
                        className="text-[10px] font-bold text-neutral-500 hover:text-foreground"
                      >
                        Manage
                      </Link>
                    </div>
                    <div className="space-y-0.5">
                      {categories.map((cat) => {
                        const isCatActive =
                          pathname === '/tasks' && searchParams?.get('category') === String(cat.id);
                        return (
                          <Link
                            key={cat.id}
                            href={`/tasks?category=${cat.id}`}
                            onClick={closeMobile}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                              isCatActive
                                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-bold shadow-xs'
                                : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 truncate min-w-0">
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: cat.color || '#171717' }}
                              />
                              <span className="truncate">{cat.name}</span>
                            </div>
                            {cat.tasks_count !== undefined && (
                              <span className="text-[10px] font-semibold opacity-60 ml-2">
                                {cat.tasks_count}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Support & Settings Links */}
                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-0.5">
                  <Link
                    href="/settings"
                    onClick={closeMobile}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                      pathname === '/settings'
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-bold shadow-xs'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/80'
                    }`}
                  >
                    <Settings className="h-4 w-4 text-neutral-400 shrink-0" />
                    <span>Settings</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      closeMobile();
                      setIsHelpOpen(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 transition cursor-pointer text-left"
                  >
                    <HelpCircle className="h-4 w-4 text-neutral-400 shrink-0" />
                    <span>Help & Support</span>
                  </button>
                </div>
              </div>

              {/* Bottom Footer: User Profile & Logout */}
              <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 shrink-0">
                <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-[#171717] border border-neutral-200/80 dark:border-neutral-800">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                    {userAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={userAvatar}
                        alt={userName}
                        className="h-8 w-8 rounded-full object-cover shrink-0"
                        onError={() => setUserAvatar(null)}
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-xs">
                        {userName ? userName.slice(0, 2).toUpperCase() : 'U'}
                      </div>
                    )}
                    <div className="truncate text-left min-w-0">
                      <p className="font-bold text-xs text-foreground truncate">{userName}</p>
                      <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                        {userEmail || 'Active'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Keluar dari akun"
                    aria-label="Log Out"
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-neutral-400 hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer shrink-0"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Standalone Help Modal */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </>
  );
}
