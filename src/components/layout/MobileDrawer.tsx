'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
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
  LogOut,
  X,
  FileText,
  ClipboardCheck,
} from 'lucide-react';
import api, { logoutSession } from '@/lib/api';
import { useSidebar } from './sidebar-context';
import { HelpModal } from '@/components/ui/HelpModal';
import { useI18n } from '@/components/i18n/I18nProvider';

interface NavigationItem {
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavigationGroup {
  titleKey: string;
  items: NavigationItem[];
}

const navigationGroups: NavigationGroup[] = [
  {
    titleKey: 'sidebar.workspace',
    items: [
      { labelKey: 'sidebar.mobile.dashboard', href: '/dashboard', icon: Home },
      { labelKey: 'sidebar.mobile.tasks', href: '/tasks', icon: CheckSquare },
      { labelKey: 'sidebar.mobile.notes', href: '/notes', icon: FileText },
      { labelKey: 'sidebar.mobile.reports', href: '/reports', icon: ClipboardCheck },
      { labelKey: 'sidebar.mobile.calendar', href: '/calendar', icon: Calendar },
    ],
  },
  {
    titleKey: 'sidebar.management',
    items: [
      { labelKey: 'sidebar.mobile.projects', href: '/projects', icon: FolderKanban },
      { labelKey: 'sidebar.mobile.habits', href: '/habits', icon: Flame },
      { labelKey: 'sidebar.mobile.goals', href: '/goals', icon: Target },
    ],
  },
  {
    titleKey: 'sidebar.learningGroup',
    items: [
      { labelKey: 'sidebar.mobile.learning', href: '/learning', icon: BookOpen },
      { labelKey: 'sidebar.mobile.examinations', href: '/examinations', icon: GraduationCap },
    ],
  },
  {
    titleKey: 'sidebar.insights',
    items: [
      { labelKey: 'sidebar.mobile.analytics', href: '/analytics', icon: BarChart3 },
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
  const { t } = useTranslation();
  const { isRtl } = useI18n();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isMobileOpen, closeMobile, currentUser, setCurrentUser } = useSidebar();

  const userName = currentUser.name;
  const userEmail = currentUser.email;
  const userAvatar = currentUser.avatar ?? null;
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMobileOpen || categories.length > 0) return;
    api.get('/categories')
      .then((res) => {
        if (res.data?.success) {
          setCategories(res.data.data || []);
        }
      })
      .catch(() => {});
  }, [isMobileOpen, categories.length]);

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
    await logoutSession(router.replace);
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

            {/* Requirement 2, 4, 11, 12: Drawer slides from start, 100% opaque solid background, higher z-index than navbar */}
            <motion.aside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label={t('sidebar.mobileMenuAria')}
              tabIndex={-1}
              initial={{ x: isRtl ? '100%' : '-100%' }}
              animate={{ x: '0%' }}
              exit={{ x: isRtl ? '100%' : '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative w-[280px] sm:w-[320px] max-w-[85vw] h-full bg-white dark:bg-[#0a0a0a] border-e border-neutral-200 dark:border-neutral-800 shadow-2xl z-10 flex flex-col overflow-hidden outline-none select-none"
            >
              {/* Header: Brand + Requirement 8: Close Button */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-xs shadow-xs">
                    T
                  </div>
                  <div>
                    <span className="text-sm font-bold text-foreground block leading-tight">
                      {t('common.appName')}
                    </span>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-medium">
                      {t('sidebar.workspace')}
                    </span>
                  </div>
                </div>

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeMobile}
                  aria-label={t('sidebar.closeMenuAria')}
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
                  <div className="min-w-0 flex-1 text-start">
                    <p className="font-bold text-xs text-foreground truncate">
                      {t('sidebar.personalWorkspace')}
                    </p>
                    <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                      {userEmail || t('sidebar.activeWorkspace')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Scrollable Navigation Groups */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 no-scrollbar bg-white dark:bg-[#0a0a0a]">
                {navigationGroups.map((group) => (
                  <div key={group.titleKey}>
                    <p className="px-3 mb-1 text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                      {t(group.titleKey)}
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
                        const label = t(item.labelKey);

                        return (
                          <Link
                            key={item.href}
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
                            <span className="truncate">{label}</span>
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
                        {t('sidebar.categories')}
                      </p>
                      <Link
                        href="/categories"
                        onClick={closeMobile}
                        className="text-[10px] font-bold text-neutral-500 hover:text-foreground"
                      >
                        {t('sidebar.manage')}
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
                              <span className="text-[10px] font-semibold opacity-60 ms-2">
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
                    <span>{t('sidebar.settings')}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      closeMobile();
                      setIsHelpOpen(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 transition cursor-pointer text-start"
                  >
                    <HelpCircle className="h-4 w-4 text-neutral-400 shrink-0" />
                    <span>{t('sidebar.helpAndSupport')}</span>
                  </button>
                </div>
              </div>

              {/* Bottom Footer: User Profile & Logout */}
              <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-900/60 shrink-0">
                <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-[#171717] border border-neutral-200/80 dark:border-neutral-800">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 me-2">
                    {userAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={userAvatar}
                        alt={userName}
                        className="h-8 w-8 rounded-full object-cover shrink-0"
                        onError={() => setCurrentUser((prev) => ({ ...prev, avatar: null }))}
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold text-xs">
                        {userName ? userName.slice(0, 2).toUpperCase() : 'U'}
                      </div>
                    )}
                    <div className="truncate text-start min-w-0">
                      <p className="font-bold text-xs text-foreground truncate">{userName}</p>
                      <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                        {userEmail || t('sidebar.active')}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    title={t('sidebar.signOutTitle')}
                    aria-label={t('sidebar.signOut')}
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
