'use client';

import React, { forwardRef, useState, useId } from 'react';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';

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
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const { t } = useTranslation();
    const [isFocused, setIsFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const reactGeneratedId = useId();
    const inputId = id || props.name || `auth-pwd-${reactGeneratedId}`;
    const errorId = `${inputId}-error`;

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
              : disabled
              ? 'text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
              : isFocused
              ? 'text-neutral-900 dark:text-white'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          {label}
          {required && <span className="text-rose-500 ms-1" aria-hidden="true">*</span>}
        </label>

        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            type={showPassword ? 'text' : 'password'}
            disabled={disabled}
            required={required}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            aria-required={required}
            className={`w-full bg-transparent py-2 pe-9 text-sm font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden border-b transition-colors tracking-normal pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed ${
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
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleVisibility}
            disabled={disabled}
            aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
            className="absolute end-0 text-neutral-400 hover:text-neutral-900 dark:text-neutral-500 dark:hover:text-white transition p-2 cursor-pointer focus:outline-hidden disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="pwd-error"
              id={errorId}
              role="alert"
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-1"
            >
              <AlertCircle className="h-3 w-3 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';
