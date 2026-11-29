"use client";

import React from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { SPRING_TRANSITIONS } from '@/lib/animations';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success' | 'warning';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children?: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function Button({
  className = '',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  children,
  ...props
}: ButtonProps) {
  // Standard typography, border-radius, focus-visible ring and disabled states
  const baseClasses =
    'inline-flex items-center justify-center font-semibold text-xs sm:text-sm select-none cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none';

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
    md: 'h-10 px-4 text-xs sm:text-sm gap-2 rounded-xl',
    lg: 'h-11 px-5 text-sm sm:text-base gap-2.5 rounded-xl',
    icon: 'h-9 w-9 p-0 rounded-lg shrink-0 inline-flex items-center justify-center',
  };

  const variantClasses: Record<ButtonVariant, string> = {
    // Primary: Light = Hitam teks putih; Dark = Putih teks hitam pekat
    primary:
      'bg-neutral-900 text-white hover:bg-black active:bg-black dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:active:bg-neutral-300 shadow-xs border border-transparent',
    // Secondary: Menggunakan surface sekunder (#FAFAFA / #0A0A0A) dengan border halus
    secondary:
      'bg-surface text-foreground hover:bg-neutral-200/70 dark:hover:bg-surface-elevated active:bg-neutral-200 dark:active:bg-neutral-800 border border-border shadow-xs',
    // Outline: Transparan dengan border terlihat (#E5E5E5 / #292929)
    outline:
      'border border-border text-foreground bg-transparent hover:bg-surface active:bg-neutral-100 dark:active:bg-surface-elevated',
    // Ghost: Tanpa background permanen, hanya muncul saat hover
    ghost:
      'bg-transparent text-text-secondary hover:text-foreground hover:bg-surface active:bg-neutral-100 dark:active:bg-surface-elevated',
    // Danger: Merah terukur
    danger:
      'bg-destructive text-destructive-foreground hover:opacity-90 active:opacity-100 shadow-xs border border-transparent',
    // Success: Hijau terukur
    success:
      'bg-success text-success-foreground hover:opacity-90 active:opacity-100 shadow-xs border border-transparent',
    // Warning: Amber / Kuning terukur
    warning:
      'bg-warning text-warning-foreground hover:opacity-90 active:opacity-100 shadow-xs border border-transparent',
  };

  const isInteractive = !disabled && !loading;

  return (
    <motion.button
      whileHover={isInteractive ? { scale: size === 'icon' ? 1.04 : 1.01 } : undefined}
      whileTap={isInteractive ? { scale: 0.98 } : undefined}
      transition={SPRING_TRANSITIONS.tight}
      className={`${baseClasses} ${sizeClasses[size] || sizeClasses.md} ${variantClasses[variant] || variantClasses.primary} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0 text-current" />
      ) : (
        leftIcon && <span className="shrink-0 flex items-center">{leftIcon}</span>
      )}
      {children}
      {!loading && rightIcon && <span className="shrink-0 flex items-center">{rightIcon}</span>}
    </motion.button>
  );
}
