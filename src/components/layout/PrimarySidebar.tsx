'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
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

export interface PrimaryNavItem {
  id: string;
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
}

export interface PrimaryNavGroup {
  id: string;
  items: PrimaryNavItem[];
}

export const PRIMARY_NAV_GROUPS: PrimaryNavGroup[] = [
  {
    id: 'overview',
    items: [
      { id: 'dashboard', name: 'Dashboard', href: '/dashboard', icon: LayoutGrid, matchPrefix: '/dashboard' },
    ],
  },
  {
    id: 'workspace',
    items: [
      { id: 'projects', name: 'Projects', href: '/projects', icon: FolderKanban, matchPrefix: '/projects' },
      { id: 'tasks', name: 'Tasks', href: '/tasks', icon: CheckSquare, matchPrefix: '/tasks' },
      { id: 'notes', name: 'Notes', href: '/notes', icon: FileText, matchPrefix: '/notes' },
      { id: 'reports', name: 'Reports', href: '/reports', icon: ClipboardCheck, matchPrefix: '/reports' },
      { id: 'calendar', name: 'Calendar', href: '/calendar', icon: Calendar, matchPrefix: '/calendar' },
    ],
  },
  {
    id: 'management',
    items: [
      { id: 'habits', name: 'Habits', href: '/habits', icon: Flame, matchPrefix: '/habits' },
      { id: 'goals', name: 'Goals & OKRs', href: '/goals', icon: Target, matchPrefix: '/goals' },
      { id: 'learning', name: 'Learning', href: '/learning', icon: BookOpen, matchPrefix: '/learning' },
      { id: 'examinations', name: 'Examinations', href: '/examinations', icon: GraduationCap, matchPrefix: '/examinations' },
    ],
  },
  {
    id: 'insights',
    items: [
      { id: 'analytics', name: 'Analytics', href: '/analytics', icon: BarChart3, matchPrefix: '/analytics' },
    ],
  },
];

export function PrimarySidebar() {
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

  const handleItemClick = (item: PrimaryNavItem) => {
    // If secondary sidebar was collapsed and user clicks a primary module, expand secondary panel
    if (isSecondaryCollapsed) {
      setSecondaryCollapsed(false);
    }
  };

  return (
    <aside
      aria-label="Primary Navigation Rail"
      className="fixed inset-y-0 left-0 z-40 w-[76px] flex flex-col items-center justify-between py-4 bg-[#F4F4F5] dark:bg-[#171717] border-r border-[#E4E4E7] dark:border-[#303030] select-none transition-colors"
    >
      {/* Top: Tuntas Brand Compass Logo */}
      <div className="flex flex-col items-center gap-4 w-full">
        <Link
          href="/dashboard"
          title="Tuntas Home"
          className="group relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-xs hover:bg-blue-700 active:scale-95 transition-all"
        >
          <Compass className="h-6 w-6 transition-transform group-hover:rotate-45 duration-300" />
          {/* Tooltip */}
          <div className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
            Tuntas Platform
          </div>
        </Link>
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

                return (
                  <div key={item.id} className="relative group w-full flex items-center justify-center">
                    {/* Active vertical blue indicator bar on the left edge */}
                    {active && (
                      <motion.div
                        layoutId="primary-active-indicator"
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-7 rounded-r bg-[#2563EB]"
                        transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                      />
                    )}

                    <Link
                      href={item.href}
                      onClick={() => handleItemClick(item)}
                      aria-current={active ? 'page' : undefined}
                      aria-label={item.name}
                      className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-150 ${
                        active
                          ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold shadow-2xs'
                          : 'text-[#737373] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F5F5] hover:bg-neutral-200/70 dark:hover:bg-[#252525]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </Link>

                    {/* Floating Tooltip */}
                    <div className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
                      {item.name}
                    </div>
                  </div>
                );
              })}
            </div>
          </React.Fragment>
        ))}
      </div>

      {/* Bottom: Settings Icon */}
      <div className="w-full flex flex-col items-center pt-2 border-t border-[#E4E4E7] dark:border-[#303030]">
        <div className="relative group w-full flex items-center justify-center">
          {isSettingsActive && (
            <motion.div
              layoutId="primary-active-indicator"
              className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-7 rounded-r bg-[#2563EB]"
              transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            />
          )}

          <Link
            href="/settings"
            onClick={() => handleItemClick({ id: 'settings', name: 'Settings', href: '/settings', icon: Settings })}
            aria-current={isSettingsActive ? 'page' : undefined}
            aria-label="Settings"
            className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-150 ${
              isSettingsActive
                ? 'bg-[#dbeafe] dark:bg-[#1e293b] text-[#2563EB] dark:text-[#60a5fa] font-bold shadow-2xs'
                : 'text-[#737373] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F5F5] hover:bg-neutral-200/70 dark:hover:bg-[#252525]'
            }`}
          >
            <Settings className="h-5 w-5" />
          </Link>

          {/* Floating Tooltip */}
          <div className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#18181B] dark:bg-[#252525] text-white dark:text-[#F5F5F5] text-xs font-semibold whitespace-nowrap shadow-xl border border-[#E4E4E7] dark:border-[#303030] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
            Settings
          </div>
        </div>
      </div>
    </aside>
  );
}
