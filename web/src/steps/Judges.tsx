import { useState } from "react";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { ErrorNote, Page, Pill, RecordedChip, RunButton } from "../components/lab";
import { GiftRun, Head, Learn } from "../components/gift";
import { CodeFirst, MultipleJudges, Reliability, RepeatJudge } from "./Step4Metrics";

/**
 * Part 04 · Judges.
 *   a  the three kinds of judge, and why code goes first
 *   b  write a code judge            c  write an LLM judge, then ask it three times
 *   d  several judges, one score     e  reliability: pass@k and pass^k
 */

const KINDS = [
  {
    icon: "code", color: "var(--vibe-green)", name: "Code judge", tag: "deterministic",
    reads: "the trajectory: which tool, which arguments, what order, what was bought",
    cost: "free · milliseconds · same answer every time",
    how: `# the shape of a code judge  (a real one: tests/eval/tool_use.py)
def evaluate(instance):            # one eval case + what the agent did
    for name, args in _calls(instance):
        if name == "search_catalog" and args.get("max_price"):
            return {"score": 1.0, "explanation": "filtered search"}
    return {"score": 0.0, "explanation": "no price filter"}`,
    wire: `custom_metrics:
  - name: tool_use
    custom_function_file: tool_use.py`,
  },
  {
    icon: "brain", color: "var(--vibe-purple)", name: "LLM judge", tag: "rubric",
    reads: "the reply, against a rubric you write: tone, helpfulness, does it explain the choice",
    cost: "tokens · a second or two · can change between runs",
    how: `# a rubric is a prompt  (real ones: tests/eval/rubrics.yaml)
prompt_template: |
  Shopper's request: {prompt}
  Assistant's reply: {response}
  Check ALL THREE: names the gift, says why it fits,
  warm and concise.
  Return JSON only: {"score": <1 or 0>, "explanation": "..."}`,
    wire: `custom_metrics:
  - name: gift_note
    prompt_template: | ...
    judge_model_sampling_count: 3   # ask 3 times`,
  },
  {
    icon: "magnifier", color: "var(--vibe-cyan)", name: "Built-in metric", tag: "ready made",
    reads: "common questions somebody already wrote a judge for",
    cost: "nothing to write: name it in the config",
    how: `# tests/eval/eval_config_l07_multiturn.yaml
metrics_to_run:
  - kept                        # ours, code
  - multi_turn_task_success     # built in, LLM

# others used in this repo:
#   hallucination · safety`,
    wire: `# adk web has its own built-ins too (page 2c):
#   tool_trajectory_avg_score
#   response_match_score`,
  },
];

function JudgeKinds() {
  const [open, setOpen] = useState(0);
  return (
    <section className="rounded-3xl border border-hairline bg-card/80 p-5 shadow-xl">
      <div className="grid gap-3 md:grid-cols-3">
        {KINDS.map((k, i) => (
          <motion.button key={k.name} onClick={() => setOpen(i)} whileHover={{ y: -4 }}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }}
            className="rounded-2xl border-2 px-5 py-4 text-left"
            style={{ borderColor: k.color, background: `color-mix(in srgb, ${k.color} ${open === i ? 16 : 5}%, transparent)` }}>
            <span className="flex items-center justify-between">
              <img src={`/icons/icon_${k.icon}.png`} alt="" className="h-14 w-14" />
              <span className="rounded-full px-3 py-1 font-mono text-sm font-bold" style={{ color: k.color, background: `color-mix(in srgb, ${k.color} 16%, transparent)` }}>{k.tag}</span>
            </span>
            <span className="mt-2 block font-display text-3xl" style={{ color: k.color }}>{k.name}</span>
            <span className="mt-2 block text-lg"><b>reads</b> <span className="text-fg-muted">{k.reads}</span></span>
            <span className="mt-1 block font-mono text-base text-fg-muted">{k.cost}</span>
          </motion.button>
        ))}
      </div>
      <motion.div key={open} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 grid gap-3 lg:grid-cols-[3fr_2fr]">
        <pre className="overflow-auto whitespace-pre-wrap rounded-2xl border border-hairline bg-overlay px-5 py-4 font-mono text-[0.95rem] leading-relaxed">
          <span className="text-fg-muted">how you write one</span>{"\n"}{KINDS[open].how}
        </pre>
        <pre className="overflow-auto whitespace-pre-wrap rounded-2xl border border-hairline bg-overlay px-5 py-4 font-mono text-[0.95rem] leading-relaxed">
          <span className="text-fg-muted">how you switch it on (eval config)</span>{"\n"}{KINDS[open].wire}
        </pre>
      </motion.div>
    </section>
  );
}

/** in → your function → out */
function Contract() {
  const box = "rounded-2xl border-2 px-5 py-4";
  return (
    <div className="flex flex-col items-stretch gap-3 text-xl lg:flex-row lg:items-center">
      <div className={`${box} flex-1 border-hairline bg-overlay`}>
        <p className="font-mono text-sm font-bold uppercase tracking-widest text-fg-muted">in · instance</p>
        <p className="mt-1">the request, <code className="font-mono text-vibe-cyan">lands</code> (gifts that would be kept), and the agent's trajectory</p>
      </div>
      <span className="text-center text-3xl text-fg-muted">→</span>
      <div className={`${box} flex-1 border-vibe-green bg-vibe-green/10`}>
        <p className="font-mono text-sm font-bold uppercase tracking-widest text-vibe-green">your function</p>
        <code className="mt-1 block font-mono">def evaluate(instance) -&gt; dict</code>
      </div>
      <span className="text-center text-3xl text-fg-muted">→</span>
      <div className={`${box} flex-1 border-hairline bg-overlay`}>
        <p className="font-mono text-sm font-bold uppercase tracking-widest text-fg-muted">out</p>
        <code className="mt-1 block font-mono">{'{"score": 1.0, "explanation": "..."}'}</code>
      </div>
    </div>
  );
}

/** Plain-English map of the 3 file roles in Section 4 so readers aren't lost in .py / .yaml / .json tabs. */
function FileRoleGuide() {
  const roles = [
    {
      num: "1 · INPUT DATA",
      color: "var(--vibe-blue)",
      files: "saved_trajectories.json · train8.json",
      does: "Frozen sample agent runs (tool calls + reply) so we can compare judges on the exact same input.",
    },
    {
      num: "2 · JUDGE LOGIC",
      color: "var(--vibe-green)",
      files: "tests/eval/*.py · rubrics.yaml",
      does: "The scoring rule itself: Python code (def evaluate(instance)) or an LLM rubric prompt.",
    },
    {
      num: "3 · EVAL CONFIG",
      color: "var(--vibe-purple)",
      files: "eval_config_*.yaml",
      does: "Wiring file: lists which judges to run together, sampling count, and pass/fail thresholds.",
    },
  ];
  return (
    <section className="grid gap-3 md:grid-cols-3">
      {roles.map((r) => (
        <div key={r.num} className="rounded-2xl border border-hairline bg-card/80 p-4">
          <p className="font-mono text-xs font-extrabold uppercase tracking-widest" style={{ color: r.color }}>{r.num}</p>
          <code className="mt-1 block font-mono text-sm font-bold text-fg">{r.files}</code>
          <p className="mt-1.5 text-sm text-fg-muted">{r.does}</p>
        </div>
      ))}
    </section>
  );
}

function WriteCodeJudge({ overview, onHolesChanged }: { overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  const [bad, setBad] = useState<EvalRunResult | null>(null);
  const [good, setGood] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState<"bad" | "good" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const people = overview.train8.map((r) => ({ name: r.recipient_name, avatar: r.avatar }));

  const test = async () => {
    setError(null);
    setBad(null);
    setGood(null);
    try {
      setBusy("bad");
      setBad(await api.runEval({ source: "variant", variant: "day_one", split: "train8", use_workshop_graders: true }));
      setBusy("good");
      setGood(await api.runEval({ source: "variant", variant: "cycle3_gift_history", split: "train8", use_workshop_graders: true }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const works = bad && good ? bad.kept_count === 0 && good.kept_count === good.total_cases : null;
  return (
    <Page>
      <Head kicker="Judges · 4b" hero="judges" color="var(--vibe-cyan)" title="Write a code judge"
        line="A judge is a function. A trajectory goes in; a score and a reason come out." />
      <Contract />
      <CodeHoleCard path="workshop/kept_grader.py" holeNames={["HOLE_L2_KEPT"]} title="Your judge · workshop/kept_grader.py"
        summary="One line is missing: when is a gift kept? Write it, or click “Fill it in for me”." accent="var(--vibe-green)" onChanged={onHolesChanged} />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Test my judge on a bad agent and a good agent" busy={busy !== null} onClick={test} />
        <RecordedChip of={good ?? bad} />
        {works !== null && <Pill ok={works}>{works ? "a ruler you can trust" : "this ruler is broken"}</Pill>}
      </div>
      <ErrorNote error={error} />
      {(bad || busy === "bad") && <GiftRun people={people} cases={bad?.cases} busy={busy === "bad"} label="test fixture: 2-tool starter (app/agent.py) · your judge should fail these" />}
      {(good || busy === "good") && <GiftRun people={people} cases={good?.cases} busy={busy === "good"} label="test fixture: 5-tool finished agent (app/agent.py) · your judge should pass these" />}
      <Learn tool="custom_function_file">Test a judge like any code: it must fail a bad agent and pass a good one.</Learn>
    </Page>
  );
}

type Rubric = Awaited<ReturnType<typeof api.gradeRubric>>;

function WriteLLMJudge({ onHolesChanged }: { onHolesChanged: (h: HoleState[]) => void }) {
  const [res, setRes] = useState<Rubric | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const test = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await api.gradeRubric());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <Head kicker="Judges · 4c" slide={19} hero="judges" color="var(--vibe-cyan)" title="Write an LLM judge"
        line="A rubric is a prompt. Ask yes-or-no questions with named criteria, then ask more than once." />
      <CodeHoleCard path="workshop/judge_config.yaml" holeNames={["HOLE_L5_JUDGE"]} title="Your rubric · workshop/judge_config.yaml"
        summary="The prompt_template is the judge. {prompt} is the request, {response} is the agent's reply." accent="var(--vibe-purple)" onChanged={onHolesChanged} />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Test my rubric on 3 gift notes" busy={busy} onClick={test} />
        <RecordedChip of={res as never} />
      </div>
      <ErrorNote error={error ?? (res && !res.hole_filled ? (res.message ?? "The rubric is not switched on yet.") : null)} />
      {res && res.results.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-3">
          {res.results.map((r, i) => {
            const agrees = r.expected === null || Number(r.rubric_score) === r.expected;
            return (
              <motion.div key={r.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }}
                className="space-y-3 rounded-3xl border-2 bg-card px-5 py-4" style={{ borderColor: agrees ? "var(--kept)" : "var(--returned)" }}>
                <p className="text-lg italic text-fg-muted">“{r.response}”</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill ok={Number(r.rubric_score) >= 1}>your rubric {r.rubric_score}</Pill>
                  {r.expected !== null && <span className="font-mono text-base text-fg-muted">a person would say {r.expected}</span>}
                </div>
                <p className="font-mono text-base">{r.rubric_explanation}</p>
              </motion.div>
            );
          })}
        </div>
      )}
      <h2 className="pt-4 text-3xl font-bold">Now ask the same judge three times</h2>
      <RepeatJudge />
      <Learn tool="judge_model_sampling_count: 3">An LLM judge is a model too. Yes/no rubrics agree with themselves far more often than a 0-to-1 scale.</Learn>
    </Page>
  );
}

export function Part4({ part, overview, onHolesChanged }: { part: string; overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  if (part === "b") return <WriteCodeJudge overview={overview} onHolesChanged={onHolesChanged} />;
  if (part === "c") return <WriteLLMJudge onHolesChanged={onHolesChanged} />;
  if (part === "d") {
    return (
      <Page>
        <Head kicker="Judges · 4d" slide={18} hero="judges" color="var(--vibe-cyan)" title="One trajectory, several judges, one score"
          line="Each judge is right about what it measures. The weights say what matters in your product." />
        <MultipleJudges />
      </Page>
    );
  }
  if (part === "e") {
    return (
      <Page>
        <Head kicker="Judges · 4e" slide={21} hero="judges" color="var(--vibe-cyan)" title="Can it do it, or can you count on it?"
          line="pass@k: at least one of k runs passes. pass^k: every run passes. A demo needs the first; a product needs the second." />
        <Reliability />
      </Page>
    );
  }
  return (
    <Page>
      <Head kicker="Judges · 4a" slide={20} hero="judges" color="var(--vibe-cyan)" title="Three kinds of judge"
        line="A judge takes one trajectory and returns a score and a reason. Click a kind to see how it is written." />
      <FileRoleGuide />
      <JudgeKinds />
      <h2 className="pt-4 text-3xl font-bold">Why code goes first: one bad order, three judges</h2>
      <CodeFirst />
      <Learn tool="tests/eval/*.py · rubrics.yaml">Use code for anything a program can check. Keep the LLM judge for what only reading can decide.</Learn>
    </Page>
  );
}
