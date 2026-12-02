'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, History } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useI18n } from '@/components/i18n/I18nProvider';
import { ActivityTimeline } from '@/components/activity/ActivityTimeline';

interface ActivityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  projectId?: number | null;
}

export function ActivityDrawer({ isOpen, onClose, projectId }: ActivityDrawerProps) {
  const { t } = useTranslation();
  const { isRtl } = useI18n();
  // Lock body scroll and handle Escape key
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Drawer Panel */}
          <motion.div
            initial={{ x: isRtl ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: isRtl ? '-100%' : '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="relative w-full max-w-lg h-full bg-card shadow-2xl z-10 border-s border-border flex flex-col overflow-hidden theme-transition"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between p-4 border-b border-border bg-card">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-foreground">
                  <History className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-foreground">{t('activityDrawer.title')}</h3>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    {projectId ? t('activityDrawer.projectScoped') : t('activityDrawer.workspaceScoped')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl p-1.5 text-neutral-400 dark:text-neutral-500 hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-800 hover:text-foreground transition cursor-pointer"
                title={t('common.close')}
                aria-label={t('common.close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Activities Timeline Component */}
            <div className="flex-1 overflow-hidden">
              <ActivityTimeline projectId={projectId} />
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-border bg-neutral-50 dark:bg-neutral-800/40 dark:bg-black/40 text-[11px] text-neutral-400 dark:text-neutral-500 text-center">
              {t('activityDrawer.footer')}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
