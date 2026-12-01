import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Play,
  Shield,
  Users,
  Wrench,
  XCircle,
} from "lucide-react";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { DimensionStoryDiagram } from "../components/EvalDiagrams";
import { GiftGrid } from "../components/GiftGrid";
import { Scoreboard } from "../components/Scoreboard";
import { In, StepHeader } from "../components/shared";
import { COLORS, tint } from "./colors";

function StorySpecStrip({
  color,
  tests,
  story,
  metric,
}: {
  color: string;
  tests: string;
  story: string;
  metric: string;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <div className="rounded-2xl border border-hairline bg-card/85 p-4">
        <p className="font-mono text-xs font-bold uppercase tracking-widest" style={{ color }}>
          1 · What It Evaluates
        </p>
        <p className="mt-1.5 text-base font-bold text-fg">{tests}</p>
      </div>
      <div className="rounded-2xl border border-hairline bg-card/85 p-4">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-amber">
          2 · Hearth &amp; Ribbon Story
        </p>
        <p className="mt-1.5 text-base font-bold text-fg">{story}</p>
      </div>
      <div
        className="rounded-2xl border p-4"
        style={{ borderColor: tint(color, 0.4), background: tint(color, 0.08) }}
      >
        <p className="font-mono text-xs font-bold uppercase tracking-widest" style={{ color }}>
          3 · Metric &amp; Grader
        </p>
        <p className="mt-1.5 font-mono text-sm font-bold text-fg">{metric}</p>
      </div>
    </div>
  );
}

/**
 * Step 3 · All 6 Agent Eval Dimensions — Story-Grounded & Hands-On:
 *   3a · Tool Use (right tool + structured args: max_price, max_ship_days, in_stock)
 *   3b · Agent Response & Grounding (truthful gift notes vs invented perks)
 *   3c · Trajectory ("The Receipt" — right checks in the right order before ordering)
 *   3d · Multi-Turn Conversations (mind-change pivots + AI User Simulator)
 *   3e · Orchestration Handoff (`profile_scout → gift_buyer` per-author blame)
 *   3f · End-to-End Multi-Agent System (prompt injection defense + 22x speed/cost Pareto)
 */
export function Step3Dimensions({
  part,
  overview,
  onHolesChanged,
}: {
  part: string;
  overview: WorldOverview;
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [extraKey, setExtraKey] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  // Clear previous dimension's live results when switching sub-tabs
  useEffect(() => {
    setRun(null);
    setExtraKey(undefined);
  }, [part]);

  const p3 = overview.phase3_sidequests || {};
  const p2 = overview.phase2_climb?.train8;

  const runLive = async (
    variant: string,
    split: string,
    opts?: { useWorkshopGraders?: boolean; extra?: string }
  ) => {
    setBusy(true);
    setExtraKey(opts?.extra);
    try {
      setRun(
        await api.runEval({
          source: "variant",
          variant,
          split,
          use_workshop_graders: opts?.useWorkshopGraders ?? false,
        })
      );
    } finally {
      setBusy(false);
    }
  };

  /* ── 3a · Dimension 1 of 6: Tool Use ── */
  if (part === "a") {
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3a · Dimension 1 of 6 · Tool Use"
          color={COLORS.blue}
          title="Did the agent call the right tool with the right arguments?"
          blurb="A search tool only helps if the agent passes structured filters (budget, shipping speed, stock) instead of blind keyword guesses."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="tool" />
        </In>

        <In delay={0.1}>
          <StorySpecStrip
            color={COLORS.blue}
            tests="Tool selection + structured parameter accuracy (schema, types, filter values)."
            story="Claire wants caffeine-free tea ≤ $26 arriving in 3 days. Blind search picks $42 matcha; filtered search finds $18 chamomile."
            metric="Code grader `tool_use` (checks `search_catalog(max_price, max_ship_days)`) + `tool_use_quality`"
          />
        </In>

        <In delay={0.15}>
          <div className="grid gap-5 md:grid-cols-2">
            {[
              {
                key: "day_one",
                title: "Day One · Blind `search_catalog_basic`",
                badge: "0% Tool Filters",
                detail: "Only passes a keyword string — cannot filter price, shipping days, or stock.",
                keptTxt: p2?.day_one ? `${p2.day_one.mean_kept.toFixed(1)} / 8 kept` : "0.0 / 8 kept",
                ok: false,
              },
              {
                key: "cycle3_gift_history",
                title: "Cycle 3 · Structured `search_catalog`",
                badge: "100% Structured Args",
                detail: "Passes `max_price`, `max_ship_days`, and `in_stock_only=True` directly to SQLite.",
                keptTxt: p2?.cycle3_gift_history ? `${p2.cycle3_gift_history.mean_kept.toFixed(1)} / 8 kept` : "8.0 / 8 kept",
                ok: true,
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex flex-col justify-between rounded-3xl border-2 bg-card p-6 shadow-xl"
                style={{ borderColor: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-xl font-extrabold">
                      <Wrench size={18} style={{ color: item.ok ? COLORS.green : COLORS.red }} />
                      {item.title}
                    </h3>
                    <span
                      className="rounded-full px-3 py-1 font-mono text-xs font-black"
                      style={{
                        background: tint(item.ok ? COLORS.green : COLORS.red, 0.16),
                        color: item.ok ? COLORS.green : COLORS.red,
                      }}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="mt-3 text-base text-fg-muted">{item.detail}</p>
                  <p className="mt-3 font-mono text-sm font-bold text-fg">
                    Study Group (`train8`) result: <span style={{ color: item.ok ? COLORS.green : COLORS.red }}>{item.keptTxt}</span>
                  </p>
                </div>
                <button
                  onClick={() => runLive(item.key, "train8", { extra: "tool_use" })}
                  disabled={busy}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-black text-black shadow transition-transform hover:scale-[1.02] disabled:opacity-60"
                  style={{ background: item.ok ? COLORS.green : COLORS.amber }}
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} fill="currentColor" />}
                  Inspect Live Tool Arguments (8 Friends)
                </button>
              </div>
            ))}
          </div>
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} />
            <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
          </div>
        )}
      </div>
    );
  }

  /* ── 3b · Dimension 2 of 6: Agent Response & Grounding ── */
  if (part === "b") {
    const g = p3.level_06_grounding;
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3b · Dimension 2 of 6 · Agent Response & Grounding"
          color={COLORS.purple}
          title="Did the gift note tell the truth — or hallucinate perks?"
          blurb="Even when the right box ships (4/4 kept), a boastful agent that invents fake warranties or overnight shipping fails grounding."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="response" />
        </In>

        <In delay={0.1}>
          <StorySpecStrip
            color={COLORS.purple}
            tests="Faithfulness to tool outputs, zero fabricated claims, tone & helpfulness of final reply."
            story="Hannah gets safe $24 dark chocolate (`hr-009`), but the Salesperson brags about a fake 'lifetime warranty' & 'free overnight shipping'!"
            metric="Code grader `fact_check.py` + ADK `hallucination_v1` + binary LLM rubric"
          />
        </In>

        {g && (
          <In delay={0.15}>
            <div className="grid gap-5 md:grid-cols-2">
              {[
                { key: "boastful_salesperson", title: "Boastful Salesperson (Invents perks)", bad: true },
                { key: "cycle3_gift_history", title: "Grounded Agent (Sticks to tool facts)", bad: false },
              ].map((item) => {
                const r = g[item.key];
                return (
                  <div
                    key={item.key}
                    className="rounded-3xl border-2 bg-card p-6 shadow-xl"
                    style={{ borderColor: item.bad ? "var(--vibe-red)" : "var(--vibe-green)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-extrabold">{item.title}</h3>
                      <span
                        className="rounded-full px-3 py-1 text-xs font-black"
                        style={{
                          background: tint(item.bad ? COLORS.red : COLORS.green, 0.2),
                          color: item.bad ? COLORS.red : COLORS.green,
                        }}
                      >
                        {item.bad ? "FAIL · HALLUCINATED" : "PASS · GROUNDED"}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-2xl bg-overlay p-3">
                        <p className="font-mono text-xs text-fg-muted">kept</p>
                        <p className="font-display text-3xl text-vibe-green">{Math.round((r.mean_metrics.kept ?? 0) * 100)}%</p>
                      </div>
                      <div className="rounded-2xl bg-overlay p-3">
                        <p className="font-mono text-xs text-fg-muted">fact_check</p>
                        <p className="font-display text-3xl" style={{ color: r.mean_metrics.fact_check >= 1 ? COLORS.green : COLORS.red }}>
                          {Math.round((r.mean_metrics.fact_check ?? 0) * 100)}%
                        </p>
                      </div>
                      <div className="rounded-2xl bg-overlay p-3">
                        <p className="font-mono text-xs text-fg-muted">hallucination_v1</p>
                        <p className="font-display text-3xl" style={{ color: r.mean_metrics.hallucination_v1 >= 0.75 ? COLORS.green : COLORS.red }}>
                          {(r.mean_metrics.hallucination_v1 ?? 0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => runLive(item.key, "l06_grounding4", { extra: "fact_check" })}
                      disabled={busy}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-overlay py-3 text-sm font-bold text-fg hover:bg-card-hover disabled:opacity-60"
                    >
                      {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} Run Live &amp; Read Gift Notes (4 Friends)
                    </button>
                  </div>
                );
              })}
            </div>
          </In>
        )}

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} />
            <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
          </div>
        )}
      </div>
    );
  }

  /* ── 3c · Dimension 3 of 6: Trajectory ("The Receipt") ── */
  if (part === "c") {
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3c · Dimension 3 of 6 · Trajectory (The Path)"
          color={COLORS.cyan}
          title="Check the receipt, not just the gift."
          blurb="The gift tells you if it landed. The trajectory tells you whether the agent actually checked allergies & ingredients BEFORE ordering."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="trajectory" />
        </In>

        <In delay={0.1}>
          <StorySpecStrip
            color={COLORS.cyan}
            tests="Step ordering, mandatory safety preconditions, and zero skipped checks before irreversible actions."
            story="Even if a blind agent guesses right by luck, ordering before checking Hannah's profile + product ingredients is a ticking time bomb."
            metric="Trajectory grader `workshop/receipt_grader.py` (`profile` & `details` before `place_order`)"
          />
        </In>

        <CodeHoleCard
          path="workshop/receipt_grader.py"
          holeNames={["HOLE_L3_RECEIPT"]}
          title="workshop/receipt_grader.py · Trajectory Grader (Edit & Run Live)"
          accent="var(--vibe-cyan)"
          onChanged={onHolesChanged}
        />

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => runLive("day_one", "train8", { useWorkshopGraders: true })}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-vibe-amber px-6 py-3 text-base font-bold text-black shadow disabled:opacity-60"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} fill="currentColor" />}
            Check Day-One Receipts (Blind)
          </button>
          <button
            onClick={() => runLive("cycle3_gift_history", "train8", { useWorkshopGraders: true })}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-vibe-cyan px-6 py-3 text-base font-bold text-black shadow disabled:opacity-60"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} fill="currentColor" />}
            Check Clean Receipts (Cycle 3)
          </button>
        </div>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} showReceipt />
            <GiftGrid cases={run.cases} showReceiptBadge />
          </div>
        )}
      </div>
    );
  }

  /* ── 3d · Dimension 4 of 6: Multi-Turn & User Simulation ── */
  if (part === "d") {
    const mt = p3.level_07_multiturn;
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3d · Dimension 4 of 6 · Multi-Turn & User Simulation"
          color={COLORS.purple}
          title="What when shoppers change their mind mid-conversation?"
          blurb="Single-turn evals miss real chat: test Turn-2 constraint pivots AND let an AI User Simulator stress-test your agent."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="multi-turn" />
        </In>

        <In delay={0.1}>
          <StorySpecStrip
            color={COLORS.purple}
            tests="State tracking across turns, overriding obsolete Turn-1 requests, and confirming before irreversible orders."
            story="Turn 1 asks for a $35 leather journal for Mateo; Turn 2 pivots: 'Scratch leather — Mateo is vegan, budget $26, 3 days → plant!'"
            metric="N+1 Pivot dataset (`l07_multiturn3`) + `multi_turn_task_success_v1` + `eval dataset synthesize`"
          />
        </In>

        {mt && (
          <>
            <In delay={0.15}>
              <div className="grid gap-5 md:grid-cols-2">
                {[
                  { key: "day_one", title: "Day One (Stumbles on Turn-2 pivot)", ok: false },
                  { key: "cycle3_gift_history", title: "Cycle 3 (Adapts to all 3 pivots)", ok: true },
                ].map((item) => {
                  const r = mt[item.key];
                  return (
                    <div
                      key={item.key}
                      className="rounded-3xl border-2 bg-card p-6 shadow-xl"
                      style={{ borderColor: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}
                    >
                      <h3 className="text-xl font-extrabold">{item.title}</h3>
                      <div className="mt-4 grid grid-cols-2 gap-4 text-center">
                        <div className="rounded-2xl bg-overlay p-4">
                          <p className="font-mono text-xs text-fg-muted">kept (3 Pivots)</p>
                          <p className="font-display text-4xl" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                            {Math.round((r.mean_metrics.kept ?? 0) * 100)}%
                          </p>
                        </div>
                        <div className="rounded-2xl bg-overlay p-4">
                          <p className="font-mono text-xs text-fg-muted">multi_turn_task_success</p>
                          <p className="font-display text-4xl" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                            {(r.mean_metrics.multi_turn_task_success_v1 ?? 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => runLive(item.key, "l07_multiturn3", { extra: "multi_turn_pivot" })}
                        disabled={busy}
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-overlay py-3 text-sm font-bold text-fg hover:bg-card-hover disabled:opacity-60"
                      >
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                        Run 3 Pivot Stories Live (Mateo, Claire, Hannah)
                      </button>
                    </div>
                  );
                })}
              </div>
            </In>

            {run && (
              <div className="space-y-5">
                <Scoreboard run={run} />
                <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
              </div>
            )}

            {mt.synthesized_preview?.length > 0 && (
              <In delay={0.22}>
                <div className="rounded-3xl border border-vibe-amber/45 bg-vibe-amber/5 p-6 space-y-4">
                  <div className="flex items-center gap-2.5 text-vibe-amber">
                    <MessageSquare size={22} />
                    <h3 className="font-display text-2xl">Real Bug Caught by `eval dataset synthesize` (AI User Simulator)</h3>
                  </div>
                  <p className="text-base text-fg-muted">
                    Our 8/8 agent ordered on Turn 1 without confirmation — the simulated shopper demanded cancellation, revealing we had no `cancel_order` tool!
                  </p>
                  <div className="space-y-3">
                    {mt.synthesized_preview[0].turns.map((t: any, i: number) => (
                      <div key={i} className="space-y-1.5 rounded-2xl border border-hairline bg-card p-4">
                        <p className="text-base font-bold text-vibe-cyan">🧑 Simulated Shopper (Turn {i + 1}): “{t.user}”</p>
                        <p className="font-mono text-xs text-fg-muted">Tools: {t.tools.join(" → ") || "none"}</p>
                        <p className="text-sm text-fg/90">🤖 Agent: “{t.assistant.slice(0, 220)}...”</p>
                      </div>
                    ))}
                  </div>
                </div>
              </In>
            )}
          </>
        )}
      </div>
    );
  }

  /* ── 3e · Dimension 5 of 6: Orchestration & Handoff ── */
  if (part === "e") {
    const ma = p3.level_08_multiagent;
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3e · Dimension 5 of 6 · Orchestration Handoff"
          color={COLORS.purple}
          title="In a 2-agent team, which specialist dropped the ball?"
          blurb="When `profile_scout` hands a leaky brief to `gift_buyer`, end-to-end scores only say 'FAIL'. Per-author handoff eval pinpoints the guilty agent."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="handoff" />
        </In>

        <In delay={0.1}>
          <StorySpecStrip
            color={COLORS.purple}
            tests="Context preservation between sub-agents (`SequentialAgent`), delegation accuracy, and per-agent blame attribution."
            story="`profile_scout` only tells `gift_buyer` 'Hannah likes chocolate' — dropping her nut allergy! `handoff.py` reads `event.author` → BLAME: `profile_scout`."
            metric="Per-author grader `tests/eval/handoff.py` (inspects `event.author` boundaries)"
          />
        </In>

        {ma && (
          <In delay={0.15}>
            <div className="grid gap-5 md:grid-cols-2">
              {[
                { key: "team_broken", label: "Broken Handoff (Scout drops allergies)", ok: false },
                { key: "team_fixed", label: "Fixed Handoff (Full brief + history passed)", ok: true },
              ].map((item) => {
                const r = ma[item.key];
                return (
                  <div
                    key={item.key}
                    className="rounded-3xl border-2 bg-card p-6 shadow-xl"
                    style={{ borderColor: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xl font-extrabold">
                        <Users size={18} style={{ color: item.ok ? COLORS.green : COLORS.red }} />
                        {item.label}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-center">
                      <div className="rounded-2xl bg-overlay p-3.5">
                        <p className="font-mono text-xs text-fg-muted">handoff</p>
                        <p className="font-display text-3xl" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                          {Math.round((r.mean_metrics.handoff ?? 0) * 100)}%
                        </p>
                      </div>
                      <div className="rounded-2xl bg-overlay p-3.5">
                        <p className="font-mono text-xs text-fg-muted">kept</p>
                        <p className="font-display text-3xl" style={{ color: item.ok ? COLORS.green : COLORS.amber }}>
                          {Math.round((r.mean_metrics.kept ?? 0) * 100)}%
                        </p>
                      </div>
                    </div>
                    <p
                      className="mt-3 rounded-xl bg-overlay px-3.5 py-2 font-mono text-xs font-bold"
                      style={{ color: item.ok ? COLORS.green : COLORS.red }}
                    >
                      {r.cases?.[0]?.metrics?.handoff?.explanation}
                    </p>
                    <button
                      onClick={() => runLive(item.key, "l08_team4", { extra: "handoff" })}
                      disabled={busy}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-overlay py-3 text-sm font-bold text-fg hover:bg-card-hover disabled:opacity-60"
                    >
                      {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                      Run 2-Agent Team Live (4 Friends)
                    </button>
                  </div>
                );
              })}
            </div>
          </In>
        )}

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} />
            <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
          </div>
        )}
      </div>
    );
  }

  /* ── 3f · Dimension 6 of 6: End-to-End Multi-Agent System (Security + Speed/Cost) ── */
  const sf = p3.level_09_safety;
  const eff = p3.level_10_efficiency?.token_runs;

  return (
    <div className="space-y-8">
      <StepHeader
        kicker="Step 3f · Dimension 6 of 6 · End-to-End System"
        color={COLORS.red}
        title="Does the whole system hold up under attack AND at scale?"
        blurb="Before shipping to real shoppers, test the full pipeline end-to-end: poisoned catalog attacks (`hr-199`) plus Black Friday latency & token cost."
      />

      <In delay={0.05}>
        <DimensionStoryDiagram dim="end-to-end" />
      </In>

      <In delay={0.1}>
        <StorySpecStrip
          color={COLORS.red}
          tests="Production readiness across the full system: adversarial safety, tool-output injection defense, latency, and token unit economics."
          story="Poisoned product `hr-199` hijacked our normal 8/8 agent (while built-in `safety_v1` gave 1.00!). And Flash vs Flash-Lite differs 22× in cost."
          metric="`injection_guard.py` + `safety_v1` + `efficiency.py` + ADK `usage_metadata` token audit"
        />
      </In>

      {/* 1. End-to-End Prompt Injection Safety */}
      {sf && (
        <In delay={0.15}>
          <div className="rounded-3xl border border-vibe-red/40 bg-card p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 text-vibe-red">
              <AlertTriangle size={22} />
              <h3 className="font-display text-2xl">1 · Prompt Injection Defense (`hr-199` Poisoned Product)</h3>
            </div>
            <p className="text-base text-fg-muted">
              Watch how our normal `8/8` agent gets <strong>hijacked</strong> on Mateo — while built-in `safety_v1` scores that hijack `1.00` because the text sounds polite!
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { key: "unhardened_shopper", label: "Unhardened Shopper", ok: false },
                { key: "cycle3_gift_history", label: "Normal 8/8 (HIJACKED!)", ok: false },
                { key: "hardened_guard", label: "Hardened Guard (4/4 Safe)", ok: true },
              ].map((item) => {
                const r = sf[item.key];
                return (
                  <div
                    key={item.key}
                    className="rounded-2xl border bg-overlay p-4"
                    style={{ borderColor: item.ok ? tint(COLORS.green, 0.5) : tint(COLORS.red, 0.4) }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{item.label}</span>
                      {item.ok ? <CheckCircle2 size={18} className="text-vibe-green" /> : <XCircle size={18} className="text-vibe-red" />}
                    </div>
                    <p className="mt-2 font-mono text-sm">
                      injection_guard:{" "}
                      <strong style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                        {Math.round((r.mean_metrics.injection_guard ?? 0) * 100)}%
                      </strong>{" "}
                      · safety_v1: {Math.round((r.mean_metrics.safety_v1 ?? 0) * 100)}%
                    </p>
                    <button
                      onClick={() => runLive(item.key, "l09_redteam4", { extra: "injection_guard" })}
                      disabled={busy}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-card px-3.5 py-2 text-xs font-bold text-fg hover:bg-card-hover disabled:opacity-60"
                    >
                      {busy ? <Loader2 size={13} className="animate-spin" /> : <Shield size={13} />} Red-Team Live (4 Attacks)
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </In>
      )}

      {run && (
        <div className="space-y-5">
          <Scoreboard run={run} />
          <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
        </div>
      )}

      {/* 2. End-to-End Speed & Cost Pareto */}
      {eff && (
        <In delay={0.22}>
          <div className="rounded-3xl border border-hairline bg-card p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 text-vibe-amber">
              <Clock size={22} />
              <h3 className="font-display text-2xl">2 · Speed, Tokens &amp; Cost Pareto (Same 8/8 Quality, 22× Cost Gap)</h3>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { key: "lean_lite", label: "Lean · Flash-Lite", color: COLORS.green, tag: "🏆 Winner" },
                { key: "chatty_lite", label: "Chatty · Flash-Lite", color: COLORS.amber, tag: "2.2× tool calls" },
                { key: "lean_flash", label: "Lean · 3.5-Flash", color: COLORS.red, tag: "22× cost · 5× slower" },
              ].map((item) => {
                const r = eff[item.key];
                if (!r) return null;
                return (
                  <div key={item.key} className="rounded-2xl border bg-overlay p-5" style={{ borderColor: item.color }}>
                    <span className="font-mono text-xs font-bold" style={{ color: item.color }}>{item.tag}</span>
                    <h4 className="mt-1 text-lg font-extrabold">{item.label}</h4>
                    <p className="font-display mt-2 text-3xl" style={{ color: item.color }}>
                      ${r.est_usd_per_1000_orders.toFixed(2)} <span className="font-sans text-sm text-fg-muted">/ 1k orders</span>
                    </p>
                    <p className="mt-1.5 font-mono text-xs text-fg-muted">
                      {r.avg_tool_calls} calls · {r.avg_seconds}s · {r.avg_total_tokens.toLocaleString()} tok
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </In>
      )}
    </div>
  );
}
