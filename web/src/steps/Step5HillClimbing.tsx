import {
  HillClimbCycleDiagram,
  HillClimbVsGateDiagram,
  SandboxToLiveDiagram,
} from "../components/EvalDiagrams";
import { In, StepHeader } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level11, Level12, Level16 } from "../pages/Act45Levels";
import { COLORS } from "./colors";

const COMPARE_ROWS = [
  {
    aspect: "Goal",
    hill: "Find WHY the agent fails and climb `0/8 → 8/8`.",
    gate: "Block bad releases before code ships to shoppers.",
  },
  {
    aspect: "Dataset",
    hill: "Homework (`train8`) — open to inspect & iterate.",
    gate: "Final Exam (`holdout8`) — sealed until ship day!",
  },
  {
    aspect: "Rule",
    hill: "Change ONE fix at a time; verify the jump beats noise.",
    gate: "Never tune directly against the sealed exam!",
  },
];

/**
 * Step 5 · Hill-Climbing Evals (Using Your Ruler to Go 0/8 → 8/8):
 *   5a · Why Hill-Climbing? (Story Bridge + 5-Step Loop + Failure Waterfall + Homework vs Exam Split)
 *   5b · Do 3 Real Fixes Live (`Fix #1 Address Book` → `Fix #2 Filters/Details` → `Fix #3 History`)
 *   5c · Why Swap 1 Line? (Move the tested 8/8 agent from Fake SQLite Sandbox → Real Google Search!)
 */
export function Step5HillClimbing({
  part,
  overview,
  holes,
  onHolesChanged,
}: {
  part: string;
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  if (part === "b") {
    return <Level12 overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
  }
  if (part === "c") {
    return (
      <div className="space-y-8">
        <In>
          <SandboxToLiveDiagram />
        </In>
        <Level16 overview={overview} onHolesChanged={onHolesChanged} />
      </div>
    );
  }

  /* 5a: Complete Hill-Climbing Story Bridge + 5-Step Loop + Failure Waterfall + Homework vs Exam Split */
  return (
    <div className="space-y-8">
      <StepHeader
        kicker="Step 5a · Hill-Climbing & Learning vs. Holdout Split"
        color={COLORS.amber}
        title="Now use your judges to actually improve the agent (0/8 → 8/8)."
        blurb="Hill-Climbing is simply: measure → group failures → add 1 fix → re-measure. Practice on Homework (`train8`), keep the Final Exam (`holdout8`) sealed!"
      />

      <In delay={0.05}>
        <HillClimbCycleDiagram />
      </In>

      <In delay={0.1}>
        <HillClimbVsGateDiagram />
      </In>

      {/* Compact 3-Row Hill-Climbing vs. Gatekeeping Table */}
      <In delay={0.14}>
        <div className="overflow-hidden rounded-3xl border border-hairline bg-card/90 shadow-xl">
          <div className="grid grid-cols-[100px_1fr_1fr] border-b border-hairline bg-overlay px-5 py-3 text-xs font-black uppercase tracking-widest md:grid-cols-[130px_1fr_1fr]">
            <span className="text-fg-muted">Contrast</span>
            <span className="text-vibe-amber">⛰️ Hill-Climbing (Homework)</span>
            <span className="text-vibe-purple">🚪 Gatekeeping (Final Exam)</span>
          </div>
          {COMPARE_ROWS.map((row, idx) => (
            <div
              key={row.aspect}
              className={`grid grid-cols-[100px_1fr_1fr] gap-4 px-5 py-3 text-sm md:grid-cols-[130px_1fr_1fr] md:text-base ${
                idx > 0 ? "border-t border-hairline" : ""
              }`}
            >
              <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-fg-muted md:text-sm">
                {row.aspect}
              </span>
              <span className="font-semibold text-fg">{row.hill}</span>
              <span className="font-semibold text-fg-muted">{row.gate}</span>
            </div>
          ))}
        </div>
      </In>

      <Level11 overview={overview} onHolesChanged={onHolesChanged} hideHeader />
    </div>
  );
}
