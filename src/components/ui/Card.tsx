'use client';

import React from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { SPRING_TRANSITIONS } from '@/lib/animations';

export type CardVariant = 'default' | 'elevated' | 'surface' | 'outline';

export interface CardProps extends HTMLMotionProps<'div'> {
  variant?: CardVariant;
  interactive?: boolean;
}

export function Card({
  className = '',
  variant = 'default',
  interactive = false,
  children,
  ...props
}: CardProps) {
  const variantStyles: Record<CardVariant, string> = {
    // Default card: #F3F3F3 di Light, #171717 di Dark
    default: 'bg-card text-card-foreground border-border shadow-xs',
    // Elevated card: #FFFFFF di Light, #202020 di Dark
    elevated: 'bg-surface-elevated text-foreground border-border shadow-xs',
    // Surface card: #FAFAFA di Light, #0A0A0A di Dark
    surface: 'bg-surface text-foreground border-border',
    // Outline card: background transparan dengan border minimalis
    outline: 'bg-transparent text-foreground border-border',
  };

  const interactiveStyles = interactive
    ? 'cursor-pointer hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors'
    : '';

  return (
    <motion.div
      whileHover={interactive ? { y: -2, transition: SPRING_TRANSITIONS.tight } : undefined}
      className={`rounded-2xl border ${variantStyles[variant] || variantStyles.default} ${interactiveStyles} ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function CardHeader({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-4 sm:p-5 pb-2 sm:pb-3 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={`text-sm sm:text-base font-bold text-foreground tracking-tight ${className}`} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={`text-xs text-text-secondary mt-0.5 leading-relaxed ${className}`} {...props}>
      {children}
    </p>
  );
}

export function CardContent({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-4 sm:p-5 pt-0 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-4 sm:p-5 pt-3 border-t border-border flex items-center justify-between text-xs text-text-secondary ${className}`} {...props}>
      {children}
    </div>
  );
}
