import type { HoleState, WorldOverview } from "../lib/types";
import { Level11, Level12, Level16 } from "../pages/Act45Levels";

/**
 * Part 05 labs, shown under the slide diagram:
 *   climb  three fixes, one per cycle, run live on the 8 training evals
 *   split  the training evals next to the sealed production gating evals
 *   live   one line swaps the sandbox store for live search
 */
export function Step5HillClimbing({
  lab,
  overview,
  holes,
  onHolesChanged,
}: {
  lab: "climb" | "split" | "live";
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  if (lab === "climb") return <Level12 overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
  if (lab === "live") return <Level16 overview={overview} onHolesChanged={onHolesChanged} />;
  return <Level11 overview={overview} onHolesChanged={onHolesChanged} hideHeader />;
}
