import { HillClimbVsGateDiagram } from "../components/EvalDiagrams";
import { In } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level11, Level12, Level16 } from "../pages/Act45Levels";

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

  /* 5a: Visual Hill-Climbing Mountain vs Locked Holdout Door Diagram + Split */
  return (
    <div className="space-y-9">
      <In>
        <HillClimbVsGateDiagram />
      </In>

      <Level11 overview={overview} onHolesChanged={onHolesChanged} />
    </div>
  );
}
