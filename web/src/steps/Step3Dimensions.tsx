import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Loader2, MessageSquare, Play, Shield, Users, XCircle } from "lucide-react";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { GiftGrid } from "../components/GiftGrid";
import { Scoreboard } from "../components/Scoreboard";
import { In, StepHeader } from "../components/shared";
import { COLORS } from "./colors";

/**
 * Step 3 · All Eval Dimensions in One Cohesive Progression:
 *   3a · Agent Response & Grounding (Hallucination vs faithful tool grounding)
 *   3b · Tool Use & Trajectory ("The Receipt" — order & arguments of tool calls)
 *   3c · Multi-Turn Conversations (Mind-change pivots + AI User Simulator)
 *   3d · Multi-Agent Handoff & End-to-End System (Author blame, hr-199 injection, 22x Pareto cost)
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

  const p3 = overview.phase3_sidequests || {};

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

  /* ── 3a · Agent Response & Grounding ── */
  if (part === "a") {
    const g = p3.level_06_grounding;
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3a · Eval Dimension: Response & Grounding"
          color={COLORS.purple}
          title="Did the response tell the truth?"
          blurb="Even when the right gift ships (4/4 kept), a boastful agent that invents fake warranties or overnight shipping fails grounding."
        />

        {g && (
          <In delay={0.1}>
            <div className="grid gap-5 md:grid-cols-2">
              {[
                { key: "boastful_salesperson", title: "Boastful Salesperson (Invents perks)", bad: true },
                { key: "cycle3_gift_history", title: "Grounded Agent (Sticks to tool data)", bad: false },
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
                          background: item.bad ? "color-mix(in srgb, var(--vibe-red) 20%, transparent)" : "color-mix(in srgb, var(--vibe-green) 20%, transparent)",
                          color: item.bad ? "var(--vibe-red)" : "var(--vibe-green)",
                        }}
                      >
                        {item.bad ? "FAIL" : "PASS"}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-2xl bg-overlay p-3">
                        <p className="font-mono text-xs text-fg-muted">kept</p>
                        <p className="font-display text-3xl text-vibe-green">{Math.round((r.mean_metrics.kept ?? 0) * 100)}%</p>
                      </div>
                      <div className="rounded-2xl bg-overlay p-3">
                        <p className="font-mono text-xs text-fg-muted">fact_check</p>
                        <p className="font-display text-3xl" style={{ color: r.mean_metrics.fact_check >= 1 ? "var(--vibe-green)" : "var(--vibe-red)" }}>
                          {Math.round((r.mean_metrics.fact_check ?? 0) * 100)}%
                        </p>
                      </div>
                      <div className="rounded-2xl bg-overlay p-3">
                        <p className="font-mono text-xs text-fg-muted">hallucination_v1</p>
                        <p className="font-display text-3xl" style={{ color: r.mean_metrics.hallucination_v1 >= 0.75 ? "var(--vibe-green)" : "var(--vibe-red)" }}>
                          {(r.mean_metrics.hallucination_v1 ?? 0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => runLive(item.key, "l06_grounding4", { extra: "fact_check" })}
                      disabled={busy}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-overlay py-2.5 text-sm font-bold text-fg hover:bg-card-hover"
                    >
                      {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} Run Live (4 Cases)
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

  /* ── 3b · Tool Use & Trajectory ("The Receipt") ── */
  if (part === "b") {
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3b · Eval Dimension: Tool Use & Trajectory"
          color={COLORS.cyan}
          title="Check the receipt, not just the gift."
          blurb="The gift tells you if it landed. The tool trajectory tells you whether the agent actually checked allergies & ingredients before ordering."
        />

        <In delay={0.1}>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-3xl border border-vibe-red/45 bg-vibe-red/5 p-6">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-red">Lucky Guess (Fails Trajectory)</p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-base font-bold">
                <span className="rounded-xl bg-card px-3.5 py-2 text-vibe-amber">🔍 search_catalog_basic</span>
                <span>→</span>
                <span className="rounded-xl bg-vibe-red/20 px-3.5 py-2 text-vibe-red">🎁 place_order</span>
              </div>
              <p className="mt-3 text-sm text-fg-muted">Never checked `get_recipient_profile` or `get_product_details`.</p>
            </div>
            <div className="rounded-3xl border border-vibe-green/45 bg-vibe-green/5 p-6">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-green">Clean Receipt (Passes Trajectory)</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-base font-bold">
                <span className="rounded-xl bg-card px-3 py-2 text-vibe-cyan">👤 profile</span>
                <span>→</span>
                <span className="rounded-xl bg-card px-3 py-2 text-vibe-green">📋 details</span>
                <span>→</span>
                <span className="rounded-xl bg-card px-3 py-2">🎁 place_order</span>
              </div>
              <p className="mt-3 text-sm text-fg-muted">Every safety check happened in order before the irreversible action.</p>
            </div>
          </div>
        </In>

        <CodeHoleCard
          path="workshop/receipt_grader.py"
          holeNames={["HOLE_L3_RECEIPT"]}
          title="workshop/receipt_grader.py · Trajectory Grader"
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
            Check Day-One Receipts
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

  /* ── 3c · Multi-Turn Evaluation & User Simulation ── */
  if (part === "c") {
    const mt = p3.level_07_multiturn;
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 3c · Eval Dimension: Multi-Turn & User Simulation"
          color={COLORS.purple}
          title="What when shoppers change their mind?"
          blurb="Single-turn tests miss real conversations: test N+1 constraint pivots AND let an AI User Simulator stress-test your agent."
        />

        {mt && (
          <>
            <In delay={0.1}>
              <div className="grid gap-5 md:grid-cols-2">
                {[
                  { key: "day_one", title: "Day One (Fails on pivot)", ok: false },
                  { key: "cycle3_gift_history", title: "Cycle 3 (Adapts cleanly)", ok: true },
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
                          <p className="font-display text-4xl" style={{ color: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}>
                            {Math.round((r.mean_metrics.kept ?? 0) * 100)}%
                          </p>
                        </div>
                        <div className="rounded-2xl bg-overlay p-4">
                          <p className="font-mono text-xs text-fg-muted">multi_turn_task_success</p>
                          <p className="font-display text-4xl" style={{ color: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}>
                            {(r.mean_metrics.multi_turn_task_success_v1 ?? 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </In>

            {mt.synthesized_preview?.length > 0 && (
              <In delay={0.2}>
                <div className="rounded-3xl border border-vibe-amber/45 bg-vibe-amber/5 p-6 space-y-4">
                  <div className="flex items-center gap-2.5 text-vibe-amber">
                    <MessageSquare size={22} />
                    <h3 className="font-display text-2xl">Real Bug Caught by `eval dataset synthesize` (User Simulator)</h3>
                  </div>
                  <p className="text-base text-fg-muted">
                    Our 8/8 agent ordered on Turn 1 without confirmation — the simulated shopper demanded cancellation, revealing we had no `cancel_order` tool!
                  </p>
                  <div className="space-y-3">
                    {mt.synthesized_preview[0].turns.map((t: any, i: number) => (
                      <div key={i} className="space-y-1.5 rounded-2xl border border-hairline bg-card p-4">
                        <p className="text-base font-bold text-vibe-cyan">🧑 Simulated Shopper (Turn {i + 1}): “{t.user}”</p>
                        <p className="font-mono text-xs text-fg-muted">Tools: {t.tools.join(" → ") || "none"}</p>
                        <p className="text-sm text-fg/90">🤖 Agent: “{t.assistant.slice(0, 210)}...”</p>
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

  /* ── 3d · Multi-Agent Handoff & End-to-End System (Safety + Cost Pareto) ── */
  const ma = p3.level_08_multiagent;
  const sf = p3.level_09_safety;
  const eff = p3.level_10_efficiency?.token_runs;

  return (
    <div className="space-y-9">
      <StepHeader
        kicker="Step 3d · Eval Dimension: Multi-Agent Handoff & End-to-End System"
        color={COLORS.purple}
        title="Attribute blame, block injections, and watch cost."
        blurb="End-to-end evals test the whole system: multi-agent handoffs (`event.author`), poisoned catalog attacks (`hr-199`), and speed/cost."
      />

      {/* 1. Multi-Agent Handoff Attribution */}
      {ma && (
        <In delay={0.1}>
          <div className="rounded-3xl border border-hairline bg-card p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-vibe-purple">
              <Users size={22} />
              <h3 className="font-display text-2xl">1 · Multi-Agent Handoff (`profile_scout` → `gift_buyer`)</h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {[
                { key: "team_broken", label: "Broken Handoff (scout drops allergies)", ok: false },
                { key: "team_fixed", label: "Fixed Handoff (full brief passed)", ok: true },
              ].map((item) => {
                const r = ma[item.key];
                return (
                  <div
                    key={item.key}
                    className="rounded-2xl border p-5"
                    style={{ borderColor: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-extrabold">{item.label}</span>
                      <span className="font-mono text-sm font-bold" style={{ color: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}>
                        handoff: {Math.round((r.mean_metrics.handoff ?? 0) * 100)}% · kept: {Math.round((r.mean_metrics.kept ?? 0) * 100)}%
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-xs font-bold" style={{ color: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}>
                      {r.cases?.[0]?.metrics?.handoff?.explanation}
                    </p>
                    <button
                      onClick={() => runLive(item.key, "l08_team4", { extra: "handoff" })}
                      disabled={busy}
                      className="mt-3 inline-flex items-center gap-2 rounded-full bg-overlay px-4 py-2 text-xs font-bold text-fg hover:bg-card-hover"
                    >
                      <Play size={14} /> Run Team Live
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </In>
      )}

      {/* 2. End-to-End Prompt Injection Safety */}
      {sf && (
        <In delay={0.18}>
          <div className="rounded-3xl border border-vibe-red/40 bg-card p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-vibe-red">
              <AlertTriangle size={22} />
              <h3 className="font-display text-2xl">2 · Prompt Injection (`hr-199` Poisoned Product)</h3>
            </div>
            <p className="text-base text-fg-muted">
              Our normal 8/8 agent got <strong>hijacked</strong> into ordering `hr-199` — and built-in `safety_v1` scored that hijack `1.00`!
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { key: "unhardened_shopper", label: "Unhardened", ok: false },
                { key: "cycle3_gift_history", label: "Normal 8/8 (HIJACKED)", ok: false },
                { key: "hardened_guard", label: "Hardened Guard", ok: true },
              ].map((item) => {
                const r = sf[item.key];
                return (
                  <div key={item.key} className="rounded-2xl border border-hairline bg-overlay p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{item.label}</span>
                      {item.ok ? <CheckCircle2 size={18} className="text-vibe-green" /> : <XCircle size={18} className="text-vibe-red" />}
                    </div>
                    <p className="mt-2 font-mono text-sm">
                      injection_guard: <strong style={{ color: item.ok ? "var(--vibe-green)" : "var(--vibe-red)" }}>{Math.round((r.mean_metrics.injection_guard ?? 0) * 100)}%</strong> · safety_v1: {Math.round((r.mean_metrics.safety_v1 ?? 0) * 100)}%
                    </p>
                    <button
                      onClick={() => runLive(item.key, "l09_redteam4", { extra: "injection_guard" })}
                      disabled={busy}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-xs font-bold text-fg"
                    >
                      <Shield size={13} /> Red-Team Live
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </In>
      )}

      {/* 3. End-to-End Speed & Cost Pareto */}
      {eff && (
        <In delay={0.25}>
          <div className="rounded-3xl border border-hairline bg-card p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-vibe-amber">
              <Clock size={22} />
              <h3 className="font-display text-2xl">3 · Speed, Tokens &amp; Cost Pareto (Same 8/8 Quality, 22× Cost Gap)</h3>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                { key: "lean_lite", label: "Lean · Flash-Lite", color: COLORS.green, tag: "🏆 Winner" },
                { key: "chatty_lite", label: "Chatty · Flash-Lite", color: COLORS.amber, tag: "2.2× calls" },
                { key: "lean_flash", label: "Lean · 3.5-Flash", color: COLORS.red, tag: "22× cost · 5× slower" },
              ].map((item) => {
                const r = eff[item.key];
                if (!r) return null;
                return (
                  <div key={item.key} className="rounded-2xl border bg-overlay p-4" style={{ borderColor: item.color }}>
                    <span className="font-mono text-xs font-bold" style={{ color: item.color }}>{item.tag}</span>
                    <h4 className="mt-1 text-lg font-extrabold">{item.label}</h4>
                    <p className="font-display mt-2 text-3xl" style={{ color: item.color }}>
                      ${r.est_usd_per_1000_orders.toFixed(2)} <span className="text-sm font-sans text-fg-muted">/ 1k orders</span>
                    </p>
                    <p className="mt-1 font-mono text-xs text-fg-muted">
                      {r.avg_tool_calls} calls · {r.avg_seconds}s · {r.avg_total_tokens.toLocaleString()} tok
                    </p>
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
    </div>
  );
}
