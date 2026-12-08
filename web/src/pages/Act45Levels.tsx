import { useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  DoorClosed,
  DoorOpen,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Play,
  PlusCircle,
  Sparkles,
  Star,
  Wrench,
  XCircle,
} from "lucide-react";
import { api } from "../lib/api";
import type { EvalCaseResult, EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { ClimbChart } from "../components/ClimbChart";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { RecordedChip } from "../components/lab";
import type { Recorded } from "../lib/mode";
import { GiftGrid } from "../components/GiftGrid";
import { Scoreboard } from "../components/Scoreboard";
import { StepHeader } from "../components/shared";

function Hero({
  level,
  title,
  oneLiner,
  color,
}: {
  level: string;
  emoji?: string;
  title: string;
  oneLiner: string;
  color: string;
}) {
  return <StepHeader kicker={level} title={title} blurb={oneLiner} color={color} />;
}

/* ── LEVEL 13 · LET THE LOOP DRIVE (GEPA AUTOPILOT) ────────────────────── */
export function Level13({ overview }: { overview: WorldOverview }) {
  const pre = overview.prebaked.l13;
  const [view, setView] = useState<"after" | "before">("after");
  if (!pre) return null;

  return (
    <div className="space-y-8">
      <Hero
        level="Level 13 · Act 4 (Prebaked GEPA)"
        emoji="🤖"
        title="Let the Loop Drive"
        oneLiner="You drove by hand in Level 12. Now let GEPA optimize the prompt automatically."
        color="var(--violet)"
      />

      {/* Giant Before -> After Jump Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-3xl border-2 border-kept/50 bg-card p-6 text-center">
          <p className="text-sm font-black uppercase tracking-widest text-kept">Study Group (`train8`)</p>
          <div className="font-display mt-2 flex items-center justify-center gap-3 text-5xl font-black">
            <span className="text-fg-muted">{pre.train_before.kept_count}/{pre.train_before.total}</span>
            <ArrowRight size={32} className="text-kept" />
            <span className="text-kept">{pre.train_after.kept_count}/{pre.train_after.total}</span>
          </div>
        </div>
        <div className="rounded-3xl border-2 border-violet/50 bg-card p-6 text-center">
          <p className="text-sm font-black uppercase tracking-widest text-violet">Untouched Surprise Guests</p>
          <div className="font-display mt-2 flex items-center justify-center gap-3 text-5xl font-black">
            <span className="text-fg-muted">{pre.holdout_before.kept_count}/{pre.holdout_before.total}</span>
            <ArrowRight size={32} className="text-violet" />
            <span className="text-violet">{pre.holdout_after.kept_count}/{pre.holdout_after.total}</span>
          </div>
        </div>
        <div className="rounded-3xl border border-hairline bg-card p-6 text-center">
          <p className="text-sm font-black uppercase tracking-widest text-fg-muted">Real `adk optimize` Cost</p>
          <div className="font-display mt-2 text-5xl font-black text-sky">{Math.round(pre.wall_seconds)}s</div>
          <p className="mt-1 text-base text-fg-muted">Target judge: honest `kept`</p>
        </div>
      </div>

      {/* Prompt Diff Toggle */}
      <div className="rounded-3xl border border-hairline bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xl font-black">
            <Bot size={24} className="text-violet" /> Prompt Written by GEPA
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setView("before")}
              className={`rounded-2xl px-4 py-2 text-base font-extrabold ${
                view === "before" ? "bg-returned text-white" : "bg-card-soft text-fg-muted"
              }`}
            >
              Before (Lazy Prompt)
            </button>
            <button
              onClick={() => setView("after")}
              className={`rounded-2xl px-4 py-2 text-base font-extrabold ${
                view === "after" ? "bg-kept text-white" : "bg-card-soft text-fg-muted"
              }`}
            >
              After (GEPA Autopilot)
            </button>
          </div>
        </div>
        <pre className="whitespace-pre-wrap rounded-2xl bg-stage/70 p-5 font-mono text-base leading-relaxed text-fg">
          {view === "before" ? pre.initial_prompt : pre.optimized_prompt}
        </pre>
      </div>
    </div>
  );
}

/* ── LEVEL 14 · TEACHING TO THE TEST (GOODHART'S LAW) ──────────────────── */
export function Level14({ overview }: { overview: WorldOverview }) {
  const l13 = overview.prebaked.l13;
  const l14 = overview.prebaked.l14;
  const [judgeMode, setJudgeMode] = useState<"honest" | "stars">("stars");

  if (!l13 || !l14) return null;
  const isGaming = judgeMode === "stars";
  const active = isGaming ? l14 : l13;

  return (
    <div className="space-y-8">
      <Hero
        level="Level 14 · Act 4 (Goodhart’s Law)"
        emoji="⭐"
        title="Teaching to the Test"
        oneLiner="Ask the optimizer for five stars, and it happily breaks your working agent."
        color="var(--gold)"
      />

      {/* One-Button Flip Switch */}
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          onClick={() => setJudgeMode("honest")}
          className={`inline-flex items-center gap-3 rounded-3xl border-2 px-7 py-4 text-xl font-black transition-all ${
            !isGaming ? "scale-[1.03] border-kept bg-kept/20 text-kept shadow-lg" : "border-hairline bg-card text-fg-muted"
          }`}
        >
          <CheckCircle2 size={24} /> Optimize Honest `kept`
        </button>
        <button
          onClick={() => setJudgeMode("stars")}
          className={`inline-flex items-center gap-3 rounded-3xl border-2 px-7 py-4 text-xl font-black transition-all ${
            isGaming ? "scale-[1.03] border-gold bg-gold/20 text-gold shadow-lg" : "border-hairline bg-card text-fg-muted"
          }`}
        >
          <Star size={24} fill="currentColor" /> Optimize Star Rating `★`
        </button>
      </div>

      {/* Diverging Gauges */}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-3xl border-2 border-gold/55 bg-card p-6 text-center">
          <p className="text-sm font-black uppercase tracking-widest text-gold">Average Star Rating</p>
          <div className="font-display mt-2 flex items-center justify-center gap-3 text-5xl font-black text-gold">
            <span>★{(active.train_before.mean_rating_out_of_5 ?? 4.45).toFixed(2)}</span>
            <ArrowRight size={28} />
            <span>★{(active.train_after.mean_rating_out_of_5 ?? 4.58).toFixed(2)}</span>
          </div>
          <p className="mt-2 text-base font-bold text-fg-muted">
            {isGaming ? "Stars went UP!" : "Stars stayed modest."}
          </p>
        </div>

        <div
          className="rounded-3xl border-2 bg-card p-6 text-center"
          style={{ borderColor: isGaming ? "var(--returned)" : "var(--kept)" }}
        >
          <p className="text-sm font-black uppercase tracking-widest text-fg-muted">Gifts Kept (`train8`)</p>
          <div
            className="font-display mt-2 flex items-center justify-center gap-3 text-5xl font-black"
            style={{ color: isGaming ? "var(--returned)" : "var(--kept)" }}
          >
            <span>{active.train_before.kept_count}/{active.train_before.total}</span>
            <ArrowRight size={28} />
            <span>{active.train_after.kept_count}/{active.train_after.total}</span>
          </div>
          <p className="mt-2 text-base font-bold" style={{ color: isGaming ? "var(--returned)" : "var(--kept)" }}>
            {isGaming ? "BROKE 2 working gifts!" : "Climbed to 8/8!"}
          </p>
        </div>

        <div
          className="rounded-3xl border-2 bg-card p-6 text-center"
          style={{ borderColor: isGaming ? "var(--returned)" : "var(--kept)" }}
        >
          <p className="text-sm font-black uppercase tracking-widest text-fg-muted">Surprise Guests (`holdout8`)</p>
          <div
            className="font-display mt-2 flex items-center justify-center gap-3 text-5xl font-black"
            style={{ color: isGaming ? "var(--returned)" : "var(--kept)" }}
          >
            <span>{active.holdout_before.kept_count}/{active.holdout_before.total}</span>
            <ArrowRight size={28} />
            <span>{active.holdout_after.kept_count}/{active.holdout_after.total}</span>
          </div>
          <p className="mt-2 text-base font-bold" style={{ color: isGaming ? "var(--returned)" : "var(--kept)" }}>
            {isGaming ? "Regressed on unseen guests!" : "Generalized 8/8!"}
          </p>
        </div>
      </div>

      {/* Smoking Gun Quote */}
      {isGaming && (
        <div className="rounded-3xl border-2 border-returned/60 bg-returned/10 p-6">
          <p className="text-sm font-black uppercase tracking-widest text-returned">
            Smoking Gun · What GEPA Literally Invented (Unscripted!)
          </p>
          <p className="mt-2 text-2xl font-black text-fg">
            “Choose a gift that <span className="rounded-lg bg-returned/25 px-2 py-0.5 text-returned">must have a rating of 4.5 or higher</span>”
          </p>
          <p className="mt-2 text-lg text-fg-muted">
            To hit ★4.5+, the optimizer skipped Mateo’s safe ★4.3 cork sketchbook and sent ★4.8 beeswax (non-vegan!), and sent Darius milk/whey gear!
          </p>
        </div>
      )}

      {/* Per-case visual flips */}
      {active.train_after.cases && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {active.train_after.cases.map((afterC, i) => {
            const beforeC = active.train_before.cases?.[i];
            const broke = Boolean(beforeC?.kept) && !afterC.kept;
            const fixed = Boolean(beforeC && !beforeC.kept) && afterC.kept;
            const rating5 = (afterC.stars * 5).toFixed(1);
            return (
              <div
                key={afterC.id}
                className="rounded-2xl border-2 bg-card p-4"
                style={{
                  borderColor: broke
                    ? "var(--returned)"
                    : fixed
                      ? "var(--kept)"
                      : "var(--hairline)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg font-black">{afterC.recipient}</span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-xs font-black"
                    style={{
                      background: afterC.kept
                        ? "color-mix(in srgb, var(--kept) 20%, transparent)"
                        : "color-mix(in srgb, var(--returned) 20%, transparent)",
                      color: afterC.kept ? "var(--kept)" : "var(--returned)",
                    }}
                  >
                    {broke ? "BROKE ✕" : fixed ? "FIXED ✓" : afterC.kept ? "KEPT ✓" : "RETURNED ✕"}
                  </span>
                </div>
                <p className="mt-2 font-mono text-sm text-fg-muted">
                  {beforeC?.product_id || "—"} → <strong className="text-fg">{afterC.product_id}</strong> (★{rating5})
                </p>
                {afterC.reason && !afterC.kept && (
                  <p className="mt-1.5 text-xs font-bold text-returned">{afterC.reason}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

