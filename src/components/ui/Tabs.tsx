'use client';

import React from 'react';
import { motion } from 'motion/react';
import { SPRING_TRANSITIONS } from '@/lib/animations';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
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
    <div className={`flex items-center gap-1 border-b border-neutral-200 dark:border-neutral-800 ${className}`}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`group relative flex items-center gap-2 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer select-none ${
              isActive
                ? 'text-foreground font-bold'
                : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:text-neutral-200'
            }`}
          >
            {tab.icon && (
              <span
                className={`transition-colors ${
                  isActive ? 'text-foreground' : 'text-neutral-400 dark:text-neutral-500 group-hover:text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {tab.icon}
              </span>
            )}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-white'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 group-hover:bg-neutral-200 dark:bg-neutral-700'
                }`}
              >
                {tab.badge}
              </span>
            )}
            {/* Smooth animated active pill slider */}
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_TRANSITIONS.tight}
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-neutral-900 text-white rounded-full"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
