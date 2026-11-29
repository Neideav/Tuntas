'use client';

import React from 'react';
import { AuthCharacters, AuthInteractionState } from './AuthCharacters';
import { TuntasLogo } from './TuntasLogo';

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
    <div className="w-full min-h-dvh flex flex-col lg:flex-row bg-background text-foreground selection:bg-neutral-800 selection:text-white dark:selection:bg-neutral-200 dark:selection:text-black overflow-x-hidden theme-transition">
      {/* ================= LEFT PANEL: MASCOT ILLUSTRATION (~50-55%) ================= */}
      {/* 
        On mobile: compact height (200px-260px) so the form stays above the fold and is visible when keyboard pops up.
        On desktop: full height (100% height) anchored smoothly to the left side.
        pointer-events-none ensures mascots can NEVER trap or capture touch/clicks intended for the form!
      */}
      <div className="w-full lg:w-[50%] xl:w-[55%] h-[200px] sm:h-[260px] lg:h-full bg-neutral-100 dark:bg-[#121212] relative overflow-hidden flex flex-col justify-end p-4 sm:p-8 lg:p-12 shrink-0 border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-neutral-800 select-none">
        <div className="w-full flex-1 flex items-end justify-center z-10 min-h-0 pt-2 pb-0 pointer-events-none">
          <AuthCharacters
            state={interactionState}
            className="w-full h-full max-w-[800px] 2xl:max-w-[960px] max-h-[640px] 2xl:max-h-[760px] pointer-events-none"
          />
        </div>

        {/* Subtle floor baseline divider */}
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-neutral-200 dark:bg-neutral-800" />
      </div>

      {/* ================= RIGHT PANEL: AUTHENTICATION FORM (~45-50%) ================= */}
      <div className="w-full lg:w-[50%] xl:w-[45%] flex-1 min-h-[480px] lg:h-full bg-white dark:bg-[#0a0a0a] flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-y-auto">
        {/* Top: Geometric Brand Logo */}
        <div className="flex justify-center pt-2 shrink-0">
          <TuntasLogo className="h-9 w-9 text-foreground" />
        </div>

        {/* Middle: Centered Form Container (Max 420px for ideal form ergonomics) */}
        <div className="w-full max-w-[420px] mx-auto my-auto py-6 sm:py-8 space-y-6">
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
        <div className="text-center text-[11px] text-neutral-400 dark:text-neutral-500 pt-4 shrink-0">
          © {new Date().getFullYear()} Tuntas. Educational Productivity & Examination Platform.
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
