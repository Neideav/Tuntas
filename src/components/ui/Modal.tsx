'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { modalBackdrop, modalDialog } from '@/lib/animations';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  maxWidth = 'lg',
  children,
  footer,
}: ModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const maxWidthClasses: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            variants={modalBackdrop}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer select-none"
            onClick={onClose}
          />

          {/* Dialog Window: Crisp Elevated Surface, Zero double-borders */}
          <motion.div
            variants={modalDialog}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`relative w-full ${maxWidthClasses[maxWidth] || maxWidthClasses.lg} bg-surface-elevated text-foreground rounded-2xl sm:rounded-3xl border border-border shadow-2xl overflow-hidden z-10 my-6`}
          >
            {/* Header */}
            {(title || description) && (
              <div className="flex items-start justify-between border-b border-border px-5 sm:px-6 py-4">
                <div className="min-w-0 pr-4">
                  {title && (
                    <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight truncate">
                      {title}
                    </h3>
                  )}
                  {description && (
                    <p className="mt-0.5 text-xs text-text-secondary leading-relaxed">
                      {description}
                    </p>
                  )}
                </div>
                {/* Frameless icon button with standard hover/focus */}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Dialog"
                  className="rounded-lg p-1 text-text-secondary hover:text-foreground hover:bg-surface focus:outline-none focus-visible:ring-1 focus-visible:ring-ring transition cursor-pointer shrink-0"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            )}

            {/* Content Body */}
            <div className="px-5 sm:px-6 py-5 max-h-[75vh] overflow-y-auto">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="flex items-center justify-end gap-2.5 border-t border-border bg-surface px-5 sm:px-6 py-3.5">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
