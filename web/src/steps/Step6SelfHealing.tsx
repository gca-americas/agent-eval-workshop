import { useState } from "react";
import { In, StepHeader } from "../components/shared";
import type { HoleState, WorldOverview } from "../lib/types";
import { Level13, Level14, Level15 } from "../pages/Act45Levels";
import { COLORS, tint } from "./colors";

/**
 * Step 6 · Self-Improvement (Optional Autopilot) & Real Eval Gate:
 *   6a · Do I HAVE to use GEPA? (No! Optional prompt autopilot + Goodhart's Law trap)
 *   6b · Real End-to-End Eval Gate (runs your REAL agent + REAL holdout8 + REAL CI exit code!)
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
      <div className="space-y-8">
        {/* Explicitly answer: Is this REAL or just glued-together concepts? */}
        <In>
          <div className="mx-auto max-w-5xl rounded-3xl border-2 border-vibe-green/45 bg-vibe-green/6 p-5 shadow-xl">
            <p className="font-mono text-xs font-black uppercase tracking-[0.24em] text-vibe-green">
              ✅ 100% REAL End-to-End Verification (Not Mock Slides!)
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-4 text-sm font-bold">
              <div className="rounded-2xl bg-card p-3">
                <span className="text-vibe-blue">1 · Real Agent:</span> Your live ADK `workshop/agent.py`
              </div>
              <div className="rounded-2xl bg-card p-3">
                <span className="text-vibe-purple">2 · Real Exam:</span> 8 unseen friends (`holdout8`)
              </div>
              <div className="rounded-2xl bg-card p-3">
                <span className="text-vibe-green">3 · Real Metrics:</span> Python `kept` + `receipt`
              </div>
              <div className="rounded-2xl bg-card p-3">
                <span className="text-vibe-amber">4 · Real CI Door:</span> `exit 0` ships · `exit 1` blocks!
              </div>
            </div>
          </div>
        </In>

        <In delay={0.08}>
          <div className="mx-auto max-w-5xl rounded-3xl border border-vibe-cyan/35 bg-vibe-cyan/5 p-6 shadow-xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.28em] text-vibe-cyan">
              How This Gate Connects Into a Production Self-Healing Loop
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
                { x: 578, w: 152, title: "4 · Re-Gate", sub: "never regress!", c: COLORS.purple },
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
                every real shopper return becomes a permanent regression test in your next CI gate
              </text>
            </svg>
          </div>
        </In>

        <Level15 onHolesChanged={onHolesChanged} />
      </div>
    );
  }

  /* 6a: Self-Improvement via Optional GEPA + Goodhart Trap toggle */
  return (
    <div className="space-y-8">
      <StepHeader
        kicker="Step 6a · Optional Auto-Optimization & Goodhart’s Trap"
        color={COLORS.cyan}
        title="Can an eval loop improve the agent automatically?"
        blurb="Once your tools & honest judge exist, an auto-optimizer (like GEPA) can polish prompts — or break everything if your judge is flawed."
      />

      {/* Explicitly answer: Do I HAVE to use GEPA? */}
      <In delay={0.05}>
        <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-2">
          <div className="rounded-3xl border-2 border-vibe-amber/45 bg-vibe-amber/6 p-5 shadow-xl">
            <p className="font-mono text-xs font-black uppercase tracking-widest text-vibe-amber">
              ❓ Do I HAVE to use GEPA?
            </p>
            <h3 className="font-display mt-1 text-2xl">No! GEPA is 100% optional.</h3>
            <p className="mt-2 text-sm font-semibold text-fg-muted">
              Manual Hill-Climbing (Step 5) does 80% of real engineering work — no prompt optimizer can invent missing tools (like your Address Book or Gift History)!
            </p>
          </div>

          <div className="rounded-3xl border-2 border-vibe-cyan/45 bg-vibe-cyan/6 p-5 shadow-xl">
            <p className="font-mono text-xs font-black uppercase tracking-widest text-vibe-cyan">
              💡 When auto-optimizers help (GEPA / DSPy / LLM edits)
            </p>
            <h3 className="font-display mt-1 text-2xl">Prompt polish AFTER tools exist.</h3>
            <p className="mt-2 text-sm font-semibold text-fg-muted">
              Great for squeezing `7/8 → 8/8` on wording — <strong>ONLY</strong> when pointed at an honest metric. Point it at “5 stars” and watch what breaks below!
            </p>
          </div>
        </div>
      </In>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={() => setOptTab("honest")}
          className={`rounded-full border-2 px-6 py-3 text-base font-bold transition-all ${
            optTab === "honest"
              ? "border-vibe-green bg-vibe-green/15 text-vibe-green"
              : "border-hairline bg-card text-fg-muted"
          }`}
        >
          🤖 Honest Metric (`kept`: 7/8 → 8/8)
        </button>
        <button
          onClick={() => setOptTab("trap")}
          className={`rounded-full border-2 px-6 py-3 text-base font-bold transition-all ${
            optTab === "trap"
              ? "border-vibe-amber bg-vibe-amber/15 text-vibe-amber"
              : "border-hairline bg-card text-fg-muted"
          }`}
        >
          ⚠️ Bad Metric Trap (`stars`: 8/8 → 6/8!)
        </button>
      </div>

      {optTab === "honest" ? <Level13 overview={overview} /> : <Level14 overview={overview} />}
    </div>
  );
}
