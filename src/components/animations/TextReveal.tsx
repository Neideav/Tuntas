"use client";

import React, { useMemo } from "react";
import { motion, type Variants } from "motion/react";
import { SPRING_TRANSITIONS } from "@/lib/animations";

interface TextRevealProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "span";
}

const wordVariants: Variants = {
  hidden: { opacity: 0, y: 8, filter: "blur(4px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: SPRING_TRANSITIONS.tight,
  },
};

/**
 * TextReveal (React Bits inspired, React 19 & Next.js 15 App Router native)
 * Renders text with subtle staggered reveal without causing Cumulative Layout Shift (CLS).
 */
export function TextReveal({
  text,
  className = "",
  delay = 0,
  stagger = 0.04,
  as: Component = "span",
}: TextRevealProps) {
  const words = useMemo(() => text.split(" "), [text]);

  const containerVariants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: stagger,
        delayChildren: delay,
      },
    },
  };

  return (
    <motion.span
      className={`inline-flex flex-wrap gap-x-[0.25em] ${className}`}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      aria-label={text}
    >
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          variants={wordVariants}
          className="inline-block"
        >
          {word}
        </motion.span>
      ))}
    </motion.span>
  );
}
