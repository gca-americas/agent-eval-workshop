import { motion } from "framer-motion";
import type { ReactNode } from "react";

/** Fade-and-rise a block in on mount (VibeStudio signature motion). */
export function In({
  delay = 0,
  y = 18,
  className = "",
  children,
}: {
  delay?: number;
  y?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Uppercase mono kicker above a heading. */
export function Kicker({ children, color = "var(--color-vibe-cyan)" }: { children: ReactNode; color?: string }) {
  return (
    <p className="font-mono text-xs font-semibold uppercase tracking-[0.32em]" style={{ color }}>
      {children}
    </p>
  );
}

/** Centered step header (VibeStudio layout, bigger text, 1-sentence max blurb). */
export function StepHeader({
  kicker,
  title,
  blurb,
  color,
}: {
  kicker: string;
  title: string;
  blurb?: ReactNode;
  color?: string;
}) {
  return (
    <In className="mx-auto max-w-3xl text-center">
      <Kicker color={color}>{kicker}</Kicker>
      <h1 className="font-display text-balance mt-3 text-4xl leading-tight md:text-5xl">{title}</h1>
      {blurb && <p className="mx-auto mt-4 max-w-2xl text-balance text-lg text-fg-muted md:text-xl">{blurb}</p>}
    </In>
  );
}
