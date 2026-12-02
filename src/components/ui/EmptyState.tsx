'use client';

import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  className = '',
}: EmptyStateProps) {
  const { t } = useTranslation();
  const displayTitle = title ?? t('common.noDataTitle');
  const displayDescription = description ?? t('common.noDataDescription');

  return (
    <div className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-surface rounded-2xl border border-border ${className}`}>
      {/* Icon Wrapper: Crisp elevated container */}
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-elevated border border-border text-text-secondary mb-3.5 shadow-2xs">
        <Icon className="h-6 w-6 stroke-[1.75]" />
      </div>

      <h4 className="text-sm font-bold text-foreground tracking-tight">{displayTitle}</h4>
      <p className="mt-1 max-w-sm text-xs text-text-secondary leading-relaxed">{displayDescription}</p>

      {/* Action Buttons */}
      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-5 flex items-center gap-2.5 flex-wrap justify-center">
          {actionLabel && onAction && (
            <Button size="sm" variant="primary" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button size="sm" variant="outline" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
