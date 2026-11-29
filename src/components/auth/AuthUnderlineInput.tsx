'use client';

import React, { forwardRef, useState, useId } from 'react';

interface AuthUnderlineInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const AuthUnderlineInput = forwardRef<
  HTMLInputElement,
  AuthUnderlineInputProps
>(({ label, error, className = '', onFocus, onBlur, id, ...props }, ref) => {
  const [isFocused, setIsFocused] = useState(false);
  const reactGeneratedId = useId();
  const inputId = id || props.name || `auth-input-${reactGeneratedId}`;

  return (
    <div className="w-full space-y-1.5 relative z-10">
      <label
        htmlFor={inputId}
        className={`block text-[11px] font-semibold tracking-wide transition-colors cursor-pointer select-none ${
          error
            ? 'text-rose-600 dark:text-rose-400'
            : isFocused
            ? 'text-neutral-900 dark:text-white'
            : 'text-neutral-500 dark:text-neutral-400'
        }`}
      >
        {label}
      </label>

      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          className={`w-full bg-transparent py-2 text-sm font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden border-b transition-colors pointer-events-auto ${
            error
              ? 'border-rose-500 dark:border-rose-400'
              : isFocused
              ? 'border-neutral-900 dark:border-white'
              : 'border-neutral-300 dark:border-neutral-700'
          } ${className}`}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
      </div>

      {error && (
        <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-1">
          {error}
        </p>
      )}
    </div>
  );
});

AuthUnderlineInput.displayName = 'AuthUnderlineInput';

export default AuthUnderlineInput;
