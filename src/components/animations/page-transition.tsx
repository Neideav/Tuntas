"use client";

import React from "react";
import { motion, type Variants } from "motion/react";
import { pageTransition } from "@/lib/animations";

interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
  variants?: Variants;
}

/**
 * Lightweight Page Transition wrapper
 * Provides subtle opacity + translateY entrance without blocking Next.js streaming or navigation.
 */
export function PageTransition({
  children,
  className = "",
  variants = pageTransition,
}: PageTransitionProps) {
  return (
    <motion.div
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}

