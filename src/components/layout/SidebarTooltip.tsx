'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';

interface SidebarTooltipProps {
  label: string;
  children: React.ReactNode;
  delayMs?: number;
  shortcut?: string;
  sideOffset?: number;
}

export function SidebarTooltip({
  label,
  children,
  delayMs = 200,
  shortcut,
  sideOffset = 12,
}: SidebarTooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; isRtl: boolean } | null>(null);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const updateCoords = useCallback(() => {
    const wrapper = triggerRef.current;
    if (!wrapper) return false;
    const targetEl = (wrapper.firstElementChild as HTMLElement | null) || wrapper;
    const rect = targetEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
    setCoords({
      top: rect.top + rect.height / 2,
      left: isRtl ? rect.left - sideOffset : rect.right + sideOffset,
      isRtl,
    });
    return true;
  }, [sideOffset]);

  const showTooltip = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    updateCoords();
    timerRef.current = setTimeout(() => {
      if (updateCoords()) {
        setIsVisible(true);
      }
    }, delayMs);
  }, [delayMs, updateCoords]);

  const hideTooltip = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsVisible(false);
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    const handleScrollOrResize = () => updateCoords();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isVisible, updateCoords]);

  return (
    <>
      <div
        ref={triggerRef}
        className="inline-flex items-center justify-center shrink-0"
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
        onClick={hideTooltip}
      >
        {children}
      </div>

      {mounted &&
        typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isVisible && coords && (
              <div
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  transform: coords.isRtl ? 'translate(-100%, -50%)' : 'translateY(-50%)',
                  zIndex: 9999,
                }}
                className="pointer-events-none select-none"
              >
                <motion.div
                  role="tooltip"
                  initial={{ opacity: 0, x: coords.isRtl ? 6 : -6, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: coords.isRtl ? 4 : -4, scale: 0.96 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="relative px-2.5 py-1.5 rounded-lg bg-[#FFFFFF] dark:bg-[#252525] border border-[#E4E4E7] dark:border-[#383838] text-[#18181B] dark:text-[#F5F5F5] text-xs font-semibold tracking-tight shadow-md flex items-center gap-1.5 whitespace-nowrap"
                >
                  {/* Subtle Arrow Notch */}
                  <div
                    className={`absolute top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-[#FFFFFF] dark:bg-[#252525] border-[#E4E4E7] dark:border-[#383838] ${
                      coords.isRtl ? '-right-1 border-r border-t' : '-left-1 border-l border-b'
                    }`}
                  />
                  <span className="relative z-10">{label}</span>
                  {shortcut && (
                    <span className="relative z-10 px-1 py-0.2 rounded text-[10px] bg-neutral-100 dark:bg-[#1A1A1A] text-neutral-500 dark:text-neutral-400 font-mono">
                      {shortcut}
                    </span>
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

export default SidebarTooltip;
