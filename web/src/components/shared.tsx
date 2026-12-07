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

/**
 * Legacy step header. Pages now take their one title from the paired slide (PageTitle),
 * so the old kicker / title / blurb block renders nothing.
 */
export function StepHeader(_props: { kicker: string; title: string; blurb?: ReactNode; color?: string }) {
  return null;
}
