'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  User,
  Globe,
  Palette,
  Bell,
  ShieldCheck,
  Sliders,
  Database,
  Info,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SettingsTabId } from './types';

interface SettingsNavProps {
  activeTab: SettingsTabId;
  onSelectTab: (tab: SettingsTabId) => void;
}

interface NavItemDef {
  id: SettingsTabId;
  labelKey: string;
  descriptionKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItemDef[] = [
  {
    id: 'profile',
    labelKey: 'settings.nav.profileLabel',
    descriptionKey: 'settings.nav.profileDesc',
    icon: User,
  },
  {
    id: 'language',
    labelKey: 'settings.nav.languageLabel',
    descriptionKey: 'settings.nav.languageDesc',
    icon: Globe,
  },
  {
    id: 'appearance',
    labelKey: 'settings.nav.appearanceLabel',
    descriptionKey: 'settings.nav.appearanceDesc',
    icon: Palette,
  },
  {
    id: 'notifications',
    labelKey: 'settings.nav.notificationsLabel',
    descriptionKey: 'settings.nav.notificationsDesc',
    icon: Bell,
  },
  {
    id: 'security',
    labelKey: 'settings.nav.securityLabel',
    descriptionKey: 'settings.nav.securityDesc',
    icon: ShieldCheck,
  },
  {
    id: 'workspace',
    labelKey: 'settings.nav.workspaceLabel',
    descriptionKey: 'settings.nav.workspaceDesc',
    icon: Sliders,
  },
  {
    id: 'privacy',
    labelKey: 'settings.nav.privacyLabel',
    descriptionKey: 'settings.nav.privacyDesc',
    icon: Database,
  },
  {
    id: 'about',
    labelKey: 'settings.nav.aboutLabel',
    descriptionKey: 'settings.nav.aboutDesc',
    icon: Info,
  },
];

export function SettingsNav({ activeTab, onSelectTab }: SettingsNavProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Mobile Horizontal Scroll Nav */}
      <div className="md:hidden w-full overflow-x-auto scrollbar-none pb-2 pt-1 -mx-1 px-1">
        <div
          role="tablist"
          aria-label={t('settings.nav.categoriesAria')}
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
                  <span>{t(item.labelKey)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Vertical Nav */}
      <nav
        role="tablist"
        aria-label={t('settings.nav.tabsAria')}
        className="hidden md:flex flex-col gap-1.5 bg-card p-2 rounded-2xl border border-border shadow-xs"
      >
        <div className="px-3 py-2 text-[11px] font-bold tracking-wider text-neutral-400 dark:text-neutral-500 uppercase">
          {t('settings.nav.menuTitle')}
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
              className={`relative flex items-start gap-3 w-full p-3 rounded-xl text-start transition-all cursor-pointer group ${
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

              <div className="relative z-10 flex flex-col min-w-0 pe-1">
                <span className="text-sm font-semibold tracking-tight truncate">
                  {t(item.labelKey)}
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate font-normal">
                  {t(item.descriptionKey)}
                </span>
              </div>
            </button>
          );
        })}
      </nav>
    </>
  );
}
