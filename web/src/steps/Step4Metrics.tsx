import { ReliabilityDiagram, ThreeJudgesDiagram } from "../components/EvalDiagrams";
import { In } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level02, Level04, Level05 } from "../pages/Act12Levels";
import { COLORS, tint } from "./colors";

/**
 * Step 4 · Eval Metrics & Grader Tools:
 *   4a · Deterministic & Custom Code Judges (`kept.py`, `receipt.py`, `handoff.py`, `injection_guard.py`)
 *   4b · LLM-as-a-Judge & Calibration (Why generic judges miss allergies + binary rubric)
 *   4c · Reliability Metrics (`pass@k` vs `pass^k` across k repeated runs)
 */
export function Step4Metrics({
  part,
  overview,
  onHolesChanged,
}: {
  part: string;
  overview: WorldOverview;
  onHolesChanged: (h: HoleState[]) => void;
}) {
  if (part === "b") {
    return (
      <div className="space-y-8">
        <ThreeJudgesDiagram />
        <Level05 onHolesChanged={onHolesChanged} />
      </div>
    );
  }
  if (part === "c") {
    return (
      <div className="space-y-8">
        <ReliabilityDiagram />
        <Level04 overview={overview} />
      </div>
    );
  }

  /* 4a: Big Visual 3-Judge Diagram + Metric Toolkit + Custom Code Judge */
  return (
    <div className="space-y-10">
      <In>
        <ThreeJudgesDiagram />
      </In>

      <In delay={0.08}>
        <div className="mx-auto max-w-5xl rounded-3xl border border-hairline bg-card p-6 shadow-xl">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.28em] text-vibe-green">
            The 3 Metric Families (Choose the cheapest honest judge!)
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[
              {
                name: "1 · Deterministic / Code",
                color: COLORS.green,
                speed: "0ms · $0 · 100% repeatable",
                use: "Allergies, budget, shipping, stock, tool order, prompt-injection blocks.",
              },
              {
                name: "2 · LLM-as-a-Judge",
                color: COLORS.purple,
                speed: "Seconds · Needs calibration",
                use: "Subjective tone, helpfulness, hallucination/faithfulness — always binary 0/1.",
              },
              {
                name: "3 · Reliability (k Runs)",
                color: COLORS.amber,
                speed: "k× runs · Catches flakiness",
                use: "`pass@k` (can it work once?) vs `pass^k` (works every time for real users?).",
              },
            ].map((m) => (
              <div
                key={m.name}
                className="rounded-2xl border bg-overlay p-4"
                style={{ borderColor: tint(m.color, 0.35) }}
              >
                <h3 className="text-lg font-extrabold" style={{ color: m.color }}>{m.name}</h3>
                <p className="mt-1 font-mono text-xs text-fg-muted">{m.speed}</p>
                <p className="mt-2 text-sm text-fg">{m.use}</p>
              </div>
            ))}
          </div>
        </div>
      </In>

      <Level02 onHolesChanged={onHolesChanged} />
    </div>
  );
}
