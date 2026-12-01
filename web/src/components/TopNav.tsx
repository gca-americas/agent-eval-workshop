import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { Moon, Store, Sun, TerminalSquare } from "lucide-react";
import { tint } from "../steps/colors";
import { useTheme } from "./ThemeContext";

export interface StepMeta {
  slug: string;
  label: string;
  color: string;
  nextLabel?: string;
  parts?: { id: string; label: string }[];
}

export const STEPS: StepMeta[] = [
  {
    slug: "foundation",
    label: "What is Eval?",
    color: "var(--vibe-cyan)",
    nextLabel: "Build the gift agent",
  },
  {
    slug: "build",
    label: "Build Agent",
    color: "var(--vibe-blue)",
    nextLabel: "Explore eval dimensions",
    parts: [
      { id: "a", label: "Personal Gift-Finder & SQLite DB" },
      { id: "b", label: "Orchestration & Multi-Agent Workflow" },
    ],
  },
  {
    slug: "dimensions",
    label: "Eval Dimensions (6)",
    color: "var(--vibe-purple)",
    nextLabel: "Learn metrics & judges",
    parts: [
      { id: "a", label: "Tool Use" },
      { id: "b", label: "Agent Response" },
      { id: "c", label: "Trajectory" },
      { id: "d", label: "Multi-Turn" },
      { id: "e", label: "Orchestration Handoff" },
      { id: "f", label: "End-to-End System" },
    ],
  },
  {
    slug: "metrics",
    label: "Metrics & Judges",
    color: "var(--vibe-green)",
    nextLabel: "Hill-climbing lab",
    parts: [
      { id: "a", label: "Deterministic & Code Judges" },
      { id: "b", label: "LLM-as-a-Judge" },
      { id: "c", label: "Reliability (pass@k vs pass^k)" },
    ],
  },
  {
    slug: "hill-climb",
    label: "Hill-Climbing",
    color: "var(--vibe-amber)",
    nextLabel: "Self-improvement & gate",
    parts: [
      { id: "a", label: "Learning vs. Holdout Split" },
      { id: "b", label: "3-Cycle Climb (0/8 → 8/8)" },
      { id: "c", label: "1-Line Swap → Google Search" },
    ],
  },
  {
    slug: "self-heal",
    label: "Self-Improve",
    color: "var(--vibe-cyan)",
    nextLabel: "Summary",
    parts: [
      { id: "a", label: "Auto-Optimize (GEPA) & Trap" },
      { id: "b", label: "Eval Gate & Self-Healing Loop" },
    ],
  },
  {
    slug: "summary",
    label: "Summary",
    color: "var(--vibe-purple)",
  },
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
          <span className="hidden font-mono text-xs uppercase tracking-widest text-fg-muted sm:inline">
            · Hearth &amp; Ribbon · Agent Eval with ADK
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-xl border border-vibe-amber/45 bg-vibe-amber/12 px-3.5 py-2 text-sm font-bold text-vibe-amber transition-colors hover:bg-vibe-amber/20"
          >
            <Store size={16} />
            <span className="hidden sm:inline">Open Giftshop App</span>
          </Link>
          <button
            onClick={onOpenInspector}
            className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-overlay px-3.5 py-2 text-sm font-semibold text-fg transition-colors hover:bg-card-hover"
          >
            <TerminalSquare size={16} className="text-vibe-cyan" />
            <span className="hidden sm:inline">ADK Inspector</span>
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
                      ? "rounded-xl px-3.5 py-1.5 text-sm font-semibold"
                      : "h-8 w-8 rounded-full border-hairline bg-overlay/70 font-mono text-xs font-semibold text-fg-muted hover:scale-105 hover:bg-hairline hover:text-fg"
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
                  {isActive && <span className="whitespace-nowrap">{s.label}</span>}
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
                    className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition-all ${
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
