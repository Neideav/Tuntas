"use client";

import React from "react";
import { motion } from "motion/react";
import { SPRING_TRANSITIONS } from "@/lib/animations";

interface AnimatedToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  id?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizeConfig = {
  sm: { track: "w-8 h-4.5 p-0.5", thumb: "w-3.5 h-3.5", translate: 14 },
  md: { track: "w-11 h-6 p-0.5", thumb: "w-5 h-5", translate: 20 },
  lg: { track: "w-14 h-7.5 p-1", thumb: "w-5.5 h-5.5", translate: 24 },
};

/**
 * AnimatedToggle (React Bits inspired, React 19 & Next.js 15 App Router native)
 * Features smooth spring-driven thumb translation, tactile haptic scaling on tap,
 * and standard ARIA accessibility for screen readers.
 */
export function AnimatedToggle({
  checked,
  onChange,
  disabled = false,
  label,
  id,
  className = "",
  size = "md",
}: AnimatedToggleProps) {
  const currentSize = sizeConfig[size];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      onChange(!checked);
    }
  };

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        onKeyDown={handleKeyDown}
        className={`relative inline-flex items-center rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 ${
          currentSize.track
        } ${
          disabled ? "opacity-50 cursor-not-allowed" : ""
        } ${
          checked
            ? "bg-sky-600 dark:bg-sky-500"
            : "bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 dark:hover:bg-slate-600"
        }`}
      >
        <motion.span
          layout
          transition={SPRING_TRANSITIONS.snappy}
          animate={{
            x: checked ? currentSize.translate : 0,
          }}
          className={`pointer-events-none inline-block rounded-full bg-white shadow-md ring-0 ${currentSize.thumb}`}
        />
      </button>
      {label && (
        <span
          className={`text-sm select-none cursor-pointer ${
            disabled ? "text-slate-400 dark:text-slate-500 cursor-not-allowed" : "text-slate-700 dark:text-slate-300"
          }`}
          onClick={() => !disabled && onChange(!checked)}
        >
          {label}
        </span>
      )}
    </div>
  );
}
