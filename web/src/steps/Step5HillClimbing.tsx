import { HillClimbCycleDiagram, HillClimbVsGateDiagram } from "../components/EvalDiagrams";
import { In, StepHeader } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level11, Level12, Level16 } from "../pages/Act45Levels";
import { COLORS } from "./colors";

const COMPARE_ROWS = [
  {
    aspect: "Goal",
    hill: "Discover WHY the agent fails and systematically push quality up (`0/8 → 8/8`).",
    gate: "Block bad releases & catch hidden regressions before code ships to users.",
  },
  {
    aspect: "Dataset",
    hill: "Learning Set (`train8`) — open to inspect trajectories & error buckets.",
    gate: "Holdout Set (`holdout8` · Surprise Guests) — sealed until release day.",
  },
  {
    aspect: "Cadence",
    hill: "Tight inner loop: toggle ONE lever → re-run (~5s) → diff → repeat.",
    gate: "Outer CI/CD door: runs on PR / release with hard thresholds (`exit 1` on fail).",
  },
  {
    aspect: "Golden Rule",
    hill: "Change ONE thing per cycle and beat variance noise (`±1`) before keeping it.",
    gate: "Never tune prompts or hand-patch rules directly against the holdout set!",
  },
];

/**
 * Step 5 · Advanced Eval Workflow — Hill-Climbing Focus:
 *   5a · How Hill-Climbing Works (5-Step Loop + Failure-Bucket Waterfall + Hill-Climb vs. Gatekeeping + Split)
 *   5b · Run 1-3 Live Cycles & Make 3 Real Agent Improvements (`HOLE_L12_CYCLE1..3`)
 *   5c · 1-Line Swap from Fake SQLite Store to Live Google Search Grounding (`HOLE_L16_GROUNDING`)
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
    return <Level16 overview={overview} onHolesChanged={onHolesChanged} />;
  }

  /* 5a: Complete Hill-Climbing Mental Model + Failure-Bucket Waterfall + Gatekeeping Contrast + Split */
  return (
    <div className="space-y-9">
      <StepHeader
        kicker="Step 5a · Hill-Climbing Evals & Learning vs. Holdout Split"
        color={COLORS.amber}
        title="How Hill-Climbing Turns 0/8 Into 8/8 Without Overfitting."
        blurb="Don't guess randomly. Group failures into buckets, fix ONE capability per cycle on `train8`, and keep `holdout8` sealed for ship day."
      />

      <In delay={0.05}>
        <HillClimbCycleDiagram />
      </In>

      <In delay={0.12}>
        <HillClimbVsGateDiagram />
      </In>

      {/* Crisp Hill-Climbing vs. Gatekeeping Side-by-Side Table */}
      <In delay={0.18}>
        <div className="overflow-hidden rounded-3xl border border-hairline bg-card/90 shadow-xl">
          <div className="grid grid-cols-[120px_1fr_1fr] border-b border-hairline bg-overlay px-5 py-3.5 text-xs font-black uppercase tracking-widest md:grid-cols-[150px_1fr_1fr]">
            <span className="text-fg-muted">Dimension</span>
            <span className="text-vibe-amber">⛰️ Hill-Climbing (Iterate)</span>
            <span className="text-vibe-purple">🚪 Gatekeeping (Ship Gate)</span>
          </div>
          {COMPARE_ROWS.map((row, idx) => (
            <div
              key={row.aspect}
              className={`grid grid-cols-[120px_1fr_1fr] gap-4 px-5 py-3.5 text-sm md:grid-cols-[150px_1fr_1fr] md:text-base ${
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
