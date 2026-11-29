import React from 'react';

export type BadgeVariant =
  | 'high'
  | 'medium'
  | 'low'
  | 'urgent'
  | 'todo'
  | 'in_progress'
  | 'in_review'
  | 'completed'
  | 'cancelled'
  | 'planning'
  | 'on_hold'
  | 'default'
  | 'outline'
  | 'success'
  | 'danger'
  | 'warning';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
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

  const variantMap: Record<BadgeVariant, string> = {
    // Priorities
    urgent: 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200/60 dark:border-red-900/60 font-bold uppercase tracking-wider',
    high: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-900/60 font-bold uppercase tracking-wider',
    medium: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/60 font-bold uppercase tracking-wider',
    low: 'bg-surface text-text-secondary border border-border font-bold uppercase tracking-wider',

    // Workflow Statuses
    todo: 'bg-surface text-text-secondary border border-border font-medium',
    in_progress: 'bg-primary text-primary-foreground font-medium border border-transparent',
    in_review: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-900/60 font-medium',
    completed: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/60 font-medium',
    cancelled: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-900/60 font-medium',
    planning: 'bg-surface text-foreground border border-border font-medium',
    on_hold: 'bg-surface text-text-secondary border border-border font-medium',

    // Semantic feedback
    success: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/60 font-medium',
    danger: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-900/60 font-medium',
    warning: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-900/60 font-medium',
    outline: 'border border-border text-foreground bg-transparent font-medium',
    default: 'bg-surface text-foreground border border-border font-medium',
  };

  const style = variantMap[variant] || variantMap.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-medium leading-none select-none transition-colors ${sizeClasses} ${style} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
