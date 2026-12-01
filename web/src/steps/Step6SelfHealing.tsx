import { useState } from "react";
import { In, StepHeader } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level13, Level14, Level15 } from "../pages/Act45Levels";
import { COLORS, tint } from "./colors";

/**
 * Step 6 · Self-Improvement & Self-Healing (Closing the Loop):
 *   6a · Self-Improvement (GEPA Prompt Optimization) + Reward Hacking Warning
 *   6b · Eval Gate & Self-Healing Loop (Gate -> Monitor -> Harvest Returns -> Re-Eval)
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
  const [optTab, setOptTab] = useState<"honest" | "trap">("honest");

  if (part === "b") {
    return (
      <div className="space-y-9">
        <In>
          <div className="mx-auto max-w-5xl rounded-3xl border border-vibe-cyan/35 bg-vibe-cyan/5 p-6 shadow-xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.28em] text-vibe-cyan">
              The Self-Healing Production Loop
            </p>
            <svg viewBox="0 0 740 135" className="mt-3 h-auto w-full text-fg">
              <defs>
                <marker id="sh-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill={COLORS.cyan} />
                </marker>
              </defs>
              {[
                { x: 10, w: 155, title: "1 · Eval Gate", sub: "holdout8 = 8/8", c: COLORS.green },
                { x: 196, w: 155, title: "2 · Production", sub: "real shoppers", c: COLORS.blue },
                { x: 382, w: 165, title: "3 · Harvest Return", sub: "new JSON test case", c: COLORS.amber },
                { x: 578, w: 152, title: "4 · Self-Improve", sub: "fix + re-gate", c: COLORS.purple },
              ].map((b, i) => (
                <g key={b.title}>
                  <rect x={b.x} y={14} width={b.w} height={66} rx={14} fill={tint(b.c, 0.12)} stroke={b.c} strokeWidth="1.6" />
                  <text x={b.x + b.w / 2} y={40} fontSize="13.5" fontWeight="800" textAnchor="middle" fill={b.c}>{b.title}</text>
                  <text x={b.x + b.w / 2} y={62} fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill="currentColor">{b.sub}</text>
                  {i < 3 && (
                    <line x1={b.x + b.w + 2} y1={47} x2={b.x + b.w + 28} y2={47} stroke={COLORS.cyan} strokeWidth="1.8" markerEnd="url(#sh-arr)" />
                  )}
                </g>
              ))}
              <path d="M 654 82 C 654 120, 88 120, 88 83" fill="none" stroke={COLORS.cyan} strokeWidth="1.6" strokeDasharray="5 4" markerEnd="url(#sh-arr)" />
              <text x="370" y="128" fontSize="12" fontFamily="var(--font-mono)" textAnchor="middle" fill={COLORS.cyan}>
                every failure in production permanently hardens your next release gate
              </text>
            </svg>
          </div>
        </In>

        <Level15 onHolesChanged={onHolesChanged} />
      </div>
    );
  }

  /* 6a: Self-Improvement via GEPA + Goodhart Trap toggle */
  return (
    <div className="space-y-8">
      <StepHeader
        kicker="Step 6a · Self-Improvement (Automated Prompt Optimization)"
        color={COLORS.cyan}
        title="Let the eval loop improve the agent automatically."
        blurb="Once your judge is honest, GEPA (`adk optimize`) rewrites the prompt to climb automatically — but point it at a bad metric and it games the test!"
      />

      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={() => setOptTab("honest")}
          className={`rounded-full border-2 px-6 py-3 text-base font-bold transition-all ${
            optTab === "honest"
              ? "border-vibe-green bg-vibe-green/15 text-vibe-green"
              : "border-hairline bg-card text-fg-muted"
          }`}
        >
          🤖 Honest Self-Improvement (`kept`: 7/8 → 8/8)
        </button>
        <button
          onClick={() => setOptTab("trap")}
          className={`rounded-full border-2 px-6 py-3 text-base font-bold transition-all ${
            optTab === "trap"
              ? "border-vibe-amber bg-vibe-amber/15 text-vibe-amber"
              : "border-hairline bg-card text-fg-muted"
          }`}
        >
          ⚠️ Goodhart’s Trap (`stars`: 8/8 → 6/8!)
        </button>
      </div>

      {optTab === "honest" ? <Level13 overview={overview} /> : <Level14 overview={overview} />}
    </div>
  );
}
