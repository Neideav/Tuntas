'use client';

import React, { forwardRef, useState, useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle } from 'lucide-react';

interface AuthUnderlineInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const AuthUnderlineInput = forwardRef<
  HTMLInputElement,
  AuthUnderlineInputProps
>(({ label, error, className = '', onFocus, onBlur, id, disabled, required, ...props }, ref) => {
  const [isFocused, setIsFocused] = useState(false);
  const reactGeneratedId = useId();
  const inputId = id || props.name || `auth-input-${reactGeneratedId}`;
  const errorId = `${inputId}-error`;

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
        {required && <span className="text-rose-500 ml-1" aria-hidden="true">*</span>}
      </label>

      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          required={required}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          aria-required={required}
          className={`w-full bg-transparent py-2 text-sm font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden border-b transition-colors pointer-events-auto disabled:opacity-50 disabled:cursor-not-allowed ${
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

      <AnimatePresence mode="wait">
        {error && (
          <motion.div
            key="underline-error"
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
});

AuthUnderlineInput.displayName = 'AuthUnderlineInput';

export default AuthUnderlineInput;
