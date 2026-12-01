import { useState } from "react";
import { Loader2, Play, RotateCcw, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { ClimbChart } from "../components/ClimbChart";
import { GiftGrid } from "../components/GiftGrid";
import { Scoreboard } from "../components/Scoreboard";
import { In, StepHeader } from "../components/shared";
import { COLORS } from "./colors";

export function Overview({
  overview,
  holes,
  onHolesChanged,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [modeBusy, setModeBusy] = useState(false);

  const filledCount = holes.filter((h) => h.state === "filled").length;

  const runDayOne = async () => {
    setBusy(true);
    try {
      setRun(await api.runEval({ source: "variant", variant: "day_one", split: "basic2" }));
    } finally {
      setBusy(false);
    }
  };

  const resetAllToStarter = async () => {
    setModeBusy(true);
    try {
      const r = await api.resetHoles(holes.map((h) => h.name));
      onHolesChanged(r.holes);
    } finally {
      setModeBusy(false);
    }
  };

  const fillAllSolution = async () => {
    setModeBusy(true);
    try {
      const r = await api.fillHoles(holes.map((h) => h.name));
      onHolesChanged(r.holes);
    } finally {
      setModeBusy(false);
    }
  };

  return (
    <div className="space-y-9">
      <StepHeader
        kicker="Step 2 · What you build"
        color={COLORS.purple}
        title="Climb from 0 / 8 blind orders to 8 / 8 kept."
        blurb="First watch the Day-One agent fail live — then choose whether to start from the blank starter or demo mode."
      />

      {/* Live Day-One Demo Bar */}
      <In delay={0.1}>
        <div className="flex flex-col items-center justify-between gap-5 rounded-3xl border border-vibe-red/40 bg-vibe-red/5 p-6 shadow-xl md:flex-row">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-vibe-red/15 text-4xl">
              🍫
            </span>
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-red">
                Try It Right Now · 3 Seconds
              </p>
              <h2 className="font-display mt-1 text-2xl md:text-3xl">
                Watch Day One buy gifts for Hannah &amp; Mateo
              </h2>
              <p className="text-base text-fg-muted">
                No address book, no ingredient sheet — just blind bestseller search.
              </p>
            </div>
          </div>
          <button
            onClick={runDayOne}
            disabled={busy}
            className="inline-flex shrink-0 items-center gap-2.5 rounded-full bg-vibe-red px-7 py-3.5 text-base font-bold text-white shadow-lg transition-transform hover:scale-[1.03] disabled:opacity-60"
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : <Play size={20} fill="currentColor" />}
            {busy ? "Running Day One..." : "Run Day One Live"}
          </button>
        </div>
      </In>

      {run && (
        <div className="space-y-5">
          <Scoreboard run={run} />
          <GiftGrid cases={run.cases} />
        </div>
      )}

      {/* Measured Climb Preview */}
      {overview.phase2_climb && (
        <In delay={0.2}>
          <ClimbChart
            train={overview.phase2_climb.train8}
            holdout={overview.phase2_climb.holdout8}
            showHoldout
          />
        </In>
      )}

      {/* Clear Workshop Mode Switcher (fixes confusion about Edits 9/9!) */}
      <In delay={0.3}>
        <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-hairline bg-card/80 p-6 md:flex-row">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.28em] text-vibe-purple">
              Workshop Mode · {filledCount} of {holes.length} Edits Filled
            </p>
            <h3 className="font-display mt-1 text-2xl">
              {filledCount === 0
                ? "Hands-On Starter Mode (ready to code along!)"
                : filledCount === holes.length
                  ? "Solution Demo Mode (all 9 edits filled)"
                  : "In-Progress Workshop Mode"}
            </h3>
            <p className="text-base text-fg-muted">
              Switch anytime: carve all 9 edits to practice hands-on, or fill all 9 to demo immediately.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={resetAllToStarter}
              disabled={modeBusy || filledCount === 0}
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-overlay px-5 py-2.5 text-sm font-bold text-fg transition-colors hover:bg-card-hover disabled:opacity-45"
            >
              <RotateCcw size={16} /> Start Fresh (Carve All 9)
            </button>
            <button
              onClick={fillAllSolution}
              disabled={modeBusy || filledCount === holes.length}
              className="inline-flex items-center gap-2 rounded-full bg-vibe-purple px-5 py-2.5 text-sm font-bold text-white transition-transform hover:scale-[1.02] disabled:opacity-45"
            >
              <Sparkles size={16} /> Fill All 9 (Demo Mode)
            </button>
          </div>
        </div>
      </In>
    </div>
  );
}
