import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No items found',
  description = 'There are no records to display at this moment.',
  actionLabel,
  onAction,
}: {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-card/60 rounded-2xl border border-dashed border-border">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-50 dark:bg-neutral-800/30 dark:bg-[#202020] border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 mb-4">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-neutral-500 dark:text-neutral-400">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <Button size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

