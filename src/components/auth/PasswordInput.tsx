'use client';

import React, { forwardRef, useState, useId } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
  onVisibilityChange?: (isVisible: boolean) => void;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    {
      label,
      error,
      className = '',
      onFocus,
      onBlur,
      onVisibilityChange,
      id,
      ...props
    },
    ref
  ) => {
    const [isFocused, setIsFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const reactGeneratedId = useId();
    const inputId = id || props.name || `auth-pwd-${reactGeneratedId}`;

    const toggleVisibility = () => {
      const next = !showPassword;
      setShowPassword(next);
      onVisibilityChange?.(next);
    };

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

        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            type={showPassword ? 'text' : 'password'}
            className={`w-full bg-transparent py-2 pr-9 text-sm font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden border-b transition-colors tracking-normal pointer-events-auto ${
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

          <button
            type="button"
            onClick={toggleVisibility}
            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            className="absolute right-0 text-neutral-400 hover:text-neutral-900 dark:text-neutral-500 dark:hover:text-white transition p-2 cursor-pointer focus:outline-hidden"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>

        {error && (
          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-1">
            {error}
          </p>
        )}
      </div>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';

export default PasswordInput;
