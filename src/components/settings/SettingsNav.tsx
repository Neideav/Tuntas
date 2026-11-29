'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  User,
  Palette,
  Bell,
  ShieldCheck,
  Sliders,
  Database,
  Info,
} from 'lucide-react';
import { SettingsTabId } from './types';

interface SettingsNavProps {
  activeTab: SettingsTabId;
  onSelectTab: (tab: SettingsTabId) => void;
}

interface NavItemDef {
  id: SettingsTabId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItemDef[] = [
  {
    id: 'profile',
    label: 'Profile & Account',
    description: 'Personal details, avatar & timezone',
    icon: User,
  },
  {
    id: 'appearance',
    label: 'Appearance',
    description: 'Theme modes, accents & density',
    icon: Palette,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'Channels, schedules & quiet hours',
    icon: Bell,
  },
  {
    id: 'security',
    label: 'Security',
    description: 'Password, sessions & encryption',
    icon: ShieldCheck,
  },
  {
    id: 'workspace',
    label: 'Workspace',
    description: 'Default views, date & format',
    icon: Sliders,
  },
  {
    id: 'privacy',
    label: 'Data & Privacy',
    description: 'CSV data export & cache tools',
    icon: Database,
  },
  {
    id: 'about',
    label: 'About Tuntas',
    description: 'Version, stack & health check',
    icon: Info,
  },
];

export function SettingsNav({ activeTab, onSelectTab }: SettingsNavProps) {
  return (
    <>
      {/* Mobile Horizontal Scroll Nav */}
      <div className="md:hidden w-full overflow-x-auto scrollbar-none pb-2 pt-1 -mx-1 px-1">
        <div
          role="tablist"
          aria-label="Settings Categories"
          className="flex items-center gap-1.5 min-w-max p-1 bg-card rounded-2xl border border-border"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(item.id)}
                className={`relative flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer select-none ${
                  isActive
                    ? 'text-foreground font-bold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-foreground'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobile-settings-active-pill"
                    className="absolute inset-0 bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 rounded-xl shadow-xs"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                <span className={`relative z-10 flex items-center gap-1.5 ${isActive ? 'text-white dark:text-neutral-900' : ''}`}>
                  <Icon
                    className="h-4 w-4 shrink-0"
                  />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Vertical Nav */}
      <nav
        role="tablist"
        aria-label="Settings navigation tabs"
        className="hidden md:flex flex-col gap-1.5 bg-card p-2 rounded-2xl border border-border shadow-xs"
      >
        <div className="px-3 py-2 text-[11px] font-bold tracking-wider text-neutral-400 dark:text-neutral-500 uppercase">
          Settings Menu
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              onClick={() => onSelectTab(item.id)}
              className={`relative flex items-start gap-3 w-full p-3 rounded-xl text-left transition-all cursor-pointer group ${
                isActive
                  ? 'text-foreground font-semibold'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="desktop-settings-active-indicator"
                  className="absolute inset-0 bg-surface-elevated rounded-xl border border-border shadow-2xs"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}

              <div
                className={`relative z-10 p-2 rounded-lg shrink-0 transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 group-hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>

              <div className="relative z-10 flex flex-col min-w-0 pr-1">
                <span className="text-sm font-semibold tracking-tight truncate">
                  {item.label}
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate font-normal">
                  {item.description}
                </span>
              </div>
            </button>
          );
        })}
      </nav>
    </>
  );
}
