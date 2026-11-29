'use client';

import React, { useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, AlertCircle } from 'lucide-react';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  options?: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className = '',
      label,
      error,
      helperText,
      leftIcon,
      options,
      children,
      id,
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const selectId = id || `select-${generatedId}`;
    const errorId = `${selectId}-error`;
    const helperId = `${selectId}-helper`;

    const describedBy = error ? errorId : helperText ? helperId : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className={`block text-xs font-bold uppercase tracking-wider select-none ${
              error
                ? 'text-rose-600 dark:text-rose-400'
                : disabled
                ? 'text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
                : 'text-neutral-700 dark:text-neutral-300 cursor-pointer'
            }`}
          >
            {label}
            {required && <span className="text-rose-500 ml-1" aria-hidden="true">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          {leftIcon && (
            <div
              className={`absolute left-3.5 flex items-center pointer-events-none shrink-0 transition-colors ${
                error
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-neutral-400 dark:text-neutral-500'
              }`}
            >
              {leftIcon}
            </div>
          )}

          <select
            id={selectId}
            ref={ref}
            disabled={disabled}
            required={required}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            aria-required={required}
            className={`w-full h-10 rounded-xl bg-surface text-foreground border text-xs sm:text-sm appearance-none transition-all duration-150 cursor-pointer focus:outline-none focus:ring-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-neutral-100 dark:disabled:bg-neutral-800/40 ${
              leftIcon ? 'pl-10' : 'pl-3.5'
            } pr-10 ${
              error
                ? 'border-rose-500 dark:border-rose-400 focus:border-rose-500 dark:focus:border-rose-400 focus:ring-rose-400/30'
                : 'border-border hover:border-neutral-400 dark:hover:border-neutral-600 focus:border-neutral-900 dark:focus:border-white focus:ring-neutral-400/50 dark:focus:ring-neutral-600/50'
            } ${className}`}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                    {opt.label}
                  </option>
                ))
              : children}
          </select>

          <div className="absolute right-3.5 flex items-center pointer-events-none text-neutral-400 dark:text-neutral-500 shrink-0">
            <ChevronDown className="h-4 w-4" />
          </div>
        </div>

        <AnimatePresence mode="wait">
          {error ? (
            <motion.div
              key="select-error"
              id={errorId}
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </motion.div>
          ) : helperText ? (
            <motion.p
              key="select-helper"
              id={helperId}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="text-xs text-neutral-500 dark:text-neutral-400 leading-normal"
            >
              {helperText}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    );
  }
);

Select.displayName = 'Select';
