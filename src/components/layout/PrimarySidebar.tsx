'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  LayoutGrid,
  FolderKanban,
  CheckSquare,
  FileText,
  ClipboardCheck,
  Calendar,
  Flame,
  Target,
  BookOpen,
  GraduationCap,
  BarChart3,
  Settings,
  Compass,
} from 'lucide-react';
import { useSidebar } from './sidebar-context';
import { SidebarTooltip } from './SidebarTooltip';

export interface PrimaryNavItem {
  id: string;
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
  shortcut?: string;
}

export interface PrimaryNavGroup {
  id: string;
  items: PrimaryNavItem[];
}

export const PRIMARY_NAV_GROUPS: PrimaryNavGroup[] = [
  {
    id: 'overview',
    items: [
      { id: 'dashboard', labelKey: 'sidebar.primary.dashboard', href: '/dashboard', icon: LayoutGrid, matchPrefix: '/dashboard' },
    ],
  },
  {
    id: 'workspace',
    items: [
      { id: 'projects', labelKey: 'sidebar.primary.projects', href: '/projects', icon: FolderKanban, matchPrefix: '/projects' },
      { id: 'tasks', labelKey: 'sidebar.primary.tasks', href: '/tasks', icon: CheckSquare, matchPrefix: '/tasks' },
      { id: 'notes', labelKey: 'sidebar.primary.notes', href: '/notes', icon: FileText, matchPrefix: '/notes' },
      { id: 'reports', labelKey: 'sidebar.primary.reports', href: '/reports', icon: ClipboardCheck, matchPrefix: '/reports' },
      { id: 'calendar', labelKey: 'sidebar.primary.calendar', href: '/calendar', icon: Calendar, matchPrefix: '/calendar' },
    ],
  },
  {
    id: 'management',
    items: [
      { id: 'habits', labelKey: 'sidebar.primary.habits', href: '/habits', icon: Flame, matchPrefix: '/habits' },
      { id: 'goals', labelKey: 'sidebar.primary.goals', href: '/goals', icon: Target, matchPrefix: '/goals' },
      { id: 'learning', labelKey: 'sidebar.primary.learning', href: '/learning', icon: BookOpen, matchPrefix: '/learning' },
      { id: 'examinations', labelKey: 'sidebar.primary.examinations', href: '/examinations', icon: GraduationCap, matchPrefix: '/examinations' },
    ],
  },
  {
    id: 'insights',
    items: [
      { id: 'analytics', labelKey: 'sidebar.primary.analytics', href: '/analytics', icon: BarChart3, matchPrefix: '/analytics' },
    ],
  },
];

export function PrimarySidebar() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { isSecondaryCollapsed, setSecondaryCollapsed } = useSidebar();

  // Helper to determine active module
  const isItemActive = (item: PrimaryNavItem): boolean => {
    if (!pathname) return false;
    if (item.id === 'dashboard') {
      return pathname === '/dashboard';
    }
    if (item.matchPrefix) {
      return pathname.startsWith(item.matchPrefix);
    }
    return pathname === item.href;
  };

  const isSettingsActive = pathname?.startsWith('/settings');

  const handleItemClick = () => {
    // If secondary sidebar was collapsed and user clicks a primary module, expand secondary panel
    if (isSecondaryCollapsed) {
      setSecondaryCollapsed(false);
    }
  };

  return (
    <aside
      aria-label={t('sidebar.primaryNavAria')}
      className="fixed inset-y-0 start-0 z-40 w-[76px] flex flex-col items-center justify-between py-4 bg-[#F4F4F5] dark:bg-[#171717] border-e border-[#E4E4E7] dark:border-[#303030] select-none transition-colors"
    >
      {/* Top: Tuntas Brand Compass Logo */}
      <div className="flex flex-col items-center gap-4 w-full">
        <SidebarTooltip label={t('sidebar.platformTooltip')}>
          <Link
            href="/dashboard"
            aria-label={t('sidebar.platformHomeAria')}
            className="group relative flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs hover:opacity-90 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-neutral-400 dark:focus:ring-neutral-500"
          >
            <Compass className="h-6 w-6 transition-transform group-hover:rotate-45 duration-300" />
          </Link>
        </SidebarTooltip>
      </div>

      {/* Middle: Navigation Module Groups */}
      <div className="flex-1 w-full flex flex-col items-center justify-center space-y-3 my-2 overflow-y-auto no-scrollbar py-2">
        {PRIMARY_NAV_GROUPS.map((group, groupIdx) => (
          <React.Fragment key={group.id}>
            {groupIdx > 0 && (
              <div className="w-8 h-[1px] bg-[#E4E4E7] dark:bg-[#303030] my-1" />
            )}

            <div className="flex flex-col items-center space-y-1 w-full px-2">
              {group.items.map((item) => {
                const active = isItemActive(item);
                const Icon = item.icon;
                const itemLabel = t(item.labelKey);

                return (
                  <div key={item.id} className="relative w-full flex items-center justify-center">
                    {/* Active vertical indicator bar on the start edge */}
                    {active && (
                      <motion.div
                        layoutId="primary-active-indicator"
                        className="absolute start-0 top-1/2 -translate-y-1/2 w-1.5 h-7 rounded-e bg-neutral-900 dark:bg-white"
                        transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                      />
                    )}

                    <SidebarTooltip label={itemLabel} shortcut={item.shortcut}>
                      <Link
                        href={item.href}
                        onClick={handleItemClick}
                        aria-current={active ? 'page' : undefined}
                        aria-label={itemLabel}
                        className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-neutral-400 dark:focus:ring-neutral-500 ${
                          active
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold shadow-2xs'
                            : 'text-[#737373] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F5F5] hover:bg-neutral-200/70 dark:hover:bg-[#252525]'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </Link>
                    </SidebarTooltip>
                  </div>
                );
              })}
            </div>
          </React.Fragment>
        ))}
      </div>

      {/* Bottom: Settings Icon */}
      <div className="w-full flex flex-col items-center pt-2 border-t border-[#E4E4E7] dark:border-[#303030]">
        <div className="relative w-full flex items-center justify-center">
          {isSettingsActive && (
            <motion.div
              layoutId="primary-active-indicator"
              className="absolute start-0 top-1/2 -translate-y-1/2 w-1.5 h-7 rounded-e bg-neutral-900 dark:bg-white"
              transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            />
          )}

          <SidebarTooltip label={t('sidebar.settingsAccount')}>
            <Link
              href="/settings"
              onClick={handleItemClick}
              aria-current={isSettingsActive ? 'page' : undefined}
              aria-label={t('sidebar.settingsAccount')}
              className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-neutral-400 dark:focus:ring-neutral-500 ${
                isSettingsActive
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold shadow-2xs'
                  : 'text-[#737373] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F5F5] hover:bg-neutral-200/70 dark:hover:bg-[#252525]'
              }`}
            >
              <Settings className="h-5 w-5" />
            </Link>
          </SidebarTooltip>
        </div>
      </div>
    </aside>
  );
}

export default PrimarySidebar;
