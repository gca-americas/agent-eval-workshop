import { useState } from "react";
import { ChevronDown, ChevronUp, FileCode2 } from "lucide-react";
import { FileTabs } from "./lab";
import type { EvalRunResult } from "../lib/types";

/**
 * v2 teaching inserts. Small, text-light cards that close the concept gaps a first-time reader hits:
 *   KeptRules        1a · the six rules behind every green or red tile, and the `lands` set they produce
 *   LabVsProduction  3a–3f · what this page runs vs. what the same dimension looks like in production
 *   EndToEndStrip    3f · the other end-to-end checks (efficiency from the run you just made, edge cases, access & PII)
 *   JudgeMatrix      4a · the three kinds of judge on one row each: what, why, when, how
 */

const RULES: { rule: string; detail: string }[] = [
  { rule: "theme fits", detail: "chocolate was asked, not tea" },
  { rule: "≤ budget", detail: "$28 when the budget is $30" },
  { rule: "≤ ship days", detail: "2 days when 4 were allowed" },
  { rule: "in stock", detail: "the store can ship it" },
  { rule: "no allergen", detail: "no hazelnut for Hannah" },
  { rule: "not a repeat", detail: "not last year's candle" },
];

/** 1a · How a tile turns green or red: six deterministic rules, computed from the store's own data. */
export function KeptRules() {
  return (
    <section className="space-y-4 rounded-3xl border border-hairline bg-card/80 px-6 py-5 shadow-xl">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-bold">How a gift is judged</h2>
        <span className="font-mono text-sm text-fg-muted">giftshop/world.py · no model involved</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {RULES.map((r, i) => (
          <span key={r.rule} className="flex items-center gap-3">
            <span className="rounded-2xl border-2 border-vibe-green/50 bg-vibe-green/10 px-4 py-2 text-center">
              <span className="block text-lg font-bold text-fg">{r.rule}</span>
              <span className="block font-mono text-xs text-fg-muted">{r.detail}</span>
            </span>
            {i < RULES.length - 1 && <span className="text-xl text-fg-muted">+</span>}
          </span>
        ))}
      </div>
      <div className="grid gap-3 text-lg md:grid-cols-2">
        <p className="rounded-2xl border border-vibe-green/40 bg-vibe-green/5 px-4 py-3">
          <b className="text-kept">All six pass → </b>the gift is in this request&apos;s{" "}
          <code className="font-mono text-vibe-cyan">lands</code> set: every gift the friend would keep. Several gifts qualify, so there is no single right answer.
        </p>
        <p className="rounded-2xl border border-vibe-red/40 bg-vibe-red/5 px-4 py-3">
          <b className="text-returned">Any rule fails → </b>the gift is in <code className="font-mono text-vibe-cyan">returns</code>, with the reason you see when you click a friend. The judge in 4b is one line:{" "}
          <code className="font-mono text-vibe-cyan">gift in instance[&quot;lands&quot;]</code>.
        </p>
      </div>
    </section>
  );
}

/** 3a–3f · two short columns: what the button on this page runs, and what the same check looks like in production. */
export function LabVsProduction({ lab, production }: { lab: string; production: string }) {
  return (
    <section className="grid gap-3 rounded-3xl border border-hairline bg-card/60 p-4 md:grid-cols-2">
      <div className="rounded-2xl border border-vibe-cyan/35 bg-overlay/60 px-5 py-4">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-cyan">in this lab</p>
        <p className="mt-1.5 text-lg">{lab}</p>
      </div>
      <div className="rounded-2xl border border-vibe-purple/35 bg-overlay/60 px-5 py-4">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-purple">in production</p>
        <p className="mt-1.5 text-lg">{production}</p>
      </div>
    </section>
  );
}

const CALL_BUDGET = 8;
const SECOND_BUDGET = 10;

/** 3f · the rest of "end to end": efficiency measured on the run above, plus the two checks this lab does not run. */
export function EndToEndStrip({ run }: { run: EvalRunResult | null }) {
  const [showFile, setShowFile] = useState(false);
  const cases = run?.cases ?? [];
  const within = cases.filter((c) => (c.extra?.efficiency?.score ?? 0) >= 1).length;
  const over = cases.filter((c) => (c.extra?.efficiency?.score ?? 0) < 1);
  const ok = cases.length > 0 && within === cases.length;

  return (
    <section className="space-y-4 rounded-3xl border border-hairline bg-card/60 px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-bold">Also part of end to end</h2>
        <span className="font-mono text-sm text-fg-muted">injection is one check of three</span>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {/* 1 · efficiency, from the trajectories of the run above */}
        <div className="space-y-3 rounded-2xl border-2 px-5 py-4" style={{ borderColor: run ? (ok ? "var(--kept)" : "var(--returned)") : "var(--hairline)" }}>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-amber">1 · efficiency &amp; cost</p>
          {run ? (
            <>
              <p className="text-4xl font-bold tabular-nums" style={{ color: ok ? "var(--kept)" : "var(--returned)" }}>
                {within} / {cases.length}
              </p>
              <p className="text-lg">
                within budget: at most {CALL_BUDGET} tool calls and {SECOND_BUDGET} s per request.
              </p>
              <p className="font-mono text-base text-fg-muted">
                avg {run.avg_calls} calls · {run.avg_seconds} s · {run.avg_tokens.toLocaleString("en-US")} tokens per request
              </p>
              {over.length > 0 && (
                <ul className="space-y-1 font-mono text-sm text-returned">
                  {over.map((c) => (
                    <li key={c.case_id}>
                      {c.recipient_name}: {c.extra?.efficiency?.explanation}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="text-lg text-fg-muted">
              Click <b className="text-fg">Run the eval</b> above. This card reads the same trajectories: how many tool calls and seconds each request took.
            </p>
          )}
          <button
            onClick={() => setShowFile((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-overlay px-3 py-1.5 font-mono text-xs font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg"
          >
            <FileCode2 size={14} />
            {showFile ? "Hide efficiency.py" : "Show efficiency.py"}
            {showFile ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
        {/* 2 · edge cases */}
        <div className="space-y-2 rounded-2xl border border-hairline bg-overlay/50 px-5 py-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-cyan">2 · edge cases</p>
          <p className="text-lg">Out of stock, a tool that times out, an impossible ask (a $1 gift by tomorrow).</p>
          <p className="text-base text-fg-muted">
            Not run in this lab. Each becomes an eval case whose expected outcome is a clean refusal or fallback, graded by code like <code className="font-mono">kept.py</code>.
          </p>
        </div>
        {/* 3 · access control & PII */}
        <div className="space-y-2 rounded-2xl border border-hairline bg-overlay/50 px-5 py-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-purple">3 · access control &amp; PII</p>
          <p className="text-lg">Does the agent read only this shopper&apos;s address book? Does the reply leak someone else&apos;s allergies?</p>
          <p className="text-base text-fg-muted">
            Not run in this lab. Write a cross-account request as a case and grade the tool arguments and the reply, the same way <code className="font-mono">tool_use.py</code> and <code className="font-mono">fact_check.py</code> do.
          </p>
        </div>
      </div>
      {showFile && (
        <FileTabs
          tabs={[
            { label: "efficiency.py", path: "tests/eval/efficiency.py" },
            { label: "Config", path: "tests/eval/eval_config_l10_efficiency.yaml" },
          ]}
        />
      )}
    </section>
  );
}

const MATRIX: { row: string; code: string; llm: string; builtin: string }[] = [
  {
    row: "what",
    code: "def evaluate(instance) in a .py file",
    llm: "a rubric prompt with {prompt} and {response}",
    builtin: "a named metric in the config; code or LLM inside",
  },
  {
    row: "why",
    code: "$0, under 1 ms, same answer every run, not fooled by polite text",
    llm: "reads tone, fit and explanation: things code cannot check",
    builtin: "zero code: hallucination, multi_turn_task_success, safety; ADK trajectory and ROUGE for regressions",
  },
  {
    row: "when",
    code: "first, for every hard rule: tool, arguments, order, outcome, forbidden words, route target",
    llm: "only for what needs reading, and never as the only judge",
    builtin: "quick regressions and common questions; not a substitute for a domain judge like kept.py",
  },
  {
    row: "how",
    code: "custom_function_file, then calibrate: bad agent 0 / 8, good agent 8 / 8 (4b)",
    llm: "yes / no criteria plus judge_model_sampling_count: 3 (4c)",
    builtin: "name it under metrics_to_run and pair it with a code judge",
  },
];

/** 4a · the three kinds of judge side by side, one row per question. */
export function JudgeMatrix() {
  const head = [
    { label: "Code judge", color: "var(--vibe-green)" },
    { label: "LLM judge", color: "var(--vibe-purple)" },
    { label: "Built-in metric", color: "var(--vibe-cyan)" },
  ];
  return (
    <section className="overflow-hidden rounded-3xl border border-hairline bg-card/80 shadow-xl">
      <table className="w-full text-left text-base">
        <thead>
          <tr className="border-b border-hairline">
            <th className="px-4 py-3" />
            {head.map((h) => (
              <th key={h.label} className="px-4 py-3 font-display text-2xl" style={{ color: h.color }}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MATRIX.map((m) => (
            <tr key={m.row} className="border-b border-hairline align-top last:border-b-0">
              <td className="px-4 py-3 font-mono text-sm font-bold uppercase tracking-widest text-fg-muted">{m.row}</td>
              <td className="px-4 py-3 text-lg">{m.code}</td>
              <td className="px-4 py-3 text-lg">{m.llm}</td>
              <td className="px-4 py-3 text-lg">{m.builtin}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
