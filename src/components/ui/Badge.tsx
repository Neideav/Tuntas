import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'high' | 'medium' | 'low' | 'urgent' | 'todo' | 'in_progress' | 'in_review' | 'completed' | 'cancelled' | 'planning' | 'on_hold' | 'default' | 'outline' | 'success' | 'danger' | 'warning';
  size?: 'sm' | 'md';
}

export function Badge({
  className = '',
  variant = 'default',
  size = 'md',
  children,
  ...props
}: BadgeProps) {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';

  const variantMap: Record<string, string> = {
    high: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold uppercase tracking-wider',
    medium: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider',
    low: 'bg-neutral-100 dark:bg-neutral-800 text-foreground font-bold uppercase tracking-wider',
    urgent: 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 font-bold uppercase tracking-wider',
    todo: 'bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 font-medium',
    in_progress: 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-medium',
    in_review: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-medium',
    completed: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium',
    cancelled: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-medium',
    planning: 'bg-neutral-200 dark:bg-neutral-800 text-foreground font-medium',
    on_hold: 'bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-600 dark:text-neutral-400 font-medium',
    success: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium',
    danger: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-medium',
    warning: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-medium',
    default: 'bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 font-medium',
    outline: 'border border-border text-neutral-600 dark:text-neutral-300 bg-transparent',
  };

  const style = variantMap[variant] || variantMap.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-medium leading-none transition-colors ${sizeClasses} ${style} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

