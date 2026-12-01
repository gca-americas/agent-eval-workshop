import { In } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level11, Level12, Level16 } from "../pages/Act45Levels";
import { COLORS, tint } from "./colors";

/**
 * Step 5 · Advanced Eval Workflow — Hill-Climbing Focus:
 *   5a · Hill-Climbing vs. Gatekeeping + Learning Set vs. Holdout Set (`HOLE_L11_SPLIT`)
 *   5b · Run 1-3 Cycles & Make 3 Real Agent Improvements (`HOLE_L12_CYCLE1..3`)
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

  /* 5a: Hill-Climbing vs Gatekeeping Contrast + Learning/Holdout Split */
  return (
    <div className="space-y-9">
      <In>
        <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
          <div
            className="rounded-3xl border-2 bg-card p-6 shadow-xl"
            style={{ borderColor: tint(COLORS.amber, 0.55) }}
          >
            <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-vibe-amber">
              Mode 1 · Hill-Climbing Evals (Workshop Focus)
            </p>
            <h3 className="font-display mt-2 text-2xl md:text-3xl">Climb from 0/8 → 8/8 on Learning Set</h3>
            <p className="mt-2 text-base text-fg-muted">
              Inspect trajectory + failure points → change <strong>one</strong> capability → re-run → keep what moves the score.
            </p>
          </div>
          <div
            className="rounded-3xl border-2 bg-card p-6 shadow-xl"
            style={{ borderColor: tint(COLORS.purple, 0.5) }}
          >
            <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-vibe-purple">
              Mode 2 · Gatekeeping Evals (Concept + Final Exam)
            </p>
            <h3 className="font-display mt-2 text-2xl md:text-3xl">Holdout Set prevents overfitting</h3>
            <p className="mt-2 text-base text-fg-muted">
              Never peek while iterating! Run untouched Surprise Guests (`holdout8`) as a one-button gate before shipping.
            </p>
          </div>
        </div>
      </In>

      <Level11 overview={overview} onHolesChanged={onHolesChanged} />
    </div>
  );
}
