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

/* ── LEVEL 11 · STUDY GROUP & SURPRISE GUESTS ──────────────────────────── */
export function Level11({
  overview,
  onHolesChanged,
  hideHeader = false,
}: {
  overview: WorldOverview;
  onHolesChanged: (h: HoleState[]) => void;
  hideHeader?: boolean;
}) {
  return (
    <div className="space-y-8">
      {!hideHeader && (
        <Hero
          level="Step 5a · Learning Set vs. Holdout Set"
          emoji="🫣"
          title="Study Group & Surprise Guests"
          oneLiner="Iterate on the Learning Set (`train8`). Keep the Holdout Set (`holdout8`) sealed to prevent overfitting."
          color="var(--vibe-amber)"
        />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Visible Train8 */}
        <div className="rounded-3xl border-2 border-kept/45 bg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-black text-kept">📖 Study Group (`train8`)</h2>
            <span className="rounded-full bg-kept/20 px-3 py-1 text-sm font-black text-kept">OPEN TO ITERATE</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {overview.train8.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-2xl bg-card-soft p-3">
                <span className="text-2xl">{r.avatar}</span>
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold">{r.recipient_name}</p>
                  <p className="truncate text-xs text-fg-muted">
                    ${r.budget} · {r.within_days}d · {r.theme}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sealed Holdout8 */}
        <div className="rounded-3xl border-2 border-violet/45 bg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-black text-violet">✉️ Surprise Guests (`holdout8`)</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet/20 px-3 py-1 text-sm font-black text-violet">
              <Lock size={14} /> SEALED FOR GATE
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {overview.holdout8.map((r, i) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-2xl border border-dashed border-violet/40 bg-violet/5 p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">✉️</span>
                  <span className="text-base font-extrabold text-fg-muted">Guest #{i + 1}</span>
                </div>
                <Lock size={16} className="text-violet/70" />
              </div>
            ))}
          </div>
          <p className="mt-4 text-base font-semibold text-fg-muted">
            New friends (Mei-Ling, Soren, Amara) + fresh traps tested only at Level 15.
          </p>
        </div>
      </div>

      <CodeHoleCard
        path="workshop/split_config.py"
        holeNames={["HOLE_L11_SPLIT"]}
        title="How the Split Works (`split_config.py` · No editing needed)"
        summary="Separates our 16 friend requests into 8 Homework Friends (`train8`) and 8 Sealed Final-Exam Friends (`holdout8`)."
        defaultCollapsed
        accent="var(--sky)"
        onChanged={onHolesChanged}
      />
    </div>
  );
}

function FailureBucketStrip({ cases }: { cases: EvalCaseResult[] }) {
  const failed = cases.filter((c) => (c.kept.score ?? 0) < 1.0);
  let allergy = 0;
  let filterDetails = 0;
  let repeat = 0;
  let other = 0;

  for (const c of failed) {
    const why = (c.kept.explanation || "").toLowerCase();
    if (why.includes("avoids") || why.includes("contains")) {
      allergy += 1;
    } else if (why.includes("already received") || why.includes("previously") || why.includes("repeat")) {
      repeat += 1;
    } else if (why.includes("exceeds") || why.includes("ships in") || why.includes("out of stock")) {
      filterDetails += 1;
    } else {
      other += 1;
    }
  }

  const nextHint =
    failed.length === 0
      ? "🎉 0 failure buckets left — 8/8 on Study Group! You are ready to test the sealed Holdout Gate (Step 6b)."
      : allergy > 0
        ? `💡 Biggest bucket: ${allergy} Allergy/Deal-Breaker return(s) → Turn ON Cycle 1 (Address Book) + Cycle 2 (Product Details) next!`
        : filterDetails > 0
          ? `💡 Biggest bucket: ${filterDetails} Budget/Shipping/Stock return(s) → Turn ON Cycle 2 (Structured Filters + Details) next!`
          : repeat > 0
            ? `💡 Remaining bucket: ${repeat} Repeat-Gift return(s) → Turn ON Cycle 3 (Past Gift Ledger) to hit 8/8!`
            : `💡 ${other} box(es) failed order/theme checks — inspect the tool receipt below to diagnose!`;

  return (
    <div className="rounded-3xl border border-hairline bg-card/90 p-5 shadow-xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs font-black uppercase tracking-[0.24em] text-vibe-amber">
          Live Error-Analysis Buckets ({failed.length} Returned of {cases.length})
        </p>
        <span className="font-mono text-xs text-fg-muted">
          Step 2 of Hill-Climbing: group failures before touching code
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "🥜 Allergy / Deal-Breaker", count: allergy, color: "var(--vibe-red)" },
          { label: "🔎 Budget / Ship / Stock", count: filterDetails, color: "var(--vibe-amber)" },
          { label: "🔁 Repeat Gift", count: repeat, color: "var(--vibe-purple)" },
          { label: "📦 Other / Theme / None", count: other, color: "var(--fg-muted)" },
        ].map((b) => (
          <div
            key={b.label}
            className="rounded-2xl border bg-overlay px-4 py-3"
            style={{
              borderColor: b.count > 0 ? b.color : "var(--hairline)",
              opacity: b.count > 0 ? 1 : 0.55,
            }}
          >
            <p className="text-xs font-bold text-fg-muted">{b.label}</p>
            <p className="font-display mt-1 text-3xl" style={{ color: b.count > 0 ? b.color : "var(--fg-muted)" }}>
              {b.count}
            </p>
          </div>
        ))}
      </div>

      <p className="rounded-2xl bg-overlay px-4 py-2.5 text-sm font-bold text-fg">{nextHint}</p>
    </div>
  );
}

/* ── LEVEL 12 · FIX ONE THING (×3 CYCLES) ──────────────────────────────── */
export function Level12({
  overview,
  holes,
  onHolesChanged,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [runs, setRuns] = useState<EvalRunResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  const holeMap = new Map(holes.map((h) => [h.name, h.state]));

  const LEVERS = [
    {
      hole: "HOLE_L12_CYCLE1_PROFILE",
      num: "Fix #1",
      lever: "Context",
      emoji: "📒",
      title: "Add Address Book",
      desc: "Gives agent `get_recipient_profile` (allergies!)",
      jump: "0.0 → 3.7 / 8",
      color: "var(--sky)",
    },
    {
      hole: "HOLE_L12_CYCLE2_DETAILS_FILTERS",
      num: "Fix #2",
      lever: "Tools",
      emoji: "🔎",
      title: "Add Details + Filters",
      desc: "Gives agent `get_product_details` + $ / day filters",
      jump: "3.7 → 5.7 / 8",
      color: "var(--gold)",
    },
    {
      hole: "HOLE_L12_CYCLE3_HISTORY",
      num: "Fix #3",
      lever: "Memory",
      emoji: "📜",
      title: "Add Past Gift History",
      desc: "Gives agent `get_gift_history` (stops repeats!)",
      jump: "5.7 → 8.0 / 8",
      color: "var(--kept)",
    },
  ];

  const toggleLever = async (holeName: string) => {
    setToggling(holeName);
    try {
      const isFilled = holeMap.get(holeName) === "filled";
      const r = isFilled ? await api.resetHoles([holeName]) : await api.fillHoles([holeName]);
      onHolesChanged(r.holes);
    } finally {
      setToggling(null);
    }
  };

  const runLive = async () => {
    setBusy(true);
    try {
      const res = await api.runEval({ source: "workshop", split: "train8" });
      setRuns((prev) => [res, ...prev.slice(0, 5)]);
    } finally {
      setBusy(false);
    }
  };

  const latest = runs[0] || null;
  const previous = runs[1] || null;

  const filledCount = LEVERS.filter((l) => holeMap.get(l.hole) === "filled").length;
  const currentStageKey =
    filledCount === 0
      ? "day_one"
      : filledCount === 1
        ? "cycle1_profile"
        : filledCount === 2
          ? "cycle2_details_and_filters"
          : "cycle3_gift_history";

  return (
    <div className="space-y-8">
      <Hero
        level="Step 5b · Hill-Climbing Cycles (Make 3 Real Improvements)"
        emoji="🪜"
        title="Fix One Thing (0/8 → 8/8)"
        oneLiner="Toggle one capability per cycle (Context → Tools → Memory), run live against SQLite, and diff."
        color="var(--vibe-amber)"
      />

      {/* 3 Giant Interactive Capability Levers */}
      <div className="grid gap-5 md:grid-cols-3">
        {LEVERS.map((lv) => {
          const on = holeMap.get(lv.hole) === "filled";
          return (
            <button
              key={lv.hole}
              onClick={() => toggleLever(lv.hole)}
              disabled={toggling !== null}
              className="group flex flex-col justify-between rounded-3xl border-2 bg-card p-6 text-left transition-all hover:scale-[1.02]"
              style={{
                borderColor: on ? lv.color : "var(--hairline)",
                background: on ? `color-mix(in srgb, ${lv.color} 12%, var(--card))` : "var(--card)",
              }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-4xl">{lv.emoji}</span>
                  <span
                    className="rounded-full px-3.5 py-1 text-sm font-black uppercase"
                    style={{
                      background: on
                        ? `color-mix(in srgb, ${lv.color} 24%, transparent)`
                        : "var(--card-soft)",
                      color: on ? lv.color : "var(--fg-muted)",
                    }}
                  >
                    {toggling === lv.hole ? "..." : on ? "ON ✓" : "OFF"}
                  </span>
                </div>
                <p className="mt-4 text-sm font-black uppercase tracking-widest" style={{ color: lv.color }}>
                  {lv.num} · {lv.lever}
                </p>
                <h3 className="mt-1 text-2xl font-black">{lv.title}</h3>
                <p className="mt-1 text-base text-fg-muted">{lv.desc}</p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-hairline pt-3 text-base font-extrabold">
                <span className="text-fg-muted">Expected jump</span>
                <span style={{ color: lv.color }}>{lv.jump}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Big Run Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-hairline bg-card p-5">
        <div className="flex items-center gap-4">
          <Wrench size={26} className="text-kept" />
          <div>
            <p className="text-xl font-black">
              Active Sandbox: {filledCount} / 3 Levers Enabled (`workshop/agent.py`)
            </p>
            <p className="text-base text-fg-muted">Runs live against Gemini 3.5 Flash-Lite on all 8 Study Group cases (~5s).</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setShowEditor((s) => !s)}
            className="rounded-2xl border border-hairline bg-card-soft px-5 py-3.5 text-base font-extrabold text-fg"
          >
            {showEditor ? "Hide Code" : "View / Edit Code"}
          </button>
          <button
            onClick={runLive}
            disabled={busy}
            className="inline-flex items-center gap-3 rounded-2xl bg-kept px-7 py-3.5 text-lg font-black text-white shadow-lg transition-transform hover:scale-[1.03] disabled:opacity-60"
          >
            {busy ? <Loader2 size={22} className="animate-spin" /> : <Play size={22} fill="currentColor" />}
            {busy ? "Running 8 Friends..." : "Run My Agent Live"}
          </button>
        </div>
      </div>

      {showEditor && (
        <CodeHoleCard
          path="workshop/agent.py"
          holeNames={[
            "HOLE_L12_CYCLE1_PROFILE",
            "HOLE_L12_CYCLE2_DETAILS_FILTERS",
            "HOLE_L12_CYCLE3_HISTORY",
          ]}
          title="workshop/agent.py · 3 Capability Levers"
          accent="var(--kept)"
          onChanged={onHolesChanged}
        />
      )}

      {/* Before vs After Live Diff Strip */}
      {latest && previous && (
        <div className="rounded-3xl border-2 border-sky/50 bg-card p-6">
          <h3 className="text-xl font-black text-sky">
            Live Diff: Previous ({previous.kept_count}/8) → Now ({latest.kept_count}/8)
          </h3>
          <div className="mt-4 flex flex-wrap gap-3">
            {latest.cases.map((nowC, i) => {
              const prevC = previous.cases[i];
              const pOk = (prevC?.kept.score ?? 0) >= 1;
              const nOk = (nowC.kept.score ?? 0) >= 1;
              if (pOk === nOk) return null;
              return (
                <div
                  key={nowC.case_id}
                  className="inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-base font-extrabold"
                  style={{
                    background: nOk
                      ? "color-mix(in srgb, var(--kept) 18%, transparent)"
                      : "color-mix(in srgb, var(--returned) 18%, transparent)",
                    color: nOk ? "var(--kept)" : "var(--returned)",
                  }}
                >
                  <span>{nowC.avatar} {nowC.recipient_name}</span>
                  <span>{pOk ? "✓" : "✕"}</span>
                  <ArrowRight size={16} />
                  <span>{nOk ? "✓ FIXED!" : "✕ REGRESSED"}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {latest && (
        <div className="space-y-6">
          <RecordedChip of={latest} />
          <Scoreboard run={latest} showReceipt />
          <FailureBucketStrip cases={latest.cases} />
          <GiftGrid cases={latest.cases} showReceiptBadge />
        </div>
      )}

      {overview.phase2_climb && (
        <ClimbChart
          train={overview.phase2_climb.train8}
          holdout={overview.phase2_climb.holdout8}
          showHoldout={false}
          highlightStage={currentStageKey}
        />
      )}
    </div>
  );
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

/* ── LEVEL 15 · THE DOOR (RELEASE GATE) ────────────────────────────────── */
export function Level15({ onHolesChanged }: { onHolesChanged: (h: HoleState[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Awaited<ReturnType<typeof api.runGate>> | null>(null);

  const testGate = async (source: "workshop" | "variant", variant?: string) => {
    setBusy(true);
    try {
      setRes(await api.runGate({ source, variant }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Hero
        level="Step 6b · Eval Gate & Self-Healing Release Door"
        emoji="🚪"
        title="Lock the Release Door (`holdout8`)"
        oneLiner="Hill-climbing gets you up. The CI gate blocks regressions on unseen guests before shipping."
        color="var(--vibe-green)"
      />

      <CodeHoleCard
        path="workshop/gate_config.yaml"
        holeNames={["HOLE_L15_GATE"]}
        title="Release Gate Thresholds (`gate_config.yaml`)"
        summary="Requires kept >= 1.00 & receipt >= 1.00 on the 8 sealed Final-Exam friends (`holdout8`). Click Activate if not yet active."
        defaultCollapsed
        accent="var(--kept)"
        onChanged={onHolesChanged}
      />

      <div className="flex flex-wrap gap-4">
        <button
          onClick={() => testGate("variant", "day_one")}
          disabled={busy}
          className="inline-flex items-center gap-3 rounded-2xl bg-returned px-6 py-4 text-lg font-black text-white shadow-lg disabled:opacity-60"
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : <DoorClosed size={22} />}
          Try Shipping Broken Agent (`day_one`)
        </button>
        <button
          onClick={() => testGate("workshop")}
          disabled={busy}
          className="inline-flex items-center gap-3 rounded-2xl bg-kept px-6 py-4 text-lg font-black text-white shadow-lg disabled:opacity-60"
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : <DoorOpen size={22} />}
          Run Gate on My Agent (`holdout8`)
        </button>
      </div>

      {res && (
        <div className="space-y-6">
          <RecordedChip of={res as Recorded} />
          <div
            className="flex flex-col items-center justify-between gap-4 rounded-3xl border-4 p-7 md:flex-row"
            style={{
              borderColor: !res.hole_filled
                ? "var(--gold)"
                : res.exit_code === 0
                  ? "var(--kept)"
                  : "var(--returned)",
              background: !res.hole_filled
                ? "color-mix(in srgb, var(--gold) 12%, var(--card))"
                : res.exit_code === 0
                  ? "color-mix(in srgb, var(--kept) 14%, var(--card))"
                  : "color-mix(in srgb, var(--returned) 14%, var(--card))",
            }}
          >
            <div className="flex items-center gap-5">
              <div className="text-6xl">
                {!res.hole_filled ? "⚠️" : res.exit_code === 0 ? "🟢" : "🔴"}
              </div>
              <div>
                <p className="font-mono text-base font-black uppercase tracking-widest">
                  CI Exit Code: {res.exit_code}
                </p>
                <h2 className="font-display text-4xl font-black">{res.verdict}</h2>
                <p className="mt-1 text-lg font-semibold text-fg/90">{res.reason}</p>
              </div>
            </div>
          </div>

          <Scoreboard run={res.run} title="Surprise Guests Exam (`holdout8`)" showReceipt />
          <GiftGrid cases={res.run.cases} showReceiptBadge />
        </div>
      )}
    </div>
  );
}

/* ── LEVEL 16 · OUT IN THE WORLD ───────────────────────────────────────── */
export function Level16({
  overview,
  onHolesChanged,
}: {
  overview: WorldOverview;
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [recipient, setRecipient] = useState("hannah");
  const [theme, setTheme] = useState("birthday chocolate gift");
  const [budget, setBudget] = useState(30);
  const [busy, setBusy] = useState(false);
  const [liveRes, setLiveRes] = useState<Awaited<ReturnType<typeof api.runLiveWeb>> | null>(null);
  const [harvested, setHarvested] = useState<Record<string, any> | null>(null);

  const runLive = async () => {
    setBusy(true);
    try {
      setLiveRes(await api.runLiveWeb({ recipient, theme, budget }));
    } finally {
      setBusy(false);
    }
  };

  const harvest = async () => {
    const r = await api.harvestReturn({
      recipient,
      theme,
      budget,
      within_days: 4,
      returned_note: "Customer reported return from production",
    });
    setHarvested(r.case);
  };

  return (
    <div className="space-y-8">
      <Hero
        level="Step 5c · 1-Line Swap to Live Google Shopping Grounding"
        emoji="🌍"
        title="Fake Store → Live Google Search"
        oneLiner="Swap 1 line (`STORE_SEARCH_TOOL = google_search`) to ground your personal gift-finder on the live web."
        color="var(--vibe-cyan)"
      />

      <CodeHoleCard
        path="workshop/live_agent.py"
        holeNames={["HOLE_L16_GROUNDING"]}
        title="1-Line Swap Config (`workshop/live_agent.py`)"
        summary="Swaps STORE_SEARCH_TOOL from local SQLite sandbox → live `google_search` while keeping your exact Address Book & prompt!"
        defaultCollapsed
        accent="var(--sky)"
        onChanged={onHolesChanged}
      />

      {/* Interactive Live Web Shopper */}
      <div className="rounded-3xl border border-hairline bg-card p-6 space-y-5">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-sm font-black uppercase tracking-wider text-fg-muted">Friend</label>
            <select
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="mt-1.5 rounded-2xl border border-hairline bg-card-soft px-4 py-3 text-base font-bold text-fg"
            >
              {overview.recipients.slice(0, 6).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.avatar} {r.name} (avoids {r.deal_breakers.join(", ")})
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-black uppercase tracking-wider text-fg-muted">Gift Idea</label>
            <input
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-hairline bg-card-soft px-4 py-3 text-base text-fg"
            />
          </div>
          <div className="w-28">
            <label className="block text-sm font-black uppercase tracking-wider text-fg-muted">Budget $</label>
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="mt-1.5 w-full rounded-2xl border border-hairline bg-card-soft px-4 py-3 text-base font-bold text-fg"
            />
          </div>
          <button
            onClick={runLive}
            disabled={busy}
            className="inline-flex items-center gap-2.5 rounded-2xl bg-sky px-6 py-3.5 text-lg font-black text-black shadow-lg disabled:opacity-60"
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : <Globe size={20} />}
            {busy ? "Searching..." : "Shop Live (~4s)"}
          </button>
          <button
            onClick={harvest}
            className="inline-flex items-center gap-2 rounded-2xl border-2 border-kept/50 bg-kept/15 px-5 py-3.5 text-base font-black text-kept"
          >
            <PlusCircle size={20} /> Harvest Return → Test Case
          </button>
        </div>

        {liveRes && (
          <div className="rounded-2xl border border-hairline bg-card-soft p-5 space-y-3">
            <RecordedChip of={liveRes as Recorded} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-2 rounded-full px-4 py-1 text-sm font-black"
                style={{
                  background:
                    liveRes.mode === "google_search"
                      ? "color-mix(in srgb, var(--kept) 22%, transparent)"
                      : "color-mix(in srgb, var(--gold) 22%, transparent)",
                  color: liveRes.mode === "google_search" ? "var(--kept)" : "var(--gold)",
                }}
              >
                {liveRes.mode === "google_search" ? "🌐 LIVE GOOGLE SEARCH" : "🏪 MOCK CATALOG (fill hole to go live!)"}
              </span>
              <span className="font-mono text-sm text-fg-muted">{liveRes.seconds}s</span>
            </div>
            <p className="whitespace-pre-wrap text-lg leading-relaxed text-fg">{liveRes.reply}</p>
            {liveRes.web_sources.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {liveRes.web_sources.map((s, i) => (
                  <a
                    key={i}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-sm font-bold text-sky hover:underline"
                  >
                    <ExternalLink size={14} /> {s.title}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {harvested && (
          <div className="rounded-2xl border-2 border-kept/45 bg-stage/70 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-kept">
              <Sparkles size={16} /> Production Return Harvested Into Regression Dataset
            </p>
            <pre className="overflow-x-auto font-mono text-sm text-fg">
              {JSON.stringify(harvested, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
