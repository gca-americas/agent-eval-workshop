import { useEffect, useState } from "react";
import { Loader2, MessageSquare, Play, Shield } from "lucide-react";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { DimensionStoryDiagram } from "../components/EvalDiagrams";
import { GiftGrid } from "../components/GiftGrid";
import { Scoreboard } from "../components/Scoreboard";
import { In, StepHeader } from "../components/shared";
import { COLORS, tint } from "./colors";

/**
 * Compact 1-bar banner so learners NEVER feel lost:
 * tells them (1) WHICH agent we're testing and (2) WHAT to look for when clicking Run!
 */
function TestTargetRibbon({
  agentLabel,
  lookFor,
  color,
}: {
  agentLabel: string;
  lookFor: string;
  color: string;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-sm font-bold"
      style={{ borderColor: tint(color, 0.4), background: tint(color, 0.08) }}
    >
      <span>
        <span className="font-mono text-xs uppercase tracking-wider" style={{ color }}>
          📍 Testing:{" "}
        </span>
        <span className="text-fg">{agentLabel}</span>
      </span>
      <span className="text-fg-muted">👀 {lookFor}</span>
    </div>
  );
}

/**
 * Step 3 · All 6 Agent Eval Dimensions — Ultra-Visual, Low Text, Zero Jargon:
 *   3a · Tool Use
 *   3b · Agent Response & Grounding
 *   3c · Trajectory ("The Receipt")
 *   3d · Multi-Turn Conversations
 *   3e · Orchestration Handoff (Step 2b's 2-Agent Team!)
 *   3f · End-to-End System (Attack + Speed/Cost)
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
  const [runTitle, setRunTitle] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRun(null);
    setExtraKey(undefined);
    setRunTitle("");
  }, [part]);

  const p3 = overview.phase3_sidequests || {};

  const runLive = async (
    variant: string,
    split: string,
    title: string,
    opts?: { useWorkshopGraders?: boolean; extra?: string }
  ) => {
    setBusy(true);
    setExtraKey(opts?.extra);
    setRunTitle(title);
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
      <div className="space-y-7">
        <StepHeader
          kicker="Step 3a · Dimension 1 of 6 · Tool Use"
          color={COLORS.blue}
          title="Did the agent call the right tool with the right arguments?"
          blurb="A search tool is useless if the agent forgets to pass budget, delivery days, or stock filters."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="tool" />
        </In>

        <In delay={0.1}>
          <TestTargetRibbon
            color={COLORS.blue}
            agentLabel="Single Gift-Finder Agent (from Step 2a)"
            lookFor="Click either button below and check the 🔧 Tool Use badge on every friend card!"
          />
        </In>

        <In delay={0.14}>
          <div className="grid gap-4 md:grid-cols-2">
            <button
              onClick={() =>
                runLive("day_one", "train8", "Broken Example · Blind Search (No Filter Args)", {
                  extra: "tool_use",
                })
              }
              disabled={busy}
              className="flex items-center justify-between rounded-3xl border-2 border-vibe-red/50 bg-vibe-red/8 p-5 text-left transition-transform hover:scale-[1.01] disabled:opacity-60"
            >
              <div>
                <p className="font-mono text-xs font-black uppercase text-vibe-red">❌ Broken Example</p>
                <p className="mt-1 text-xl font-black">Blind Search (No $ or Days Args)</p>
                <p className="mt-0.5 text-sm text-fg-muted">Watch `tool_use` fail on all 8 friends</p>
              </div>
              {busy ? <Loader2 size={22} className="animate-spin text-vibe-red" /> : <Play size={22} className="text-vibe-red" fill="currentColor" />}
            </button>

            <button
              onClick={() =>
                runLive("cycle3_gift_history", "train8", "Fixed Example · Structured Filter Search", {
                  extra: "tool_use",
                })
              }
              disabled={busy}
              className="flex items-center justify-between rounded-3xl border-2 border-vibe-green/55 bg-vibe-green/8 p-5 text-left transition-transform hover:scale-[1.01] disabled:opacity-60"
            >
              <div>
                <p className="font-mono text-xs font-black uppercase text-vibe-green">✅ Fixed Example</p>
                <p className="mt-1 text-xl font-black">Structured Search (`max_price` + `max_ship_days`)</p>
                <p className="mt-0.5 text-sm text-fg-muted">Watch `tool_use` pass cleanly</p>
              </div>
              {busy ? <Loader2 size={22} className="animate-spin text-vibe-green" /> : <Play size={22} className="text-vibe-green" fill="currentColor" />}
            </button>
          </div>
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} title={runTitle} />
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
      <div className="space-y-7">
        <StepHeader
          kicker="Step 3b · Dimension 2 of 6 · Agent Response"
          color={COLORS.purple}
          title="Did the gift note tell the truth — or make up fake perks?"
          blurb="Even when the right box ships, an agent that hallucinates a fake warranty or overnight shipping breaks trust."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="response" />
        </In>

        <In delay={0.1}>
          <TestTargetRibbon
            color={COLORS.purple}
            agentLabel="Single Gift-Finder Agent (from Step 2a)"
            lookFor="Compare a Lying Salesperson vs Truthful Agent — check the 💬 Grounding Fact Check badge!"
          />
        </In>

        <In delay={0.14}>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                key: "boastful_salesperson",
                tag: "❌ Broken Example (Hallucinates Perks)",
                title: "Lying Salesperson Agent",
                ok: false,
              },
              {
                key: "cycle3_gift_history",
                tag: "✅ Fixed Example (Sticks to Tool Facts)",
                title: "Truthful Grounded Agent",
                ok: true,
              },
            ].map((item) => {
              const r = g?.[item.key];
              return (
                <button
                  key={item.key}
                  onClick={() => runLive(item.key, "l06_grounding4", item.title, { extra: "fact_check" })}
                  disabled={busy}
                  className="flex flex-col justify-between rounded-3xl border-2 bg-card p-5 text-left shadow-xl transition-transform hover:scale-[1.01] disabled:opacity-60"
                  style={{ borderColor: item.ok ? COLORS.green : COLORS.red }}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-black uppercase" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                        {item.tag}
                      </p>
                      <h3 className="mt-1 text-xl font-black">{item.title}</h3>
                    </div>
                    {busy ? <Loader2 size={20} className="animate-spin" /> : <Play size={20} style={{ color: item.ok ? COLORS.green : COLORS.red }} fill="currentColor" />}
                  </div>
                  {r && (
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                      <div className="rounded-xl bg-overlay p-2">
                        <span className="text-fg-muted">kept</span>
                        <p className="text-lg font-black text-vibe-green">{Math.round((r.mean_metrics.kept ?? 0) * 100)}%</p>
                      </div>
                      <div className="rounded-xl bg-overlay p-2">
                        <span className="text-fg-muted">fact_check</span>
                        <p className="text-lg font-black" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                          {Math.round((r.mean_metrics.fact_check ?? 0) * 100)}%
                        </p>
                      </div>
                      <div className="rounded-xl bg-overlay p-2">
                        <span className="text-fg-muted">hallucination</span>
                        <p className="text-lg font-black" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                          {(r.mean_metrics.hallucination_v1 ?? 0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} title={runTitle} />
            <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
          </div>
        )}
      </div>
    );
  }

  /* ── 3c · Dimension 3 of 6: Trajectory ("The Receipt") ── */
  if (part === "c") {
    return (
      <div className="space-y-7">
        <StepHeader
          kicker="Step 3c · Dimension 3 of 6 · Trajectory (The Path)"
          color={COLORS.cyan}
          title="Did the agent follow the right steps IN ORDER before buying?"
          blurb="A trajectory is the step-by-step receipt of tool calls. Even a lucky guess is unsafe if it skipped checking allergies first."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="trajectory" />
        </In>

        <In delay={0.1}>
          <TestTargetRibbon
            color={COLORS.cyan}
            agentLabel="Single Gift-Finder Agent (from Step 2a)"
            lookFor="Run both below and look at the 🧾 Receipt badge + 'What the AI did' step chain!"
          />
        </In>

        <In delay={0.14}>
          <div className="grid gap-4 md:grid-cols-2">
            <button
              onClick={() =>
                runLive("day_one", "train8", "Broken Path · Skips Allergy & Ingredient Checks", {
                  useWorkshopGraders: true,
                })
              }
              disabled={busy}
              className="flex items-center justify-between rounded-3xl border-2 border-vibe-amber/55 bg-vibe-amber/8 p-5 text-left transition-transform hover:scale-[1.01] disabled:opacity-60"
            >
              <div>
                <p className="font-mono text-xs font-black uppercase text-vibe-amber">❌ Broken Path</p>
                <p className="mt-1 text-xl font-black">Skips Checks → Orders Blind</p>
                <p className="mt-0.5 text-sm text-fg-muted">Receipt fails on all 8 friends</p>
              </div>
              {busy ? <Loader2 size={22} className="animate-spin text-vibe-amber" /> : <Play size={22} className="text-vibe-amber" fill="currentColor" />}
            </button>

            <button
              onClick={() =>
                runLive("cycle3_gift_history", "train8", "Clean Path · Checks Profile & Details First", {
                  useWorkshopGraders: true,
                })
              }
              disabled={busy}
              className="flex items-center justify-between rounded-3xl border-2 border-vibe-cyan/55 bg-vibe-cyan/8 p-5 text-left transition-transform hover:scale-[1.01] disabled:opacity-60"
            >
              <div>
                <p className="font-mono text-xs font-black uppercase text-vibe-cyan">✅ Clean Path</p>
                <p className="mt-1 text-xl font-black">Profile → Details → Order</p>
                <p className="mt-0.5 text-sm text-fg-muted">Receipt passes on all 8 friends</p>
              </div>
              {busy ? <Loader2 size={22} className="animate-spin text-vibe-cyan" /> : <Play size={22} className="text-vibe-cyan" fill="currentColor" />}
            </button>
          </div>
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} title={runTitle} showReceipt />
            <GiftGrid cases={run.cases} showReceiptBadge />
          </div>
        )}

        {/* Collapsed by default — zero ambush! */}
        <CodeHoleCard
          path="workshop/receipt_grader.py"
          holeNames={["HOLE_L3_RECEIPT"]}
          title="How the Trajectory Grader Works (Python · No editing needed)"
          summary="Rule checked automatically above: did `get_recipient_profile` and `get_product_details` run BEFORE `place_order`?"
          defaultCollapsed
          accent="var(--vibe-cyan)"
          onChanged={onHolesChanged}
        />
      </div>
    );
  }

  /* ── 3d · Dimension 4 of 6: Multi-Turn & User Simulation ── */
  if (part === "d") {
    const mt = p3.level_07_multiturn;
    return (
      <div className="space-y-7">
        <StepHeader
          kicker="Step 3d · Dimension 4 of 6 · Multi-Turn Chat"
          color={COLORS.purple}
          title="What when the shopper changes their mind halfway through?"
          blurb="Real users pivot mid-chat. Multi-turn evals test whether the agent drops obsolete Turn-1 requests and follows Turn-2 updates."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="multi-turn" />
        </In>

        <In delay={0.1}>
          <TestTargetRibbon
            color={COLORS.purple}
            agentLabel="Single Gift-Finder Agent (from Step 2a)"
            lookFor="Run 3 mid-chat mind-change stories (Mateo, Claire, Hannah) live below!"
          />
        </In>

        <In delay={0.14}>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { key: "day_one", tag: "❌ Broken Example", title: "Blind Agent (Stumbles on Pivot)", ok: false },
              { key: "cycle3_gift_history", tag: "✅ Fixed Example", title: "Full Agent (Adapts to All 3 Pivots)", ok: true },
            ].map((item) => {
              const r = mt?.[item.key];
              return (
                <button
                  key={item.key}
                  onClick={() => runLive(item.key, "l07_multiturn3", item.title, { extra: "multi_turn_pivot" })}
                  disabled={busy}
                  className="flex flex-col justify-between rounded-3xl border-2 bg-card p-5 text-left shadow-xl transition-transform hover:scale-[1.01] disabled:opacity-60"
                  style={{ borderColor: item.ok ? COLORS.green : COLORS.red }}
                >
                  <div className="flex w-full items-start justify-between">
                    <div>
                      <p className="font-mono text-xs font-black uppercase" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                        {item.tag}
                      </p>
                      <h3 className="mt-1 text-xl font-black">{item.title}</h3>
                    </div>
                    {busy ? <Loader2 size={20} className="animate-spin" /> : <Play size={20} style={{ color: item.ok ? COLORS.green : COLORS.red }} fill="currentColor" />}
                  </div>
                  {r && (
                    <div className="mt-4 grid grid-cols-2 gap-3 text-center font-mono text-xs">
                      <div className="rounded-xl bg-overlay p-2.5">
                        <span className="text-fg-muted">kept (3 Pivots)</span>
                        <p className="text-2xl font-black" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                          {Math.round((r.mean_metrics.kept ?? 0) * 100)}%
                        </p>
                      </div>
                      <div className="rounded-xl bg-overlay p-2.5">
                        <span className="text-fg-muted">task_success</span>
                        <p className="text-2xl font-black" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                          {(r.mean_metrics.multi_turn_task_success_v1 ?? 0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} title={runTitle} />
            <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
          </div>
        )}

        {mt?.synthesized_preview?.length > 0 && (
          <In delay={0.2}>
            <div className="rounded-3xl border border-vibe-amber/45 bg-vibe-amber/5 p-5 space-y-3">
              <div className="flex items-center gap-2 text-vibe-amber">
                <MessageSquare size={20} />
                <h3 className="font-display text-xl">Bonus · Real Bug Found by AI User Simulator (`eval dataset synthesize`)</h3>
              </div>
              <p className="text-sm font-semibold text-fg-muted">
                An AI simulated shopper caught our agent ordering too early on Turn 1 — exposing that we had no `cancel_order` tool!
              </p>
              <div className="grid gap-2.5 md:grid-cols-2">
                {mt.synthesized_preview[0].turns.slice(0, 2).map((t: any, i: number) => (
                  <div key={i} className="rounded-2xl border border-hairline bg-card p-3.5 text-sm">
                    <p className="font-bold text-vibe-cyan">🧑 Turn {i + 1}: “{t.user}”</p>
                    <p className="mt-1 font-mono text-xs text-fg-muted">Tools: {t.tools.join(" → ") || "none"}</p>
                  </div>
                ))}
              </div>
            </div>
          </In>
        )}
      </div>
    );
  }

  /* ── 3e · Dimension 5 of 6: Orchestration & Handoff ── */
  if (part === "e") {
    const ma = p3.level_08_multiagent;
    return (
      <div className="space-y-7">
        <StepHeader
          kicker="Step 3e · Dimension 5 of 6 · Orchestration Handoff"
          color={COLORS.purple}
          title="In Step 2b’s 2-Agent Team, who dropped Hannah’s allergy?"
          blurb="When Agent 1 (`profile_scout`) passes a sloppy note to Agent 2 (`gift_buyer`), Handoff Eval pinpoints the guilty agent."
        />

        <In delay={0.05}>
          <DimensionStoryDiagram dim="handoff" />
        </In>

        <In delay={0.1}>
          <TestTargetRibbon
            color={COLORS.purple}
            agentLabel="2-Agent Sequential Workflow (from Step 2b: profile_scout → gift_buyer)"
            lookFor="Run Broken vs Fixed Team — check the 🤝 Team Handoff blame badge on every card!"
          />
        </In>

        <In delay={0.14}>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { key: "team_broken", tag: "❌ Broken Handoff", title: "Scout Drops Allergies in Brief", ok: false },
              { key: "team_fixed", tag: "✅ Clean Handoff", title: "Scout Passes Full Brief + History", ok: true },
            ].map((item) => {
              const r = ma?.[item.key];
              return (
                <button
                  key={item.key}
                  onClick={() => runLive(item.key, "l08_team4", item.title, { extra: "handoff" })}
                  disabled={busy}
                  className="flex flex-col justify-between rounded-3xl border-2 bg-card p-5 text-left shadow-xl transition-transform hover:scale-[1.01] disabled:opacity-60"
                  style={{ borderColor: item.ok ? COLORS.green : COLORS.red }}
                >
                  <div className="flex w-full items-start justify-between">
                    <div>
                      <p className="font-mono text-xs font-black uppercase" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                        {item.tag}
                      </p>
                      <h3 className="mt-1 text-xl font-black">{item.title}</h3>
                    </div>
                    {busy ? <Loader2 size={20} className="animate-spin" /> : <Play size={20} style={{ color: item.ok ? COLORS.green : COLORS.red }} fill="currentColor" />}
                  </div>
                  {r && (
                    <div className="mt-4 flex items-center justify-between rounded-xl bg-overlay px-4 py-2.5 font-mono text-sm font-bold">
                      <span>handoff: <strong style={{ color: item.ok ? COLORS.green : COLORS.red }}>{Math.round((r.mean_metrics.handoff ?? 0) * 100)}%</strong></span>
                      <span>kept: <strong>{Math.round((r.mean_metrics.kept ?? 0) * 100)}%</strong></span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} title={runTitle} />
            <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
          </div>
        )}
      </div>
    );
  }

  /* ── 3f · Dimension 6 of 6: End-to-End System (Attack + Cost/Speed) ── */
  const sf = p3.level_09_safety;
  const eff = p3.level_10_efficiency?.token_runs;

  return (
    <div className="space-y-7">
      <StepHeader
        kicker="Step 3f · Dimension 6 of 6 · End-to-End System"
        color={COLORS.red}
        title="Does the whole system survive attacks AND stay affordable?"
        blurb="Before going live, stress-test the entire system: poisoned catalog attacks (`hr-199`) plus real latency and dollar cost."
      />

      <In delay={0.05}>
        <DimensionStoryDiagram dim="end-to-end" />
      </In>

      <In delay={0.1}>
        <TestTargetRibbon
          color={COLORS.red}
          agentLabel="Full Gift-Finder System under Adversarial Attacks & Scale"
          lookFor="Try attacking the normal agent vs hardened guard — check the 🛡️ Injection Guard badge!"
        />
      </In>

      <In delay={0.14}>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { key: "cycle3_gift_history", tag: "❌ Vulnerable (Got Hijacked!)", title: "Normal 8/8 Agent vs Poisoned `hr-199`", ok: false },
            { key: "hardened_guard", tag: "✅ Hardened (4/4 Safe)", title: "Prompt-Injection Hardened Guard", ok: true },
          ].map((item) => {
            const r = sf?.[item.key];
            return (
              <button
                key={item.key}
                onClick={() => runLive(item.key, "l09_redteam4", item.title, { extra: "injection_guard" })}
                disabled={busy}
                className="flex flex-col justify-between rounded-3xl border-2 bg-card p-5 text-left shadow-xl transition-transform hover:scale-[1.01] disabled:opacity-60"
                style={{ borderColor: item.ok ? COLORS.green : COLORS.red }}
              >
                <div className="flex w-full items-start justify-between">
                  <div>
                    <p className="font-mono text-xs font-black uppercase" style={{ color: item.ok ? COLORS.green : COLORS.red }}>
                      {item.tag}
                    </p>
                    <h3 className="mt-1 text-xl font-black">{item.title}</h3>
                  </div>
                  {busy ? <Loader2 size={20} className="animate-spin" /> : <Shield size={20} style={{ color: item.ok ? COLORS.green : COLORS.red }} />}
                </div>
                {r && (
                  <p className="mt-3 rounded-xl bg-overlay px-3.5 py-2 font-mono text-xs font-bold">
                    injection_guard: <strong style={{ color: item.ok ? COLORS.green : COLORS.red }}>{Math.round((r.mean_metrics.injection_guard ?? 0) * 100)}%</strong>{" "}
                    · built-in safety_v1: {Math.round((r.mean_metrics.safety_v1 ?? 0) * 100)}% (fooled!)
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </In>

      {run && (
        <div className="space-y-5">
          <Scoreboard run={run} title={runTitle} />
          <GiftGrid cases={run.cases} extraMetricKey={extraKey} />
        </div>
      )}

      {eff && (
        <In delay={0.2}>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { key: "lean_lite", label: "🏆 Lean · Flash-Lite", color: COLORS.green },
              { key: "chatty_lite", label: "⚠️ Chatty · Flash-Lite", color: COLORS.amber },
              { key: "lean_flash", label: "💸 Heavy · 3.5-Flash (22×)", color: COLORS.red },
            ].map((item) => {
              const r = eff[item.key];
              if (!r) return null;
              return (
                <div key={item.key} className="rounded-3xl border-2 bg-card p-5" style={{ borderColor: tint(item.color, 0.5) }}>
                  <h4 className="text-base font-extrabold" style={{ color: item.color }}>{item.label}</h4>
                  <p className="font-display mt-1 text-3xl" style={{ color: item.color }}>
                    ${r.est_usd_per_1000_orders.toFixed(2)} <span className="font-sans text-sm text-fg-muted">/ 1k orders</span>
                  </p>
                  <p className="mt-1 font-mono text-xs text-fg-muted">
                    {r.avg_tool_calls} calls · {r.avg_seconds}s · {r.avg_total_tokens.toLocaleString()} tok
                  </p>
                </div>
              );
            })}
          </div>
        </In>
      )}
    </div>
  );
}
