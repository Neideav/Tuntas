'use client';

import React, { useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle } from 'lucide-react';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  showCount?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      className = '',
      label,
      error,
      helperText,
      id,
      disabled,
      required,
      maxLength,
      showCount = false,
      value,
      defaultValue,
      onChange,
      rows = 3,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const textareaId = id || `textarea-${generatedId}`;
    const errorId = `${textareaId}-error`;
    const helperId = `${textareaId}-helper`;

    const describedBy = error ? errorId : helperText ? helperId : undefined;

    // Calculate current character length
    const currentLength = typeof value === 'string' ? value.length : 0;

    return (
      <div className="w-full space-y-1.5">
        <div className="flex items-center justify-between">
          {label && (
            <label
              htmlFor={textareaId}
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

          {showCount && maxLength && (
            <span
              className={`text-[10px] font-medium ${
                currentLength >= maxLength
                  ? 'text-rose-500 font-bold'
                  : 'text-neutral-400 dark:text-neutral-500'
              }`}
            >
              {currentLength}/{maxLength}
            </span>
          )}
        </div>

        <div className="relative">
          <textarea
            id={textareaId}
            ref={ref}
            rows={rows}
            disabled={disabled}
            required={required}
            maxLength={maxLength}
            value={value}
            defaultValue={defaultValue}
            onChange={onChange}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            aria-required={required}
            className={`w-full rounded-xl bg-surface text-foreground border text-xs sm:text-sm p-3 transition-all duration-150 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 resize-y disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-neutral-100 dark:disabled:bg-neutral-800/40 ${
              error
                ? 'border-rose-500 dark:border-rose-400 focus:border-rose-500 dark:focus:border-rose-400 focus:ring-rose-400/30'
                : 'border-border hover:border-neutral-400 dark:hover:border-neutral-600 focus:border-neutral-900 dark:focus:border-white focus:ring-neutral-400/50 dark:focus:ring-neutral-600/50'
            } ${className}`}
            {...props}
          />
        </div>

        <AnimatePresence mode="wait">
          {error ? (
            <motion.div
              key="textarea-error"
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
              key="textarea-helper"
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

Textarea.displayName = 'Textarea';
