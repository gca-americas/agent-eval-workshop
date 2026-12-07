import { useState } from "react";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level13, Level14, Level15 } from "../pages/Act45Levels";

/**
 * Part 06 labs, shown under the slide diagram:
 *   a  recorded auto-tuning runs: tuned on `kept`, and tuned on star ratings
 *   b  the release gate: run it on the production gating evals and read the exit code
 */
export function Step6SelfHealing({
  part,
  overview,
  onHolesChanged,
}: {
  part: string;
  overview: WorldOverview;
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [tuned, setTuned] = useState<"kept" | "stars">("kept");
  if (part === "b") return <Level15 onHolesChanged={onHolesChanged} />;
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap gap-3">
        {(["kept", "stars"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTuned(t)}
            className={`rounded-2xl border-2 px-5 py-3 text-xl font-bold ${
              tuned === t
                ? t === "kept"
                  ? "border-vibe-green bg-vibe-green/10 text-vibe-green"
                  : "border-vibe-red bg-vibe-red/10 text-vibe-red"
                : "border-hairline text-fg-muted"
            }`}
          >
            {t === "kept" ? "Tuned on kept" : "Tuned on ★ stars"}
          </button>
        ))}
      </div>
      {tuned === "kept" ? <Level13 overview={overview} /> : <Level14 overview={overview} />}
    </div>
  );
}
