import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { Moon, Store, Sun, TerminalSquare } from "lucide-react";
import { tint } from "../steps/colors";
import { useTheme } from "./ThemeContext";
import { PreflightChip } from "../steps/Parts";
import { ModeSwitch } from "./lab";

export interface StepMeta {
  slug: string;
  label: string;
  color: string;
  nextLabel?: string;
  parts?: { id: string; label: string }[];
}

export const STEPS: StepMeta[] = [
  {
    slug: "foundation", label: "Story", color: "var(--vibe-green)", nextLabel: "Build",
    parts: [
      { id: "a", label: "Gift crisis" },
      { id: "b", label: "Eval vs unit test" },
      { id: "c", label: "Three layers" },
    ],
  },
  {
    slug: "build", label: "Build", color: "var(--vibe-amber)", nextLabel: "Dimensions",
    parts: [
      { id: "a", label: "One agent" },
      { id: "b", label: "A team workflow" },
      { id: "c", label: "Save a chat as a test" },
    ],
  },
  {
    slug: "dimensions", label: "Dimensions", color: "var(--vibe-red)", nextLabel: "Judges",
    parts: [
      { id: "a", label: "Tool use" },
      { id: "b", label: "Grounded response" },
      { id: "c", label: "Trajectory" },
      { id: "d", label: "Multi-turn" },
      { id: "e", label: "Handoff" },
      { id: "f", label: "End to end" },
    ],
  },
  {
    slug: "metrics", label: "Judges", color: "var(--vibe-cyan)", nextLabel: "Hill-climbing",
    parts: [
      { id: "a", label: "Kinds of judge" },
      { id: "b", label: "Write a code judge" },
      { id: "c", label: "Write an LLM judge" },
      { id: "d", label: "Several judges" },
      { id: "e", label: "Reliability" },
    ],
  },
  {
    slug: "hill-climb", label: "Hill-climbing", color: "var(--vibe-blue)", nextLabel: "Self-healing",
    parts: [
      { id: "a", label: "The climb" },
      { id: "b", label: "The final exam" },
    ],
  },
  {
    slug: "self-heal", label: "Self-healing", color: "var(--vibe-purple)", nextLabel: "Summary",
    parts: [
      { id: "a", label: "Release gate" },
      { id: "b", label: "Heal from production" },
      { id: "c", label: "Auto-tune" },
    ],
  },
  { slug: "summary", label: "Summary", color: "var(--vibe-green)" },
];

/**
 * Exact VibeStudio floating 2-row (+ sub-part chips) header:
 * Brand bar on top, numbered circle roadmap in the middle, sub-part chips below.
 */
export function TopNav({
  activeSlug,
  onOpenStore,
  onOpenInspector,
}: {
  activeSlug: string;
  onOpenStore: () => void;
  onOpenInspector: () => void;
}) {
  const { theme, toggle } = useTheme();
  const activeRef = useRef<HTMLAnchorElement>(null);
  const activeIndex = STEPS.findIndex((s) => s.slug === activeSlug);
  const active = STEPS[activeIndex];
  const { part } = useParams();
  const PART_ALIASES: Record<string, string> = {
    tool: "a",
    tools: "a",
    response: "b",
    grounding: "b",
    trajectory: "c",
    "multi-turn": "d",
    multiturn: "d",
    handoff: "e",
    orchestration: "e",
    "end-to-end": "f",
    e2e: "f",
  };
  const normalizedPart = part ? (PART_ALIASES[part] ?? part) : undefined;
  const activePart = active?.parts
    ? active.parts.some((p) => p.id === normalizedPart)
      ? normalizedPart
      : active.parts[0].id
    : undefined;

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeSlug]);

  return (
    <nav className="sticky top-0 z-50 border-b border-hairline bg-card/45 backdrop-blur-xl">
      {/* Row 1: Brand + compact utilities */}
      <div className="mx-auto flex h-15 max-w-7xl items-center justify-between px-4 md:px-8">
        <Link to="/step/foundation" className="flex items-center gap-2.5" aria-label="EvalStudio home">
          <span className="font-display text-2xl tracking-tight">
            Eval<span className="holo-text">Studio</span>
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <PreflightChip />
          <ModeSwitch />
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-xl border border-vibe-amber/45 bg-vibe-amber/12 px-3.5 py-2 text-sm font-bold text-vibe-amber transition-colors hover:bg-vibe-amber/20"
          >
            <Store size={16} />
            <span className="hidden sm:inline">Giftshop</span>
          </Link>
          <button
            onClick={onOpenInspector}
            className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-overlay px-3.5 py-2 text-sm font-semibold text-fg transition-colors hover:bg-card-hover"
          >
            <TerminalSquare size={16} className="text-vibe-cyan" />
            <span className="hidden sm:inline">adk web</span>
          </button>
          <button
            onClick={toggle}
            className="rounded-xl p-2 transition-opacity hover:opacity-80"
            aria-label="Toggle theme"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-5 w-5 text-vibe-amber" />
            ) : (
              <Moon className="h-5 w-5 text-vibe-purple" />
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Exact VibeStudio numbered circle roadmap (1 -> 7) */}
      <div className="border-t border-hairline bg-card/25 px-4 py-2.5 backdrop-blur-md md:px-8">
        <ol className="mx-auto flex max-w-7xl items-center justify-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none]">
          {STEPS.map((s, i) => {
            const isActive = i === activeIndex;
            const done = i < activeIndex;
            return (
              <li key={s.slug} className="flex shrink-0 items-center gap-1.5">
                {i > 0 && <span className="px-0.5 text-sm text-fg-muted/35">›</span>}
                <Link
                  to={`/step/${s.slug}`}
                  ref={isActive ? activeRef : null}
                  title={`Step ${i + 1}: ${s.label}`}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex items-center justify-center gap-2 border transition-all ${
                    isActive
                      ? "rounded-xl px-4 py-1.5 text-base font-bold"
                      : "rounded-xl border-hairline px-4 py-1.5 text-base font-semibold text-fg-muted hover:bg-hairline hover:text-fg"
                  }`}
                  style={
                    isActive
                      ? { background: tint(s.color, 0.14), color: s.color, borderColor: tint(s.color, 0.38) }
                      : done
                        ? { color: s.color, borderColor: tint(s.color, 0.42) }
                        : undefined
                  }
                >
                  <span
                    className={
                      isActive
                        ? "flex h-5 w-5 items-center justify-center rounded-full bg-overlay font-mono text-xs"
                        : ""
                    }
                  >
                    {done && !isActive ? "✓" : i + 1}
                  </span>
                  <span className="whitespace-nowrap">{s.label}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Row 3: Sub-step chips */}
      {active?.parts && (
        <div className="border-t border-hairline bg-card/20 px-4 py-2 backdrop-blur-md md:px-8">
          <ol className="mx-auto flex max-w-7xl items-center justify-center gap-2 overflow-x-auto [scrollbar-width:none]">
            {active.parts.map((p, i) => {
              const on = p.id === activePart;
              const done = active.parts!.findIndex((q) => q.id === activePart) > i;
              return (
                <li key={p.id} className="shrink-0">
                  <Link
                    to={`/step/${active.slug}/${p.id}`}
                    aria-current={on ? "page" : undefined}
                    className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-base transition-all ${
                      on ? "font-semibold" : "text-fg-muted hover:text-fg"
                    }`}
                    style={
                      on
                        ? { background: tint(active.color, 0.14), color: active.color, borderColor: tint(active.color, 0.42) }
                        : { borderColor: done ? tint(active.color, 0.42) : "var(--hairline)" }
                    }
                  >
                    <span className="font-mono text-xs font-bold">
                      {activeIndex + 1}
                      {p.id}
                    </span>
                    <span>{p.label}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </nav>
  );
}
