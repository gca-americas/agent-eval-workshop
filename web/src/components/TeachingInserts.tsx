import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, FileCode2 } from "lucide-react";
import { FileTabs } from "./lab";
import type { EvalRunResult } from "../lib/types";

/**
 * Concept-first teaching inserts matching the Workbench's pill-banner style:
 *   InPractice     single-row soft-purple banner (sibling of `Learn`) for 1-2 line plain-English takeaways
 *   KeptRules      1a · the 6 rules that decide kept vs returned (no AI guesswork, multiple valid gifts)
 *   EndToEndStrip  3f · speed & cost (read from the run above), edge cases, privacy & access
 *   JudgeMatrix    4a · quick concept comparison of Code judge, LLM judge, and Built-in metric
 */

/** Matching sibling of <Learn>: one crisp pill-banner focused on the core concept. */
export function InPractice({ children, label = "in practice" }: { children: ReactNode; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-vibe-purple/30 bg-vibe-purple/[0.06] px-5 py-3.5 text-xl">
      <span className="rounded-full bg-vibe-purple/15 px-3 py-1 font-mono text-sm font-bold uppercase tracking-widest text-vibe-purple">
        {label}
      </span>
      <span className="min-w-0 flex-1 leading-snug">{children}</span>
    </div>
  );
}

const RULES = [
  "Right theme",
  "Under budget",
  "Arrives on time",
  "In stock",
  "No allergies",
  "Not a repeat",
];

/** 1a · How a tile turns green or red: 6 plain business rules, no AI guessing. */
export function KeptRules() {
  return (
    <section className="space-y-3 rounded-2xl border border-vibe-green/30 bg-vibe-green/[0.05] px-5 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="rounded-full bg-vibe-green/15 px-3 py-1 font-mono text-sm font-bold uppercase tracking-widest text-vibe-green">
          how kept is judged
        </span>
        <span className="text-xl leading-snug">
          Every gift is checked against <b>6 store rules</b> (no AI guessing):
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {RULES.map((r) => (
          <span
            key={r}
            className="inline-flex items-center gap-1.5 rounded-full border border-vibe-green/35 bg-card px-3.5 py-1 text-base font-semibold text-fg"
          >
            <span className="text-kept">✓</span> {r}
          </span>
        ))}
      </div>
      <p className="text-lg leading-snug text-fg-muted">
        <b className="text-kept">All 6 pass → kept</b> (several valid gifts can qualify, not just one fixed answer).{" "}
        <b className="text-returned">Any 1 fails → returned</b> with the exact reason.
      </p>
    </section>
  );
}

const CALL_BUDGET = 8;
const SECOND_BUDGET = 10;

/** 3f · The rest of "end to end": speed & cost from the run above, plus edge cases and privacy/access. */
export function EndToEndStrip({ run }: { run: EvalRunResult | null }) {
  const [showFile, setShowFile] = useState(false);
  const cases = run?.cases ?? [];
  const within = cases.filter((c) => (c.extra?.efficiency?.score ?? 0) >= 1).length;
  const over = cases.filter((c) => (c.extra?.efficiency?.score ?? 0) < 1);
  const ok = cases.length > 0 && within === cases.length;

  return (
    <section className="space-y-3 rounded-2xl border border-hairline bg-card/70 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-vibe-amber/15 px-3 py-1 font-mono text-sm font-bold uppercase tracking-widest text-vibe-amber">
            beyond attacks
          </span>
          <span className="text-xl font-bold text-fg">What else end-to-end evals cover</span>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {/* 1 · Speed & cost, measured from the same trace */}
        <div
          className="space-y-2.5 rounded-2xl border bg-overlay/50 px-4 py-3.5"
          style={{ borderColor: run ? (ok ? "var(--kept)" : "var(--returned)") : "var(--hairline)" }}
        >
          <span className="inline-block rounded-full bg-vibe-amber/15 px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-widest text-vibe-amber">
            speed &amp; cost
          </span>
          {run ? (
            <>
              <p className="text-3xl font-bold tabular-nums" style={{ color: ok ? "var(--kept)" : "var(--returned)" }}>
                {within} / {cases.length}{" "}
                <span className="text-base font-normal text-fg-muted">within budget</span>
              </p>
              <p className="font-mono text-sm text-fg-muted">
                avg {run.avg_calls} calls · {run.avg_seconds} s · {run.avg_tokens.toLocaleString("en-US")} tokens
              </p>
              {over.length > 0 && (
                <ul className="space-y-1 font-mono text-xs text-returned">
                  {over.map((c) => (
                    <li key={c.case_id}>
                      {c.recipient_name}: {c.extra?.efficiency?.explanation}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="text-lg leading-snug">
              Fast and affordable? Count <b>tool calls, seconds, and tokens</b> from the same trace (budget: ≤ {CALL_BUDGET} calls, ≤ {SECOND_BUDGET} s).
            </p>
          )}
          <button
            onClick={() => setShowFile((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-card px-3 py-1 font-mono text-xs font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg"
          >
            <FileCode2 size={13} />
            {showFile ? "Hide efficiency.py" : "Show efficiency.py"}
            {showFile ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {/* 2 · Edge cases */}
        <div className="space-y-2 rounded-2xl border border-hairline bg-overlay/50 px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-vibe-cyan/15 px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-widest text-vibe-cyan">
              edge cases
            </span>
            <span className="font-mono text-xs text-fg-muted">concept</span>
          </div>
          <p className="text-lg leading-snug">
            Out of stock, tool timeouts, or impossible asks (like a $1 gift)—check that the agent <b>declines cleanly</b> instead of guessing.
          </p>
        </div>

        {/* 3 · Privacy & access */}
        <div className="space-y-2 rounded-2xl border border-hairline bg-overlay/50 px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-vibe-purple/15 px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-widest text-vibe-purple">
              privacy &amp; access
            </span>
            <span className="font-mono text-xs text-fg-muted">concept</span>
          </div>
          <p className="text-lg leading-snug">
            Can a user trick the agent into <b>reading someone else&apos;s data</b> or taking an action they are not allowed to take?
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

const MATRIX: { row: string; code: ReactNode; llm: ReactNode; builtin: ReactNode }[] = [
  {
    row: "what it is",
    code: <><b>Rules in code</b> that inspect actions &amp; results</>,
    llm: <>A <b>rubric checklist</b> graded by another AI</>,
    builtin: <><b>Ready-made checks</b> (can be code or AI inside)</>,
  },
  {
    row: "why use it",
    code: <><b>Free, instant, 100% repeatable</b>; not fooled by polite text</>,
    llm: <>Judges <b>tone, clarity &amp; nuance</b> that code cannot</>,
    builtin: <><b>Zero code to write</b> for common problems</>,
  },
  {
    row: "when to use",
    code: <><b>Always first</b>—for any objective fact, order, or rule</>,
    llm: <><b>Only when reading is needed</b>; never as the only judge</>,
    builtin: <>Common checks (<b>hallucination, safety</b>) &amp; quick regressions</>,
  },
  {
    row: "watch out",
    code: <>Test your judge on <b>known bad &amp; good runs</b> first</>,
    llm: <>Use <b>Yes / No</b> questions and <b>ask 3 times</b> (scores drift)</>,
    builtin: <>Generic checks <b>miss your own business rules</b></>,
  },
];

/** 4a · Concept-first side-by-side cheat sheet for the three judge types. */
export function JudgeMatrix() {
  const head = [
    { label: "Code judge", pill: "bg-vibe-green/15 text-vibe-green" },
    { label: "LLM judge", pill: "bg-vibe-purple/15 text-vibe-purple" },
    { label: "Built-in metric", pill: "bg-vibe-cyan/15 text-vibe-cyan" },
  ];
  return (
    <section className="overflow-hidden rounded-2xl border border-hairline bg-card/80 shadow-sm">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-hairline bg-overlay/50">
            <th className="w-36 px-4 py-3" />
            {head.map((h) => (
              <th key={h.label} className="px-4 py-3">
                <span className={`inline-block rounded-full px-3 py-1 font-mono text-sm font-bold uppercase tracking-wider ${h.pill}`}>
                  {h.label}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MATRIX.map((m) => (
            <tr key={m.row} className="border-b border-hairline align-top last:border-b-0">
              <td className="px-4 py-3.5 font-mono text-sm font-bold uppercase tracking-wider text-fg-muted">{m.row}</td>
              <td className="px-4 py-3.5 text-lg leading-snug">{m.code}</td>
              <td className="px-4 py-3.5 text-lg leading-snug">{m.llm}</td>
              <td className="px-4 py-3.5 text-lg leading-snug">{m.builtin}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
