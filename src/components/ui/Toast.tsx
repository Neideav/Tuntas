'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SPRING_TRANSITIONS } from '@/lib/animations';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export function showToast(message: string, type: ToastType = 'info') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tuntas:toast', { detail: { message, type } }));
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handleGlobalToast = (e: any) => {
      if (e.detail?.message) {
        addToast(e.detail.message, e.detail.type || 'info');
      }
    };
    window.addEventListener('tuntas:toast', handleGlobalToast);
    return () => window.removeEventListener('tuntas:toast', handleGlobalToast);
  }, [addToast]);

  return (
    <>
      {children}
      {/* Toast viewport container (Layer: z-[100] Topmost) */}
      <div
        aria-live="polite"
        className="fixed bottom-5 end-5 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((tItem) => (
            <motion.div
              key={tItem.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={SPRING_TRANSITIONS.tight}
              className={`pointer-events-auto flex items-center justify-between gap-3 p-3.5 rounded-xl shadow-lg border text-xs font-semibold select-none ${
                tItem.type === 'success'
                  ? 'bg-surface-elevated text-foreground border-emerald-500/40 shadow-xs'
                  : tItem.type === 'error'
                  ? 'bg-surface-elevated text-foreground border-rose-500/40 shadow-xs'
                  : tItem.type === 'warning'
                  ? 'bg-surface-elevated text-foreground border-amber-500/40 shadow-xs'
                  : 'bg-surface-elevated text-foreground border-border shadow-xs'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                {tItem.type === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                {tItem.type === 'error' && <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />}
                {tItem.type === 'warning' && <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />}
                {tItem.type === 'info' && <Info className="h-4 w-4 text-neutral-500 shrink-0" />}
                <span className="truncate">{tItem.message}</span>
              </div>
              <button
                type="button"
                onClick={() => removeToast(tItem.id)}
                className="p-1 rounded-md text-text-secondary hover:text-foreground transition cursor-pointer shrink-0"
                aria-label={t('ui.closeNotification')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
