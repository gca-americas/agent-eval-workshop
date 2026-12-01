import { ReliabilityDiagram, ThreeJudgesDiagram } from "../components/EvalDiagrams";
import { In } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level02, Level04, Level05 } from "../pages/Act12Levels";
import { COLORS, tint } from "./colors";

function Step4MapBanner({ active }: { active: "a" | "b" | "c" }) {
  const pills = [
    { id: "a", group: "Score 1 Run", title: "4a · Code Judge", sub: "Hard facts ($0, 0ms)", c: COLORS.green },
    { id: "b", group: "Score 1 Run", title: "4b · LLM Judge", sub: "Soft tone (calibrated)", c: COLORS.purple },
    { id: "c", group: "Beat Randomness", title: "4c · Reliability (k Runs)", sub: "pass@k vs pass^k (NOT a 3rd judge!)", c: COLORS.amber },
  ];
  return (
    <div className="mx-auto max-w-5xl rounded-3xl border border-hairline bg-card/90 p-4 shadow-xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono text-xs font-black uppercase tracking-[0.22em] text-vibe-green">
          📍 Story Check: Building the Ruler for our Step 2a Gift Agent (before improving it in Step 5)
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {pills.map((p) => {
          const on = p.id === active;
          return (
            <div
              key={p.id}
              className="rounded-2xl border-2 px-4 py-3"
              style={{
                borderColor: on ? p.c : "var(--hairline)",
                background: on ? tint(p.c, 0.12) : "var(--overlay)",
              }}
            >
              <span className="font-mono text-[11px] font-black uppercase tracking-wider" style={{ color: p.c }}>
                {p.group}
              </span>
              <p className="mt-0.5 text-base font-black text-fg">{p.title}</p>
              <p className="text-xs font-semibold text-fg-muted">{p.sub}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Step 4 · Eval Metrics & Judges:
 *   4a · Code Judge (Hard objective rules: allergies, budget, shipping, stock, repeats)
 *   4b · LLM-as-a-Judge (Soft quality: tone & helpfulness, calibrated against bad gifts)
 *   4c · Reliability (NOT a 3rd judge — running k times to catch AI randomness: pass@k vs pass^k)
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
        <In>
          <Step4MapBanner active="b" />
        </In>
        <In delay={0.06}>
          <ThreeJudgesDiagram />
        </In>
        <Level05 onHolesChanged={onHolesChanged} />
      </div>
    );
  }
  if (part === "c") {
    return (
      <div className="space-y-8">
        <In>
          <Step4MapBanner active="c" />
        </In>
        <In delay={0.06}>
          <ReliabilityDiagram />
        </In>
        <Level04 overview={overview} />
      </div>
    );
  }

  /* 4a: Big Visual 3-Judge Diagram + Deterministic Code Judge */
  return (
    <div className="space-y-8">
      <In>
        <Step4MapBanner active="a" />
      </In>
      <In delay={0.06}>
        <ThreeJudgesDiagram />
      </In>
      <Level02 onHolesChanged={onHolesChanged} />
    </div>
  );
}
