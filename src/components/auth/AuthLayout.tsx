'use client';

import React from 'react';
import { MascotScene, MascotState } from '@/components/mascots';
import { TuntasLogo } from './TuntasLogo';

export type AuthInteractionState = MascotState;

export const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function sanitizeRedirectPath(raw: string | null): string {
  if (!raw) return '/dashboard';
  const trimmed = raw.trim();
  // Allow only relative internal paths starting with a single '/' (prevent open redirects)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('://')) {
    return trimmed;
  }
  return '/dashboard';
}

interface AuthLayoutProps {
  children: React.ReactNode;
  interactionState: AuthInteractionState;
  title?: string;
  subtitle?: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  interactionState,
  title = 'Welcome back!',
  subtitle = 'Please enter your details',
}) => {
  return (
    <div className="w-full h-full min-h-screen lg:h-screen flex flex-col lg:flex-row bg-background text-foreground selection:bg-neutral-800 selection:text-white dark:selection:bg-neutral-200 dark:selection:text-black overflow-x-hidden lg:overflow-hidden theme-transition">
      {/* ================= LEFT PANEL: MASCOT ILLUSTRATION (50%) ================= */}
      {/* 
        On mobile: compact height (200px-260px) so the form stays above the fold and is visible when keyboard pops up.
        On desktop: full height (100% of screen height) anchored to the floor baseline.
        pointer-events-none ensures mascots can NEVER trap or capture touch/clicks intended for the form!
      */}
      <div className="w-full lg:w-1/2 h-[220px] sm:h-[260px] lg:h-full bg-neutral-100 dark:bg-[#121212] relative overflow-hidden flex flex-col justify-end px-4 pt-4 pb-0 sm:px-6 sm:pt-6 sm:pb-0 lg:px-8 lg:pt-8 lg:pb-0 2xl:px-12 2xl:pt-12 2xl:pb-0 shrink-0 border-b lg:border-b-0 lg:border-r border-border select-none">
        <div className="w-full h-full flex-1 flex items-end justify-center z-10 min-h-0 pointer-events-none">
          <MascotScene
            state={interactionState}
            className="w-full h-full max-w-[640px] 2xl:max-w-[800px] max-h-[85%] 2xl:max-h-[90%] pointer-events-none"
          />
        </div>

        {/* Floor baseline divider */}
        <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-border" />
      </div>

      {/* ================= RIGHT PANEL: AUTHENTICATION FORM (50%) ================= */}
      <div className="w-full lg:w-1/2 h-full flex-1 min-h-[480px] lg:min-h-0 bg-background flex flex-col justify-between p-6 sm:p-8 lg:p-10 xl:p-14 overflow-y-auto">
        {/* Top: Geometric Brand Logo */}
        <div className="flex justify-center pt-2 shrink-0">
          <TuntasLogo className="h-8 w-8 sm:h-9 sm:w-9 text-foreground" />
        </div>

        {/* Middle: Centered Form Container (Max 390px for ideal form ergonomics) */}
        <div className="w-full max-w-[390px] mx-auto my-auto py-4 sm:py-6 space-y-5">
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 font-normal">
              {subtitle}
            </p>
          </div>

          {/* Form Content */}
          <div className="relative z-20">
            {children}
          </div>
        </div>

        {/* Bottom: Monochrome Footer */}
        <div className="text-center text-[11px] text-neutral-400 dark:text-neutral-500 pt-3 pb-1 shrink-0">
          © {new Date().getFullYear()} Tuntas. Educational Productivity & Examination Platform.
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
