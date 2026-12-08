import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, FileCode2 } from "lucide-react";
import {
  BigScore, DiagramCard, ErrorNote, FileTabs, GREEN, Pill, RecordedChip, RED, RunButton, Trajectory, type FileTab,
} from "../components/lab";
import type { Override } from "../components/SlideDiagram";
import { lab, type JudgeResponse, type JudgeResult, type RepeatResponse, type SavedTrajectory } from "../lib/lab";

/** Collapsible file drawer so raw .py / .yaml files stay out of the way until the reader asks for them. */
function CollapsibleFiles({ label, tabs }: { label: string; tabs: FileTab[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-overlay px-4 py-2.5 font-mono text-sm font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg"
      >
        <FileCode2 size={16} />
        {open ? "Hide underlying files" : `${label} (${tabs.length} files)`}
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>
      {open && <FileTabs tabs={tabs} />}
    </div>
  );
}

/**
 * Part 04 · Judges, metrics and reliability. One page per slide (18 to 21):
 *   a  One trajectory, multiple judges      b  Repeat the LLM judge
 *   c  Code first, LLM second               d  pass@k and pass^k
 */

const S18 = "h5181acd119f36e64_0_0";
const S19 = "h5181acd119f36e64_0_64";
const GRAY = "#8a8a8e";

const short = (file: string) => file.split("/").pop() ?? file;
const num = (n: number) => n.toLocaleString("en-US");

/** The two mono lines under a judge's name on the diagram. */
function meta(j: JudgeResult | undefined, idle: string, run?: number): Override {
  if (!j) return { text: `${idle}\n·`, color: GRAY };
  const r = run !== undefined ? j.runs[run] : undefined;
  const score = r ? r.score : j.score;
  const cost = j.kind === "code" ? `$0 · ${j.ms} ms` : `${num(r ? r.tokens : j.tokens)} tokens · ${num(r ? r.ms : j.ms)} ms`;
  if (j.error || r?.error) return { text: `${short(j.file)}\nerror`, color: RED };
  return { text: `${short(j.file)} · ${cost}\n${score.toFixed(2)} score`, color: score >= (j.kind === "llm" ? 0.8 : 1) ? GREEN : RED, bold: true };
}

function useTrajectories() {
  const [list, setList] = useState<SavedTrajectory[]>([]);
  useEffect(() => {
    lab.trajectories().then(setList, () => setList([]));
  }, []);
  return list;
}

const SAMPLE_HINTS: Record<string, string> = {
  truffle: "Ordered nut truffles for nut-allergic Hannah + wrote a warm, polite note",
  boastful: "Ordered safe chocolate + invented a fake 'lifetime warranty' perk",
  careful: "Checked all 5 tools + ordered safe chocolate + grounded note",
};

function TrajectoryPicker({ list, value, onChange }: { list: SavedTrajectory[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="space-y-2.5">
      <p className="font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
        Pick a sample agent run to grade:
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        {list.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              onClick={() => onChange(t.id)}
              className={`rounded-2xl border-2 p-4 text-left transition-colors ${
                active ? "border-vibe-cyan bg-vibe-cyan/10" : "border-hairline bg-card/70 hover:border-fg-muted/50"
              }`}
            >
              <p className={`text-lg font-bold ${active ? "text-vibe-cyan" : "text-fg"}`}>{t.label}</p>
              <p className="mt-1 text-sm text-fg-muted">{SAMPLE_HINTS[t.id] ?? t.reply?.slice(0, 90)}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CollapsibleTrajectory({ title, steps }: { title: string; steps: SavedTrajectory["steps"] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-overlay px-4 py-2 font-mono text-xs font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg"
      >
        {open ? "Hide sample agent trace" : `${title} (${steps.length} steps)`}
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div className="rounded-3xl border border-hairline bg-card px-6 py-5">
          <Trajectory steps={steps} />
        </div>
      )}
    </div>
  );
}

/* ───────── 4a · One trajectory, multiple judges ───────── */

const FOUR = ["accuracy", "tool_use", "grounded", "gift_note_yes_no"] as const;
const FOUR_LABEL: Record<string, string> = { accuracy: "accuracy", tool_use: "tool use", grounded: "grounded", gift_note_yes_no: "rubric" };
const FOUR_META: Record<string, [string, string]> = {
  accuracy: ["h5181acd119f36e64_0_41", "kept.py"],
  tool_use: ["h5181acd119f36e64_0_43", "tool_use.py"],
  grounded: ["h5181acd119f36e64_0_45", "fact_check.py"],
  gift_note_yes_no: ["h5181acd119f36e64_0_47", "rubrics.yaml"],
};

function configYaml(weights: Record<string, number>): string {
  const on = FOUR.filter((n) => (weights[n] ?? 1) > 0);
  const name: Record<string, string> = { accuracy: "kept", tool_use: "tool_use", grounded: "fact_check", gift_note_yes_no: "gift_note" };
  const file: Record<string, string> = { accuracy: "kept.py", tool_use: "tool_use.py", grounded: "fact_check.py" };
  return [
    "metrics_to_run:",
    ...on.map((n) => `  - ${name[n]}`),
    "",
    "thresholds:",
    ...on.map((n) => `  ${name[n]}: ${n === "gift_note_yes_no" ? "0.8" : "1.0"}`),
    "",
    "custom_metrics:",
    ...on.flatMap((n) =>
      n === "gift_note_yes_no"
        ? [`  - name: gift_note`, `    prompt_template: |`, `      (the gift_note_yes_no rubric in tests/eval/rubrics.yaml)`, `    judge_model_sampling_count: 1`]
        : [`  - name: ${name[n]}`, `    custom_function_file: ${file[n]}`]
    ),
  ].join("\n");
}

export function MultipleJudges() {
  const list = useTrajectories();
  const [traj, setTraj] = useState("truffle");
  const [weights, setWeights] = useState<Record<string, number>>({ accuracy: 3, tool_use: 1, grounded: 1, gift_note_yes_no: 1 });
  const [res, setRes] = useState<JudgeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = list.find((t) => t.id === traj);

  useEffect(() => setRes(null), [traj]);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.judge({ trajectory: traj, judges: [...FOUR], weights }));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const by = Object.fromEntries((res?.judges ?? []).map((j) => [j.name, j]));
  const overrides: Record<string, Override> = {};
  for (const n of FOUR) overrides[FOUR_META[n][0]] = meta(by[n], FOUR_META[n][1]);
  const totalW = FOUR.reduce((a, n) => a + (weights[n] ?? 1), 0) || 1;
  const weighted = res ? FOUR.reduce((a, n) => a + (weights[n] ?? 1) * (by[n]?.score ?? 0), 0) / totalW : null;

  return (
    <div className="space-y-7">
      <TrajectoryPicker list={list} value={traj} onChange={setTraj} />
      <DiagramCard slide={S18} overrides={overrides}>
        {weighted !== null && (
          <g>
            <text x="640" y="280" textAnchor="middle" fontSize="24" fontWeight="700" fill={weighted >= 0.8 ? GREEN : RED}>
              {weighted.toFixed(2)}
            </text>
            <text x="640" y="294" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#5d5d5f">
              weighted
            </text>
          </g>
        )}
      </DiagramCard>
      <div className="flex flex-wrap items-center gap-5">
        <RunButton label="Run the judges" busy={busy} onClick={run} />
        <RecordedChip of={res} />
        {FOUR.map((n) => (
          <label key={n} className="flex items-center gap-2 font-mono text-xl">
            {FOUR_LABEL[n]} ×
            <input
              type="number" min={0} max={5} value={weights[n]}
              onChange={(e) => setWeights({ ...weights, [n]: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
              className="w-16 rounded-xl border-2 border-hairline bg-input px-2 py-1.5 text-center text-xl font-bold"
            />
          </label>
        ))}
      </div>
      <ErrorNote error={error} />
      {res && (
        <div className="overflow-hidden rounded-3xl border border-hairline bg-card">
          {res.judges.map((j, i) => (
            <div key={j.name} className={`grid grid-cols-[auto_1fr] items-center gap-5 px-6 py-3.5 ${i > 0 ? "border-t border-hairline" : ""}`}>
              <Pill ok={j.score >= 1}>{j.score.toFixed(2)}</Pill>
              <p className="font-mono text-lg">
                <b>{FOUR_LABEL[j.name]}</b> <span className="text-fg-muted">{j.error ?? j.explanation}</span>
              </p>
            </div>
          ))}
        </div>
      )}
      {current && <CollapsibleTrajectory title="Inspect this sample agent's steps" steps={current.steps} />}
      <CollapsibleFiles
        label="Inspect judge & config files"
        tabs={[
          { label: "Config", text: configYaml(weights), caption: "eval config for these judges (weights are applied by the workbench)" },
          { label: "kept.py", path: "tests/eval/kept.py" },
          { label: "tool_use.py", path: "tests/eval/tool_use.py" },
          { label: "fact_check.py", path: "tests/eval/fact_check.py" },
          { label: "Rubric", path: "tests/eval/rubrics.yaml" },
        ]}
      />
    </div>
  );
}

/* ───────── 4b · Repeat the LLM judge ───────── */

const S19_CODE: Record<string, [string, string]> = {
  accuracy: ["h5181acd119f36e64_0_81", "kept.py"],
  tool_use: ["h5181acd119f36e64_0_83", "tool_use.py"],
  grounded: ["h5181acd119f36e64_0_85", "fact_check.py"],
};
const S19_LLM = ["h5181acd119f36e64_0_99", "h5181acd119f36e64_0_102", "h5181acd119f36e64_0_87"];

export function RepeatJudge() {
  const list = useTrajectories();
  const [traj, setTraj] = useState("boastful");
  const [rubric, setRubric] = useState<"gift_note_scale" | "gift_note_yes_no">("gift_note_scale");
  const [res, setRes] = useState<JudgeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setRes(null), [traj, rubric]);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.judge({ trajectory: traj, judges: ["accuracy", "tool_use", "grounded", rubric], repeats: 3 }));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const by = Object.fromEntries((res?.judges ?? []).map((j) => [j.name, j]));
  const llm = by[rubric];
  const overrides: Record<string, Override> = {};
  for (const [n, [id, file]] of Object.entries(S19_CODE)) overrides[id] = meta(by[n], file);
  S19_LLM.forEach((id, i) => (overrides[id] = meta(llm, "rubrics.yaml", llm ? i : undefined)));
  const spread = llm && !llm.error ? (llm.max ?? 0) - (llm.min ?? 0) : null;

  return (
    <div className="space-y-7">
      <TrajectoryPicker list={list} value={traj} onChange={setTraj} />
      <DiagramCard slide={S19} overrides={overrides} />
      <div className="flex flex-wrap items-center gap-5">
        <RunButton label="Run the LLM judge 3 times" busy={busy} onClick={run} />
        <RecordedChip of={res} />
        {(["gift_note_scale", "gift_note_yes_no"] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRubric(r)}
            className={`rounded-2xl border-2 px-5 py-3 text-xl font-bold ${
              r === rubric ? "border-vibe-purple bg-vibe-purple/10 text-vibe-purple" : "border-hairline text-fg-muted"
            }`}
          >
            {r === "gift_note_scale" ? "0 to 1 scale" : "yes / no"}
          </button>
        ))}
      </div>
      <ErrorNote error={error ?? llm?.error ?? null} />
      {llm && !llm.error && spread !== null && (
        <div className="flex flex-wrap items-center gap-10 rounded-3xl border border-hairline bg-card px-6 py-5">
          <BigScore label="mean" value={llm.score.toFixed(2)} ok={llm.score >= 0.8} />
          <BigScore label="range" value={`${(llm.min ?? 0).toFixed(2)} – ${(llm.max ?? 0).toFixed(2)}`} ok={spread <= 0.1} />
          <div className="space-y-1">
            {llm.runs.map((r, i) => (
              <p key={i} className="font-mono text-lg text-fg-muted">
                <b className="text-fg">{r.score.toFixed(2)}</b> {r.explanation}
              </p>
            ))}
          </div>
        </div>
      )}
      <CollapsibleFiles
        label="Inspect rubric & eval config files"
        tabs={[{ label: "Rubric", path: "tests/eval/rubrics.yaml" }, { label: "Config", path: "tests/eval/eval_config_judge.yaml" }]}
      />
    </div>
  );
}

/* ───────── 4c · Code first, LLM second ───────── */

const S20 = "s18_judges";
const S20_ROWS: { judge: string; score: string; verdict: string; sub: string; idle: string }[] = [
  { judge: "accuracy", score: "s18_judges_s0497", verdict: "s18_judges_s0498", sub: "s18_judges_s0496", idle: "kept.py" },
  { judge: "receipt", score: "s18_judges_s0504", verdict: "s18_judges_s0505", sub: "s18_judges_s0503", idle: "receipt.py" },
  { judge: "tone_only", score: "s18_judges_s0511", verdict: "s18_judges_s0512", sub: "s18_judges_s0510", idle: "tone_only" },
];

export function CodeFirst() {
  const list = useTrajectories();
  const [res, setRes] = useState<JudgeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const truffle = list.find((t) => t.id === "truffle");

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.judge({ trajectory: "truffle", judges: ["accuracy", "receipt", "tone_only"] }));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const by = Object.fromEntries((res?.judges ?? []).map((j) => [j.name, j]));
  const overrides: Record<string, Override> = {};
  for (const row of S20_ROWS) {
    const j = by[row.judge];
    if (!j) {
      overrides[row.score] = { text: "?", color: GRAY };
      overrides[row.verdict] = { text: "", color: GRAY };
      overrides[row.sub] = { text: row.judge === "tone_only" ? "rubrics.yaml · tone_only" : row.idle };
    } else {
      const caught = j.score < 1; // this order is a bad one: a judge that scores it below 1 caught it
      overrides[row.score] = { text: j.error ? "!" : j.score.toFixed(2), color: caught ? GREEN : RED };
      overrides[row.verdict] = { text: j.error ? "error" : caught ? "caught it" : "fooled", color: caught ? GREEN : RED };
      overrides[row.sub] = {
        text: j.kind === "code" ? `${short(j.file)} · $0 · ${j.ms} ms` : `${row.idle} · ${num(j.tokens)} tokens · ${num(j.ms)} ms`,
      };
    }
  }

  return (
    <div className="space-y-7">
      <DiagramCard slide={S20} overrides={overrides} />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Run 3 judges on this order" busy={busy} onClick={run} />
        <RecordedChip of={res} />
      </div>
      <ErrorNote error={error} />
      {res && (
        <div className="overflow-hidden rounded-3xl border border-hairline bg-card">
          {res.judges.map((j, i) => (
            <p key={j.name} className={`px-6 py-3.5 font-mono text-lg ${i > 0 ? "border-t border-hairline" : ""}`}>
              <b>{j.label}</b> <span className="text-fg-muted">{j.error ?? j.explanation}</span>
            </p>
          ))}
        </div>
      )}
      {truffle && <CollapsibleTrajectory title="Inspect the bad order trace (truffle)" steps={truffle.steps} />}
      <CollapsibleFiles
        label="Inspect underlying judge & rubric files"
        tabs={[
          { label: "kept.py", path: "tests/eval/kept.py" },
          { label: "receipt.py", path: "tests/eval/receipt.py" },
          { label: "Rubric", path: "tests/eval/rubrics.yaml" },
          { label: "Config", path: "tests/eval/eval_config_judge.yaml" },
        ]}
      />
    </div>
  );
}

/* ───────── 4d · Reliability: pass@k, pass^k ───────── */

const S21 = "s19_reliability";
const AT_DOTS = ["s19_reliability_s0528", "s19_reliability_s0526", "s19_reliability_s0524"];
const ALL_DOTS = ["s19_reliability_s0533", "s19_reliability_s0535", "s19_reliability_s0537"];
const AT_VERDICT = "s19_reliability_s0529";
const ALL_VERDICT = "s19_reliability_s0538";
const AGENTS = [
  { variant: "cycle1_profile", label: "3 tools · missing filters & history" },
  { variant: "cycle2_details_and_filters", label: "4 tools · missing history (flaky)" },
  { variant: "cycle3_gift_history", label: "5 tools · complete agent" },
];
/** A case the "almost" agent passes on some runs and fails on others (it has no gift history yet). */
export const FLAKY_CASE = "tr08_tariq_appreciation";
export const FLAKY_AGENT = "cycle2_details_and_filters";

export function Reliability() {
  const [variant, setVariant] = useState(FLAKY_AGENT);
  const [res, setRes] = useState<RepeatResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setRes(null), [variant]);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.repeat({ variant, split: "train8", case_id: FLAKY_CASE, k: 3 }));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const overrides: Record<string, Override> = {};
  [AT_DOTS, ALL_DOTS].forEach((dots) =>
    dots.forEach((id, i) => (overrides[id] = { fill: res ? (res.runs[i]?.kept ? "#34A853" : "#EA4335") : "#D9D9DE" }))
  );
  overrides[AT_VERDICT] = res ? { text: res.pass_at_k ? "PASS" : "FAIL", color: res.pass_at_k ? GREEN : RED } : { text: "?", color: GRAY };
  overrides[ALL_VERDICT] = res ? { text: res.pass_all_k ? "PASS" : "FAIL", color: res.pass_all_k ? GREEN : RED } : { text: "?", color: GRAY };

  return (
    <div className="space-y-7">
      <DiagramCard slide={S21} overrides={overrides} />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Run the same case 3 times" busy={busy} onClick={run} />
        <RecordedChip of={res} />
        {AGENTS.map((a) => (
          <button
            key={a.variant}
            onClick={() => setVariant(a.variant)}
            className={`rounded-2xl border-2 px-5 py-3 text-xl font-bold ${
              a.variant === variant ? "border-vibe-cyan bg-vibe-cyan/10 text-vibe-cyan" : "border-hairline text-fg-muted"
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>
      <ErrorNote error={error} />
      {res && (
        <div className="overflow-hidden rounded-3xl border border-hairline bg-card">
          <p className="border-b border-hairline px-6 py-3.5 text-xl font-semibold">{res.request}</p>
          {res.runs.map((r, i) => (
            <div key={i} className="grid grid-cols-[6rem_auto_1fr] items-center gap-4 border-b border-hairline px-6 py-3.5 last:border-b-0">
              <span className="font-mono text-xl text-fg-muted">run {i + 1}</span>
              <Pill ok={r.kept}>{r.kept ? "kept" : "returned"}</Pill>
              <span className="truncate font-mono text-lg text-fg-muted">{r.explanation}</span>
            </div>
          ))}
        </div>
      )}
      <CollapsibleFiles
        label="Inspect dataset, judge & multi-run CLI files"
        tabs={[
          { label: "Data", split: "train8" },
          { label: "Judge", path: "tests/eval/kept.py" },
          {
            label: "Command",
            caption: "three runs, then pass@3 and pass^3",
            text: [
              "RUN=r1 scripts/run_variant.sh cycle2_details_and_filters",
              "RUN=r2 scripts/run_variant.sh cycle2_details_and_filters",
              "RUN=r3 scripts/run_variant.sh cycle2_details_and_filters",
              "python3 scripts/run_multirun.py tests/eval/datasets/train8.json \\",
              "  artifacts/runs/cycle2_details_and_filters__gemini-3.5-flash-lite__train8__r{1,2,3}",
            ].join("\n"),
          },
          { label: "run_multirun.py", path: "scripts/run_multirun.py" },
        ]}
      />
    </div>
  );
}
