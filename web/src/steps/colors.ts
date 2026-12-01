/** Step accent palette mirroring VibeStudio. */
export const COLORS = {
  cyan: "var(--vibe-cyan)",
  purple: "var(--vibe-purple)",
  blue: "var(--vibe-blue)",
  amber: "var(--vibe-amber)",
  green: "var(--vibe-green)",
  red: "var(--vibe-red)",
};

export function tint(color: string, alpha: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;
}
