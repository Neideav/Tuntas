'use client';

import React from 'react';
import { motion } from 'motion/react';
import { SPRING_TRANSITIONS } from '@/lib/animations';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
  layoutId?: string;
}

export function Tabs({
  tabs,
  activeTab,
  onChange,
  className = '',
  layoutId = 'active-tab-indicator',
}: TabsProps) {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 border-b border-border overflow-x-auto scrollbar-none ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const isDisabled = tab.disabled;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            disabled={isDisabled}
            onClick={() => !isDisabled && onChange(tab.id)}
            className={`group relative flex items-center gap-2 px-3.5 sm:px-4 py-2.5 text-xs font-semibold select-none transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
              isDisabled
                ? 'opacity-40 cursor-not-allowed'
                : 'cursor-pointer'
            } ${
              isActive
                ? 'text-foreground font-bold'
                : 'text-text-secondary hover:text-foreground'
            }`}
          >
            {tab.icon && (
              <span
                className={`transition-colors shrink-0 ${
                  isActive ? 'text-foreground' : 'text-text-secondary group-hover:text-foreground'
                }`}
              >
                {tab.icon}
              </span>
            )}

            <span>{tab.label}</span>

            {tab.badge !== undefined && (
              <span
                className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-bold transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                    : 'bg-surface text-text-secondary border border-border group-hover:bg-neutral-200 dark:group-hover:bg-surface-elevated'
                }`}
              >
                {tab.badge}
              </span>
            )}

            {/* Active Indicator Underline: Monochrome Black in Light, White in Dark */}
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_TRANSITIONS.tight}
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-neutral-900 dark:bg-white rounded-full"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
