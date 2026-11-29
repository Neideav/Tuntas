import React from 'react';

export interface Collaborator {
  id?: string | number;
  name?: string;
  initials?: string;
  avatarUrl?: string | null;
  bgColor?: string;
}

export function AvatarStack({
  users = [],
  max = 2,
  size = 'sm',
}: {
  users?: Collaborator[];
  max?: number;
  size?: 'sm' | 'md';
}) {
  const visible = users.slice(0, max);
  const remaining = users.length - max;

  const sizeClasses = size === 'sm' ? 'h-6 w-6 text-[10px]' : 'h-8 w-8 text-xs';

  const defaultColors = [
    'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900',
    'bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200',
    'bg-neutral-300 text-neutral-900 dark:bg-neutral-700 dark:text-neutral-100',
    'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  ];

  return (
    <div className="flex items-center -space-x-1.5 overflow-hidden">
      {visible.map((user, idx) => {
        const color = user.bgColor || defaultColors[idx % defaultColors.length];
        const initials =
          user.initials ||
          (user.name
            ? user.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()
            : 'U');

        return (
          <div
            key={user.id || idx}
            title={user.name || 'Collaborator'}
            className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-background select-none ${sizeClasses} ${color}`}
          >
            {initials}
          </div>
        );
      })}

      {remaining > 0 && (
        <div
          title={`${remaining} more members`}
          className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 ring-2 ring-background select-none ${sizeClasses}`}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
}

