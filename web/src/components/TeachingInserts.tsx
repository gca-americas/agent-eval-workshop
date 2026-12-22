import { type ReactNode } from "react";
import { CodeFile } from "./CodeDrawer";

/**
 * Concept-first teaching inserts matching the Workbench's pill-banner style:
 *   InPractice     single-row soft-purple banner (sibling of `Learn`) for 1-2 line plain-English takeaways
 *   KeptRules      1a · the 6 rules that decide kept vs returned (no AI guesswork, multiple valid gifts)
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
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="rounded-full bg-vibe-green/15 px-3 py-1 font-mono text-sm font-bold uppercase tracking-widest text-vibe-green">
            how kept is judged
          </span>
          <span className="text-xl leading-snug">
            Every gift is checked against <b>6 store rules</b> (no AI guessing):
          </span>
        </div>
        <CodeFile path="giftshop/world.py" label="giftshop/world.py" className="text-xs" />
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
