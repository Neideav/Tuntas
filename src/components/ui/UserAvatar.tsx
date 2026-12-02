'use client';

import React, { useEffect, useState } from 'react';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  fallbackColor?: string;
  title?: string;
  initialsLength?: 1 | 2;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-xs',
};

function resolveAvatarSrc(src?: string | null): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return `/storage/${trimmed}`;
}

function getInitials(name?: string | null, length: 1 | 2 = 2): string {
  const cleaned = (name || 'U').trim();
  if (!cleaned) return 'U';
  if (length === 1) {
    return cleaned[0].toUpperCase();
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name,
  size = 'md',
  className = '',
  fallbackColor,
  title,
  initialsLength = 2,
}) => {
  const resolvedSrc = resolveAvatarSrc(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  const sizeClass = SIZE_CLASSES[size];
  const displayTitle = title || name || undefined;

  if (resolvedSrc && !hasError) {
    return (
      <img
        src={resolvedSrc}
        alt={name || 'User'}
        title={displayTitle}
        onError={() => setHasError(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 bg-neutral-200 dark:bg-neutral-800 ${className}`}
      />
    );
  }

  return (
    <div
      title={displayTitle}
      style={fallbackColor ? { backgroundColor: fallbackColor } : undefined}
      className={`${sizeClass} rounded-full ${
        fallbackColor ? '' : 'bg-neutral-900 dark:bg-neutral-700'
      } text-white font-bold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {getInitials(name, initialsLength)}
    </div>
  );
};
