"use client";

import React from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { Loader2 } from "lucide-react";

export interface MotionButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
}

const variantStyles: Record<string, string> = {
  primary:
    "bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white shadow-sm shadow-sky-600/20",
  secondary:
    "bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200 dark:bg-[#202020] dark:hover:bg-neutral-700 dark:text-neutral-100",
  outline:
    "border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:bg-neutral-800/30 text-neutral-700 dark:text-neutral-300 dark:border-neutral-700 dark:hover:bg-neutral-800 dark:text-neutral-200",
  danger:
    "bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white shadow-sm shadow-rose-600/20",
  ghost:
    "hover:bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-foreground dark:hover:bg-neutral-800 dark:text-neutral-400 dark:text-neutral-500 dark:hover:text-neutral-100",
};

const sizeStyles: Record<string, string> = {
  sm: "px-3 py-1.5 text-xs gap-1.5 rounded-lg",
  md: "px-4 py-2 text-sm gap-2 rounded-xl",
  lg: "px-5 py-2.5 text-base gap-2.5 rounded-xl",
};

/**
 * MotionButton
 * High-performance micro-interaction button with snappy spring hover/tap physics.
 * Safe for React 19 and Next.js 15.
 */
export function MotionButton({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  leftIcon,
  rightIcon,
  className = "",
  disabled,
  ...props
}: MotionButtonProps) {
  const isDisabled = disabled || isLoading;

  return (
    <motion.button
      whileHover={isDisabled ? undefined : { scale: 1.015 }}
      whileTap={isDisabled ? undefined : { scale: 0.98 }}
      transition={{ type: "spring", stiffness: 450, damping: 25 }}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-medium transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 ${
        variantStyles[variant]
      } ${sizeStyles[size]} ${
        isDisabled ? "opacity-60 cursor-not-allowed pointer-events-none" : ""
      } ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </motion.button>
  );
}
