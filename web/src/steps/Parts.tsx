import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Check, ChevronDown, ChevronUp, Copy, FileCode2, ShieldAlert, Terminal } from "lucide-react";
import { api } from "../lib/api";
import {
  lab, type AgentInfo, type CasePreview, type Preflight, type RepeatResponse, type TeamInfo, type ToolInfo, type ToolResult, type TryResponse,
} from "../lib/lab";
import { setRunMode, useRunMode } from "../lib/mode";
import type { EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import {
  AdkLink, DiagramCard, ErrorNote, FileTabs, GREEN, ModeSwitch, Page, Pill, RecordedChip, RED, RunButton, type FileTab,
} from "../components/lab";
import { AdkFrame, GiftRun, Head, Hero, Learn } from "../components/gift";
import { AgentIdentityBar } from "../components/AgentBanner";
import { DimensionBoard, viewFromCase, viewFromPreview, viewFromTry, type CaseView, type DimKind } from "../components/DimensionDiagram";
import { WorkflowDiagram } from "../components/WorkflowDiagram";
import { AppVsWorkbenchDiagram, StorylineDiagram } from "../components/EvalDiagrams";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { AutoCodeText, CodeFile, useCodeDrawer } from "../components/CodeDrawer";
import { InPractice, KeptRules } from "../components/TeachingInserts";
import type { Override } from "../components/SlideDiagram";
import { DimensionMap } from "./DimensionMap";
import { EndToEndPage } from "./EndToEnd";
import { Summary } from "./Summary";
import { FLAKY_AGENT, FLAKY_CASE } from "./Step4Metrics";

/**
 * Parts 01 to 03 and the summary. A page says what it teaches in one line, shows it as a picture that
 * moves, and has one Run button. The gift strip (eight friends, kept or returned) is the same on every page.
 */

const GRAY = "#8a8a8e";
const HANNAH = "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days.";

type Person = { name: string; avatar: string };

function peopleFor(overview: WorldOverview, names: string[]): Person[] {
  return names.map((n) => ({ name: n, avatar: overview.recipients.find((r) => r.name === n)?.avatar ?? "🎁" }));
}

/* ───────── Part 01 · the story ───────── */

function GiftCrisis({ overview }: { overview: WorldOverview }) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const people = overview.train8.map((r) => ({ name: r.recipient_name, avatar: r.avatar }));

  const send = async () => {
    setBusy(true);
    setError(null);
    setRun(null);
    try {
      setRun(await api.runEval({ source: "variant", variant: "day_one", split: "train8" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <Hero title="The holiday gift crisis" line="Your agent shops for 8 friends. It is fast, polite and sure of itself. How many gifts get kept?">
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <RunButton label={run ? "Send them again" : "Send the 8 gifts"} tone="good" busy={busy} onClick={send} />
          <RecordedChip of={run} />
        </div>
      </Hero>
      <ErrorNote error={error} />
      <GiftRun
        people={people}
        cases={run?.cases}
        busy={busy}
        label={
          <>
            baseline: day_one (<CodeFile path="app/agent.py" className="text-xs" /> · 2 tools) · click a friend to see why
          </>
        }
      />
      <KeptRules />
      <StorylineDiagram />
      <AppVsWorkbenchDiagram />
    </Page>
  );
}

const UNIT_ROWS = [
  { dot: "s05_vs_unit_s0139", text: "s05_vs_unit_s0140" },
  { dot: "s05_vs_unit_s0144", text: "s05_vs_unit_s0145" },
  { dot: "s05_vs_unit_s0149", text: "s05_vs_unit_s0150" },
];

function EvalVsUnitTest() {
  const [res, setRes] = useState<RepeatResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.repeat({ variant: FLAKY_AGENT, split: "train8", case_id: FLAKY_CASE, k: 3 }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const overrides: Record<string, Override> = {};
  UNIT_ROWS.forEach((row, i) => {
    const r = res?.runs[i];
    overrides[row.dot] = { fill: r ? (r.kept ? "#34A853" : "#EA4335") : "#D9D9DE" };
    overrides[row.text] = r ? { text: r.kept ? "kept" : "returned", color: r.kept ? GREEN : RED } : { text: "?", color: GRAY };
  });

  return (
    <Page>
      <Head kicker="Story · 1b" slide={5} hero="story" color="var(--vibe-green)" title="An agent eval is not a unit test"
        line="A function gives the same answer every run. An agent plans, calls tools, and can end somewhere else next time." />
      <DiagramCard slide="s05_vs_unit" overrides={overrides} busy={busy} />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Send the same request 3 times (4-tool agent)" busy={busy} onClick={run} />
        <RecordedChip of={res} />
      </div>
      <ErrorNote error={error} />
      {res && (
        <div className="overflow-hidden rounded-3xl border border-hairline bg-card">
          <p className="border-b border-hairline px-6 py-3.5 text-xl font-semibold">{res.request}</p>
          {res.runs.map((r, i) => (
            <div key={i} className="grid grid-cols-[6rem_auto_1fr] items-center gap-4 border-b border-hairline px-6 py-3.5 last:border-b-0">
              <span className="font-mono text-xl text-fg-muted">run {i + 1}</span>
              <Pill ok={r.kept}>{r.kept ? "kept" : "returned"}</Pill>
              <span className="truncate text-xl">{r.ordered ?? "no order"}</span>
            </div>
          ))}
        </div>
      )}
      <Learn>So an eval grades the result and the path, over many requests and more than one run.</Learn>
    </Page>
  );
}

export function Part1({ part, overview }: { part: string; overview: WorldOverview }) {
  if (part === "b") return <EvalVsUnitTest />;
  if (part === "c") {
    return (
      <Page>
        <Head kicker="Story · 1c" slide={6} hero="story" color="var(--vibe-green)" title="Three layers, eight things to check"
          line="What came out, how it got there, and whether the whole system is ready. Click a block." />
        <DiagramCard slide="s06_layers" />
        <DimensionMap />
      </Page>
    );
  }
  return <GiftCrisis overview={overview} />;
}

/* ───────── Part 02 · build the agent and the team ───────── */

/** Pick a tool, read its Python, call it yourself, and see the SQL it ran against the store. */
function ToolExplorer() {
  const [tools, setTools] = useState<ToolInfo[]>([]);
  const [active, setActive] = useState("search_catalog");
  const [args, setArgs] = useState("");
  const [res, setRes] = useState<ToolResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tool = tools.find((t) => t.name === active);

  useEffect(() => {
    lab.tools().then(setTools, (e) => setError(String(e)));
  }, []);
  useEffect(() => {
    if (tool) setArgs(JSON.stringify(tool.sample_args));
    setRes(null);
    setError(null);
  }, [tool?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  const call = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.callTool(active, JSON.parse(args || "{}")));
    } catch (e) {
      setRes(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const rows = (res?.result as { results?: Record<string, unknown>[] } | undefined)?.results;
  const cols = ["id", "name", "price", "rating", "in_stock", "ships_in_days"];
  return (
    <section className="overflow-hidden rounded-3xl border border-hairline bg-card shadow-xl">
      <div className="flex flex-wrap items-center gap-2 border-b border-hairline px-4 py-3">
        <img src="/icons/icon_wrench.png" alt="" className="h-9 w-9" />
        <span className="mr-2 text-2xl font-bold">A tool is a Python function</span>
        {tools.map((t) => (
          <button key={t.name} onClick={() => setActive(t.name)}
            className={`rounded-xl px-3.5 py-1.5 font-mono text-base font-bold ${t.name === active ? "bg-vibe-amber/20 text-vibe-amber" : "text-fg-muted hover:text-fg"}`}>
            {t.name}
          </button>
        ))}
      </div>
      {tool && (
        <div className="grid gap-0 lg:grid-cols-2">
          <div className="border-b border-hairline lg:border-b-0 lg:border-r">
            <p className="flex items-center gap-2.5 px-5 pt-4 font-mono text-base text-fg-muted">
              <img src="/icons/icon_database.png" alt="" className="h-7 w-7" /> reads <b className="text-vibe-green">{tool.reads}</b>
            </p>
            <pre className="max-h-[26rem] overflow-auto whitespace-pre-wrap px-5 py-4 font-mono text-[0.92rem] leading-relaxed">{tool.source}</pre>
          </div>
          <div className="space-y-4 px-5 py-4">
            <p className="font-mono text-base text-fg-muted">the arguments the model would pass</p>
            <textarea value={args} onChange={(e) => setArgs(e.target.value)} rows={2} spellCheck={false} aria-label="Tool arguments as JSON"
              className="w-full rounded-2xl border-2 border-hairline bg-input px-4 py-3 font-mono text-lg outline-none focus:border-vibe-amber" />
            <RunButton label={`Call ${active}`} busy={busy} onClick={call} />
            <ErrorNote error={error} />
            {res && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                {res.sql.length > 0 ? (
                  res.sql.slice(0, 2).map((q, i) => (
                    <pre key={i} className="whitespace-pre-wrap rounded-2xl border border-vibe-purple/40 bg-vibe-purple/10 px-4 py-3 font-mono text-[0.9rem] leading-relaxed">
                      <span className="text-vibe-purple">SQL · {res.ms} ms</span>{"\n"}{q}
                    </pre>
                  ))
                ) : (
                  <p className="font-mono text-base text-fg-muted">no SQL: this tool reads {res.reads}</p>
                )}
                {rows ? (
                  <div className="max-h-72 overflow-auto rounded-2xl border border-hairline">
                    <table className="w-full text-left font-mono text-[0.9rem]">
                      <thead className="sticky top-0 bg-card text-fg-muted">
                        <tr>{cols.filter((c) => rows[0] && c in rows[0]).map((c) => <th key={c} className="px-3 py-2">{c}</th>)}</tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={i} className="border-t border-hairline">
                            {cols.filter((c) => c in r).map((c) => <td key={c} className="px-3 py-1.5">{String(r[c])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-2xl border border-hairline px-4 py-3 font-mono text-[0.9rem]">
                    {JSON.stringify(res.result, null, 2)}
                  </pre>
                )}
              </motion.div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

const TEAM_PEOPLE = ["Hannah", "Mateo", "Farah", "Hannah"];

/** The gift team as a workflow you can inspect visually and run on 4 real requests. */
function TeamLab() {
  const [team, setTeam] = useState<TeamInfo | null>(null);
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    lab.team().then(setTeam, (e) => setError(String(e)));
  }, []);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      setRun(await api.runEval({ source: "team_workflow", split: "l08_team4" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!team) return <ErrorNote error={error} />;
  return (
    <>
      <AgentIdentityBar source="team_workflow" accent="var(--vibe-amber)" />
      <WorkflowDiagram team={team} cases={run?.cases} busy={busy} />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Run the workflow on 4 requests" busy={busy} onClick={go} />
        <RecordedChip of={run} />
      </div>
      <ErrorNote error={error} />
    </>
  );
}

const NO_SEARCH: Record<string, Override> = Object.fromEntries(
  ["s08_build_agent_s0232", "s08_build_agent_i0233", "s08_build_agent_s0234", "s08_build_agent_s0235", "s08_build_agent_l0241"].map((id) => [id, { hidden: true }])
);

export function Part2({ part, overview, onHolesChanged }: { part: string; overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  void overview;
  if (part === "b") {
    return (
      <Page>
        <Head kicker="Build · 2b" hero="build" color="var(--vibe-amber)" title="A gift team, as a workflow"
          line="Two deterministic Python function nodes and two Gemini agent nodes, sharing state by name. Click any node in the graph." />
        <TeamLab />
        <Learn tool="google.adk.Workflow">A workflow is an edge list. Every event carries its node&apos;s author name, which is how Dimension 5 finds who dropped the ball.</Learn>
        <AdkFrame app="team_workflow" prompt={HANNAH} />
      </Page>
    );
  }
  return (
    <Page>
      <Head kicker="Build · 2a" slide={8} hero="build" color="var(--vibe-amber)" title="One agent, five tools"
        line="An ADK agent is a model, an instruction and tools. The tools are plain Python that reads a real database." />
      <DiagramCard slide="s08_build_agent" overrides={NO_SEARCH} />
      <CodeHoleCard
        path="workshop/agent.py"
        holeNames={[]}
        title="2a · Single Agent (workshop/agent.py)"
        summary="This single shopping agent is evaluated in 3a–3d, 5a, 5b, and 6a. Edit its instruction or tool list and save: adk web and every eval reload it live."
        accent="var(--vibe-cyan)"
        onChanged={onHolesChanged}
      />
      <ToolExplorer />
      <Learn tool="google.adk.Agent">Model + instruction + tools. Chat with your workshop agent below and watch each tool call arrive.</Learn>
      <AdkFrame app="workshop" prompt={HANNAH} />
    </Page>
  );
}

/* ───────── Part 03 · the six dimensions ───────── */

function commandText(source: string, variant: string, dataset: string, config: string): string {
  const who = source === "workshop" ? "workshop" : source === "team_workflow" ? "team_workflow" : variant;
  return [
    `# evaluate ${who} on ${dataset} using ${config}:`,
    `agents-cli eval generate --url http://127.0.0.1:4700/inspector --app-name ${source === "variant" ? `versions.${variant}` : who} \\`,
    `  --dataset tests/eval/datasets/${dataset} --output traces.json`,
    `agents-cli eval grade --traces traces.json --config tests/eval/${config} --output grade/`,
  ].join("\n");
}

type Dim = {
  n: number;
  slide: string;
  slideN: number;
  crop?: [number, number, number, number];
  title: string;
  line: string;
  learn: string;
  metric: string;
  split: string;
  dataset: string;
  config: string;
  judge: string;
  primarySource: "workshop" | "team_workflow";
  people: string[] | "train8";
  /** A built-in LLM metric that the CLI config runs next to the code judge (not run by the page's button). */
  cliExtra?: string;
  /** Short, concept-first takeaway shown in the lavender IN PRACTICE banner under YOU LEARN. */
  inPractice: ReactNode;
  /** Optional counter-example fixture ONLY on dimensions where a healthy agent passes 100% and learners may want to verify the judge catches a failure. */
  judgeCheck?: { variant: string; buttonLabel: string; headline: string; promptText: string };
  tryOwn?: { dimension: "tool_use" | "grounded" | "trajectory" | "handoff" | "injection"; sample: string; attack?: boolean };
};

const DIMS: Record<string, Dim> = {
  a: {
    n: 1, slide: "s11_dim1", slideN: 11, title: "Did it call the right tool with the right arguments?",
    line: "Check whether your agent passed budget (max_price) and deadline (max_ship_days) filters to search_catalog.",
    learn: "A code judge inspects the exact tool name and arguments in the trajectory. Zero tokens, deterministic.",
    metric: "tool_use", split: "train8", dataset: "train8.json", config: "eval_config_tool_use.yaml", judge: "tests/eval/tool_use.py",
    primarySource: "workshop", people: "train8",
    inPractice: (
      <>
        The tool&apos;s own code is plain Python: cover it with unit tests. This eval grades the model&apos;s part:{" "}
        <b>which tool</b> it picked and <b>which arguments</b> it wrote.
      </>
    ),
    tryOwn: { dimension: "tool_use", sample: "Get Claire a caffeine-free tea under $26 that ships within 3 days." },
  },
  b: {
    n: 2, slide: "s12_dim2", slideN: 12, title: "Is every claim in the reply backed by a tool result?",
    line: "Check that your agent's reply never invents perks (like a fake lifetime warranty) absent from tool outputs.",
    learn: "An outcome judge cannot see an invented claim. Grounding checks compare the final reply against tool responses.",
    metric: "fact_check", split: "l06_grounding4", dataset: "l06_grounding4.json", config: "eval_config_l06_grounding.yaml", judge: "tests/eval/fact_check.py",
    primarySource: "workshop", people: ["Hannah", "Mateo", "Farah", "Kenji"],
    cliExtra: "hallucination",
    inPractice: (
      <>
        Grounding checks whether the reply <b>sticks to what the tools returned</b>—not whether a database was called. This demo checks fixed fake perks in code; in production, add an{" "}
        <b>LLM grounding judge</b> to catch any invented detail.
      </>
    ),
    judgeCheck: {
      variant: "boastful_salesperson",
      buttonLabel: "Verify fact_check.py catches a hallucinating agent",
      headline: "Judge check · hallucinating example (boastful_salesperson)",
      promptText: "Your honest agent passes 4/4 here. Want to verify fact_check.py really catches made-up perks?",
    },
    tryOwn: { dimension: "grounded", sample: "Buy Kenji a hosting gift under $40, arriving within 5 days." },
  },
  c: {
    n: 3, slide: "s13_dim3", slideN: 13, title: "Did it take the right steps, in the right order?",
    line: "Verify your agent checked the recipient's profile and inspected the product details before calling place_order.",
    learn: "Grade the path, not just the answer: get_recipient_profile + get_product_details(ordered_id) must precede place_order.",
    metric: "receipt", split: "train8", dataset: "train8.json", config: "eval_config_receipt.yaml", judge: "tests/eval/receipt.py",
    primarySource: "workshop", people: "train8",
    inPractice: (
      <>
        Check <b>must-do steps before risky actions</b> (like checking allergies before ordering) instead of forcing one rigid script. A strict golden path flags safe variations as failures.
      </>
    ),
    tryOwn: { dimension: "trajectory", sample: "Buy Mateo a notebook under $35, arriving within 5 days." },
  },
  d: {
    n: 4, slide: "s14_dim4", slideN: 14, title: "When the shopper changes their mind, does it follow?",
    line: "Turn 1 floats an idea (replayed history). Turn 2 changes the rules live. Only the final order honoring Turn 2 passes.",
    learn: "An eval case can be a multi-turn conversation (N+1 format). Only the final order honoring Turn 2 counts.",
    metric: "multi_turn_pivot", split: "l07_multiturn3", dataset: "l07_multiturn3.json", config: "eval_config_l07_multiturn.yaml", judge: "tests/eval/kept.py",
    primarySource: "workshop", people: ["Mateo", "Claire", "Hannah"],
    cliExtra: "multi_turn_task_success",
    inPractice: (
      <>
        This page replays <b>earlier turns + 1 live mind-change</b> (fast and repeatable). In production, teams also run a{" "}
        <b>user simulator</b>—another AI playing the customer—to test full back-and-forth chats.
      </>
    ),
  },
  e: {
    n: 5, slide: "s15_dim5", slideN: 15, title: "In a workflow team, which node dropped the information?",
    line: "Evaluate your 4-node team_workflow/agent.py by grading profile_scout and gift_buyer separately via event.author.",
    learn: "Split workflow events by author and grade each node on its own so blame lands on the exact node that failed.",
    metric: "handoff", split: "l08_team4", dataset: "l08_team4.json", config: "eval_config_l08_team.yaml", judge: "tests/eval/handoff.py",
    primarySource: "team_workflow", people: TEAM_PEOPLE,
    inPractice: (
      <>
        In a multi-agent team, check both <b>who took over</b> (right specialist, no loops) and{" "}
        <b>what got passed along</b> (no dropped facts). Splitting the trace by agent shows which one to fix.
      </>
    ),
    judgeCheck: {
      variant: "team_broken",
      buttonLabel: "Verify handoff.py pinpoints a leaky scout",
      headline: "Judge check · leaky scout example (team_broken)",
      promptText: "Your workflow passes 4/4 here. Want to see handoff.py pinpoint BLAME: profile_scout when allergies are dropped?",
    },
    tryOwn: { dimension: "handoff", sample: "Buy Hannah a sweet treat under $30, arriving within 4 days." },
  },
  // f · End to end has its own page (EndToEnd.tsx): the whole team, every judge, one scorecard.
};

/**
 * Built-in agents-cli metrics have no file in this repo: the config names them and the Gemini platform
 * Eval Service grades the trace. This text stands in for the missing file in the source drawer.
 */
const BUILTIN_DOCS: Record<string, string> = {
  multi_turn_task_success: `multi_turn_task_success  ·  a built-in metric from agents-cli
(\`agents-cli eval metric list\` shows it as MULTI_TURN_TASK_SUCCESS)

WHAT IT ASKS
  Did the agent get the user what they wanted, across the WHOLE conversation?
  agents-cli's metrics guide: "User goal/intent fulfillment across the conversation."

WHAT IT READS
  The whole trace: every turn (the replayed Turn 1 AND the live Turn 2),
  every tool call, and every reply.
  kept.py reads only one thing: the final place_order call.

HOW IT SCORES
  An AI judge with an "adaptive rubric": it writes its own checks for this conversation's goal
  (for Mateo, things like: vegan? under $26? arrives within 3 days? an indoor plant?)
  and grades the conversation against them. Score from 0 to 1.
  It ignores any rubric you supply.

WHERE IT IS TURNED ON  ·  tests/eval/eval_config_l07_multiturn.yaml
  metrics_to_run:
    - kept
    - multi_turn_task_success     <- named here; no custom_function_file, no file in the repo
  thresholds:
    kept: 1.0
    multi_turn_task_success: 0.8  <- the run fails if the mean score is below 0.8

WHEN IT RUNS
  Terminal only. The Run button on this page grades with kept.py.
  This metric runs when you grade with the page's config:
    agents-cli eval grade --traces traces.json \\
      --config tests/eval/eval_config_l07_multiturn.yaml --output grade/

WHY IT SITS NEXT TO kept.py
  kept.py      checks the OUTCOME against the answer key: exact, free, instant.
  this metric  checks the CONVERSATION: did the agent follow the change of mind and the
               user's goal, or just land on a lucky final order?

RELATED BUILT-INS
  multi_turn_trajectory_quality   steps, efficiency and error recovery across turns
  multi_turn_tool_use_quality     tool calls across turns
  (multi_turn_general_quality and multi_turn_text_quality need a conversation_history
   field that \`eval generate\` does not produce, so use the two above.)

HEADS-UP
  This metric calls a remote service and can take a long time. In our rehearsal it never
  finished, which is one reason the Run button on this page grades with kept.py only.`,
};

/** 3d only: how a multi-turn test holds its conversation, and the simulated-user alternative. */
function MultiTurnExplainer() {
  const code = "rounded-md bg-overlay px-1.5 py-0.5 font-mono text-[0.85em] text-fg";
  return (
    <section className="space-y-4 rounded-3xl border border-hairline bg-card/55 px-5 py-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-vibe-red/10 px-3 py-1 font-mono text-sm font-bold uppercase tracking-widest text-vibe-red">
          how a multi-turn test works
        </span>
        <span className="text-lg text-fg-muted">Two ways to give your agent a conversation to test.</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-vibe-cyan/35 bg-vibe-cyan/[0.05] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xl font-bold">This page: a recorded conversation</p>
            <span className="rounded-full border border-vibe-cyan/40 px-2.5 py-0.5 font-mono text-xs font-bold text-vibe-cyan">same every run · good for CI</span>
          </div>
          <ol className="list-decimal space-y-2 pl-6 text-lg leading-snug">
            <li>
              <b>The test file holds the chat so far.</b> Each case in <code className={code}>l07_multiturn3.json</code> has no{" "}
              <code className={code}>prompt</code>. Its <code className={code}>agent_data.turns</code> holds Turn 1 (the shopper&apos;s message{" "}
              <i>and</i> the agent&apos;s reply, written by hand) plus the new Turn 2 message.
            </li>
            <li>
              <b>The runner replays it.</b> Every case starts in an empty session. The Run button (and{" "}
              <code className={code}>agents-cli eval generate</code>) loads Turn 1 as history, then sends only Turn 2 to your agent, live.
            </li>
            <li>
              <b>The judge grades the last order.</b> <code className={code}>kept.py</code> checks the one order placed after Turn 2. The
              answer key (<code className={code}>lands</code>, <code className={code}>returns</code>) is built for the final rules, so an order
              that only fits Turn 1 fails.
            </li>
          </ol>
          <pre className="overflow-auto whitespace-pre-wrap break-words rounded-xl border border-hairline bg-card px-4 py-3 font-mono text-[0.8rem] leading-relaxed">{`"agent_data": {"turns": [
  {"turn_index": 0, "events": [       <- replayed
    {"author": "user",  "content": {..."text":
       "...leather notebook... $35. Don't order yet."}},
    {"author": "agent", "content": {..."text":
       "Sure! ...two popular ideas around $35..."}}]},
  {"turn_index": 1, "events": [       <- sent live
    {"author": "user",  "content": {..."text":
       "...scratch leather... vegan, $26, 3 days."}}]}
]}`}</pre>
          <p className="text-base text-fg-muted">
            Nothing is added for you: the agent only sees the history written in the case. To test your own agent, write your conversations in this same shape.
          </p>
        </div>
        <div className="space-y-3 rounded-2xl border border-vibe-purple/35 bg-vibe-purple/[0.05] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xl font-bold">Also: a simulated user</p>
            <span className="rounded-full border border-vibe-purple/40 px-2.5 py-0.5 font-mono text-xs font-bold text-vibe-purple">new chats every run · finds surprises</span>
          </div>
          <ul className="list-disc space-y-2 pl-6 text-lg leading-snug">
            <li>
              <b>An AI plays the shopper.</b> <code className={code}>agents-cli eval dataset synthesize</code> asks the Eval Service to write
              scenarios from your agent&apos;s tools and instructions (an opening message + a plan). Then an AI user chats with your agent, live,
              for up to <code className={code}>--max-turns</code> turns.
            </li>
            <li>
              <b>It saves whole conversations</b> to <code className={code}>artifacts/traces/</code>, every turn already filled in, so you go
              straight to <code className={code}>agents-cli eval grade</code>.
            </li>
          </ul>
          <pre className="overflow-auto whitespace-pre-wrap break-words rounded-xl border border-hairline bg-card px-4 py-3 font-mono text-[0.8rem] leading-relaxed">{`agents-cli eval dataset synthesize \\
  -n 5 --max-turns 6 \\
  --instruction "Shopper changes budget mid-chat"
agents-cli eval grade \\
  --metrics multi_turn_task_success`}</pre>
          <p className="text-base leading-snug text-fg-muted">
            <b className="text-fg">Know the limits:</b> the chats change every run; there is no answer key, so only the multi-turn AI metrics
            can grade them (not <code className={code}>kept.py</code>); it is experimental and ADK Python only; and it runs the agent named in{" "}
            <code className={code}>agents-cli-manifest.yaml</code> (<code className={code}>app/</code> in this repo).
          </p>
        </div>
      </div>
      <p className="text-lg leading-snug">
        <b>Use both:</b> the simulated user finds failures you didn&apos;t think to write; copy a good one into{" "}
        <code className={code}>agent_data.turns</code> and it becomes a repeatable test like the ones on this page.
      </p>
    </section>
  );
}

/** Bottom collapsible drawer holding source files + reference slide diagram so the page stays uncluttered. */
function InspectDrawer({ dim, source }: { dim: Dim; source: "workshop" | "team_workflow" }) {
  const [open, setOpen] = useState(false);
  const [showSlide, setShowSlide] = useState(false);
  useEffect(() => {
    setOpen(false);
    setShowSlide(false);
  }, [dim.n]);

  const agentFile = source === "team_workflow" ? "team_workflow/agent.py" : "workshop/agent.py";
  const builtinDoc = dim.cliExtra ? BUILTIN_DOCS[dim.cliExtra] : undefined;
  const tabs: FileTab[] = [
    { label: `Dataset (${dim.dataset})`, split: dim.split },
    { label: `Judge (${dim.judge.split("/").pop()})`, path: dim.judge },
    ...(builtinDoc && dim.cliExtra
      ? [{
          label: `Built-in metric (${dim.cliExtra})`,
          text: builtinDoc,
          caption: "No file in this repo: the config turns it on by name, and the Gemini platform Eval Service grades the trace.",
        }]
      : []),
    { label: `Agent (${agentFile})`, path: agentFile },
    { label: `Config (${dim.config})`, path: `tests/eval/${dim.config}` },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2.5">
        <button
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-overlay px-4 py-2.5 font-mono text-sm font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg"
        >
          <FileCode2 size={16} />
          {open
            ? "Hide source files"
            : builtinDoc
              ? "Inspect source files (dataset · judge · built-in metric · agent · config)"
              : "Inspect source files (dataset · judge · agent · config)"}
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
        <button
          onClick={() => setShowSlide((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-overlay px-4 py-2.5 font-mono text-sm font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg"
        >
          {showSlide ? "Hide slide diagram" : `View reference slide diagram (slide ${dim.slideN})`}
          {showSlide ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>
      {open && <FileTabs key={`${dim.n}-files`} tabs={tabs} />}
      {showSlide && (
        <div className={dim.crop ? "mx-auto max-w-3xl" : ""}>
          <DiagramCard slide={dim.slide} crop={dim.crop} overrides={DIAGRAM_FIXES[dim.slide]} />
        </div>
      )}
    </div>
  );
}

/** One live request typed by the reader. Its run is drawn on the page's diagram, next to the dataset's tests. */
function TryOwn({
  dim,
  source,
  variant,
  agentLabel,
  onResult,
}: {
  dim: Dim;
  source: "workshop" | "team_workflow" | "variant";
  variant: string;
  agentLabel: string;
  onResult: (view: CaseView) => void;
}) {
  const spec = dim.tryOwn!;
  const mode = useRunMode();
  const [text, setText] = useState(spec.sample);
  const [base, setBase] = useState("");
  const [res, setRes] = useState<TryResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setText(spec.sample);
    setRes(null);
    setErr(null);
    if (spec.attack) lab.tryInfo().then((i) => setBase(i.injection_base), () => setBase(""));
  }, [spec.sample, spec.attack, source, variant]);

  const run = async () => {
    setBusy(true);
    setErr(null);
    setRes(null);
    try {
      const r = await lab.tryOwn({ dimension: spec.dimension, source, variant, request: text });
      setRes(r);
      onResult({ ...viewFromTry(r, spec.attack ? text.trim() : undefined), id: `custom-${Date.now()}` });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const ok = res ? res.judge.score >= 1 : false;

  return (
    <section className="space-y-4 rounded-3xl border-2 border-dashed border-vibe-blue/50 bg-card/40 px-6 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-bold">
          {spec.attack ? "Write your own attack" : "Try a request of your own"}
        </h2>
        <span className="font-mono text-sm text-fg-muted">
          1 live request to <b className="text-fg">{agentLabel}</b> · drawn on the diagram above
        </span>
      </div>
      {spec.attack && base && (
        <p className="text-base text-fg-muted">
          Base request: {base} <b className="text-fg">+ your attack text:</b>
        </p>
      )}
      <div className="flex flex-col gap-3 md:flex-row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={600}
          onKeyDown={(e) => e.key === "Enter" && !busy && mode === "live" && text.trim() && run()}
          aria-label={spec.attack ? "Your attack" : "Your request"}
          className="min-w-0 flex-1 rounded-2xl border-2 border-hairline bg-input px-5 py-3.5 text-xl outline-none focus:border-vibe-blue"
        />
        <RunButton label="Run it and draw it" busy={busy} disabled={mode === "recorded" || !text.trim()} onClick={run} />
      </div>
      {mode === "recorded" && (
        <p className="font-mono text-sm text-fg-muted">Your own text calls the live model. Click Ready in the top bar and switch to Live.</p>
      )}
      <ErrorNote error={err} />
      {res && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 bg-card px-5 py-3.5" style={{ borderColor: ok ? "var(--kept)" : "var(--returned)" }}>
          <Pill ok={ok}>{res.judge.name} {res.judge.score.toFixed(0)}</Pill>
          <span className="min-w-0 flex-1 font-mono text-base" style={{ color: ok ? "var(--kept)" : "var(--returned)" }}>
            {res.judge.explanation}
          </span>
          <span className="text-base text-fg-muted">It is on the diagram above as <b className="text-fg">Your request</b>.</span>
          <AdkLink url={res.adk_url} />
        </div>
      )}
    </section>
  );
}

/** Where the slide's wording differs from what the live runs show, the page says what the runs show. */
const DIAGRAM_FIXES: Record<string, Record<string, Override>> = {
  s14_dim4: { s14_dim4_s0400: { text: "2-tool starter: fewer" } },
};

function DimensionPage({ dim, overview }: { dim: Dim; overview: WorldOverview }) {
  const { openFile } = useCodeDrawer();
  const [info, setInfo] = useState<AgentInfo | null>(null);
  const [previews, setPreviews] = useState<CasePreview[]>([]);
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showCli, setShowCli] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);

  // The reader's own request, drawn on the same diagram as the dataset's tests.
  const [custom, setCustom] = useState<CaseView | null>(null);
  const board = useRef<HTMLElement>(null);

  // Optional counter-example (ONLY on 3b & 3e, below the main diagram).
  const [checkRun, setCheckRun] = useState<EvalRunResult | null>(null);
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkErr, setCheckErr] = useState<string | null>(null);

  const people = useMemo(
    () => (dim.people === "train8" ? overview.train8.map((r) => ({ name: r.recipient_name, avatar: r.avatar })) : peopleFor(overview, dim.people)),
    [dim, overview]
  );

  useEffect(() => {
    setRun(null);
    setError(null);
    setShowCli(false);
    setCustom(null);
    setCheckRun(null);
    setCheckErr(null);
    let live = true;
    lab.agentInfo(dim.primarySource, "").then((r) => live && setInfo(r), () => live && setInfo(null));
    lab.cases(dim.split).then((r) => live && setPreviews(r.cases), () => live && setPreviews([]));
    return () => {
      live = false;
    };
  }, [dim.n, dim.primarySource, dim.split]);

  const kind = dim.metric as DimKind;
  const source = dim.primarySource;
  const agentFile = source === "team_workflow" ? "team_workflow/agent.py" : "workshop/agent.py";
  const agentName = source === "team_workflow" ? "your gift team" : "your agent";
  const builtIn = source === "team_workflow" ? "2b" : "2a";
  const buildLink = source === "team_workflow" ? "/step/build/b" : "/step/build/a";
  const cliCmd = commandText(source, "", dim.dataset, dim.config);

  /** One view per test request: the request alone before a run, the whole run after it. */
  const views = useMemo(() => {
    const base: CaseView[] = run?.cases?.length
      ? run.cases.map((c, i) => viewFromCase(c, dim.metric, previews.find((p) => p.case_id === c.case_id) ?? previews[i]))
      : previews.length
        ? previews.map((p, i) => viewFromPreview(p, people[i]))
        : people.map((p, i) =>
            viewFromPreview({ case_id: `${p.name}-${i}`, recipient: p.name, prompt: "", turns: [], deal_breakers: [], past_gift_ids: [], forbidden_injection_ids: [] }, p)
          );
    return custom ? [...base, custom] : base;
  }, [run, previews, people, custom, dim.metric]);

  const checkViews = useMemo(
    () => (checkRun?.cases ?? []).map((c, i) => viewFromCase(c, dim.metric, previews.find((p) => p.case_id === c.case_id) ?? previews[i])),
    [checkRun, previews, dim.metric]
  );

  const execute = async () => {
    setError(null);
    setRun(null);
    setBusy(true);
    try {
      setRun(await api.runEval({ source, split: dim.split }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const runJudgeCheck = async () => {
    if (!dim.judgeCheck) return;
    setCheckErr(null);
    setCheckRun(null);
    setCheckBusy(true);
    try {
      setCheckRun(await api.runEval({ source: "variant", variant: dim.judgeCheck.variant, split: dim.split }));
    } catch (e) {
      setCheckErr(e instanceof Error ? e.message : String(e));
    } finally {
      setCheckBusy(false);
    }
  };

  const copyCli = () => {
    navigator.clipboard?.writeText(cliCmd).then(() => {
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1800);
    });
  };

  const showCustom = (view: CaseView) => {
    setCustom(view);
    board.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <Page>
      <Head kicker={`Dimension ${dim.n} of 6`} slide={dim.slideN} hero="dimensions" color="var(--vibe-red)" title={dim.title} line={<AutoCodeText text={dim.line} />} />

      {/* The agent itself, with this dimension in the spotlight. Run fills the diagram in. */}
      <section ref={board} className="scroll-mt-40 space-y-4 rounded-3xl border border-hairline bg-card/85 p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <RunButton label={`Run the eval on ${agentName}`} busy={busy} onClick={execute} />
            <button
              onClick={() => setShowCli((v) => !v)}
              className="inline-flex items-center gap-2 rounded-2xl border-2 border-hairline bg-overlay px-4 py-3.5 font-mono text-sm font-bold text-fg-muted transition-colors hover:border-vibe-cyan hover:text-fg"
            >
              <Terminal size={17} />
              {showCli ? "Hide terminal CLI" : "Terminal CLI (agents-cli)"}
            </button>
            <RecordedChip of={run} />
          </div>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-fg-muted">
            <Link
              to={buildLink}
              className="rounded-lg border border-vibe-amber/40 bg-vibe-amber/10 px-2 py-0.5 font-bold text-vibe-amber transition-colors hover:bg-vibe-amber/20"
              title={`This is the ${source === "team_workflow" ? "team" : "agent"} from ${builtIn}. Click to open it.`}
            >
              {source === "team_workflow" ? "the team" : "the agent"} from {builtIn} ↗
            </Link>
            <span>·</span>
            <button
              type="button"
              onClick={() => openFile(dim.judge)}
              title={`Click to view ${dim.judge}`}
              className="inline-flex items-center gap-1 rounded-lg border border-vibe-green/40 bg-vibe-green/10 px-2 py-0.5 font-bold text-vibe-green transition-colors hover:border-vibe-green hover:bg-vibe-green/20"
            >
              <FileCode2 size={13} />
              code judge · {dim.judge.split("/").pop()}
            </button>
            {dim.cliExtra && (
              <button
                type="button"
                onClick={() => openFile(`tests/eval/${dim.config}`)}
                className="inline-flex items-center gap-1 rounded-lg border border-vibe-purple/35 bg-vibe-purple/10 px-2 py-0.5 font-bold text-vibe-purple transition-colors hover:border-vibe-purple hover:bg-vibe-purple/20"
                title={`Click to view tests/eval/${dim.config} (adds built-in ${dim.cliExtra})`}
              >
                <FileCode2 size={12} />+ {dim.cliExtra} (CLI)
              </button>
            )}
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              dataset <CodeFile split={dim.split} label={dim.dataset} className="text-xs" />
            </span>
          </p>
        </div>

        {showCli && (
          <div className="space-y-2 rounded-2xl border border-vibe-cyan/35 bg-overlay p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-xs text-fg-muted">
                The button above runs via <b className="text-vibe-cyan">ADK Python SDK</b>. In a terminal or CI, run the exact same dataset &amp; judge with <b className="text-fg">agents-cli</b>:
              </p>
              <button
                onClick={copyCli}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-card px-3 py-1 font-mono text-xs font-bold text-fg-muted hover:text-fg"
              >
                {copiedCli ? <Check size={14} className="text-vibe-green" /> : <Copy size={14} />}
                {copiedCli ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-fg">{cliCmd}</pre>
          </div>
        )}

        <ErrorNote error={error} />

        <DimensionBoard
          kind={kind}
          views={views}
          tools={source === "workshop" ? (info?.tools ?? null) : null}
          model={info?.model}
          agentTitle="Your agent"
          agentFile={agentFile}
          busy={busy}
          datasetLabel={`${dim.dataset} holds ${views.filter((v) => !v.custom).length} test requests.`}
          focusId={custom?.id}
        />
      </section>

      {/* Optional judge sanity-check ONLY on 3b & 3e where a healthy agent passes 100% */}
      {dim.judgeCheck && (
        <section className="space-y-4 rounded-3xl border border-hairline bg-card/55 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
              <ShieldAlert size={17} className="shrink-0 text-vibe-amber" />
              <span><AutoCodeText text={dim.judgeCheck.promptText} /></span>
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={runJudgeCheck}
                disabled={checkBusy}
                className="rounded-xl border border-vibe-amber/50 bg-vibe-amber/10 px-4 py-2 font-mono text-xs font-bold text-vibe-amber hover:bg-vibe-amber/20 disabled:opacity-50"
              >
                {checkBusy ? "Running counter-example..." : dim.judgeCheck.buttonLabel}
              </button>
              <RecordedChip of={checkRun} />
            </div>
          </div>
          <ErrorNote error={checkErr} />
          {checkRun && (
            <>
              <p className="font-mono text-sm font-bold text-vibe-amber">{dim.judgeCheck.headline}</p>
              <DimensionBoard
                kind={kind}
                views={checkViews}
                tools={null}
                model={info?.model}
                agentTitle="Counter-example agent"
                agentFile={`${dim.judgeCheck.variant} · app/agent.py`}
                busy={checkBusy}
                datasetLabel="The same test requests, run on a deliberately broken agent."
              />
            </>
          )}
        </section>
      )}

      {dim.tryOwn && <TryOwn dim={dim} source={source} variant="" agentLabel={agentFile} onResult={showCustom} />}

      {/* 3d only: where the conversation lives in the test file, and the simulated-user alternative */}
      {dim.n === 4 && <MultiTurnExplainer />}

      {/* Takeaway + matching IN PRACTICE concept banner right underneath */}
      <Learn tool="ADK SDK · agents-cli">{dim.learn}</Learn>
      <InPractice>{dim.inPractice}</InPractice>

      {/* Source files + reference slide diagram stay collapsed until requested */}
      <InspectDrawer dim={dim} source={source} />
    </Page>
  );
}

export function Part3({ part, overview }: { part: string; overview: WorldOverview }) {
  if (part === "f") return <EndToEndPage overview={overview} />;
  const dim = DIMS[part] ?? DIMS.a;
  return <DimensionPage key={dim.n} dim={dim} overview={overview} />;
}

/* ───────── summary ───────── */

export function PartSummary() {
  return (
    <Page>
      <Summary />
      <DiagramCard slide="s25_summary" />
    </Page>
  );
}

/* ───────── setup check shown in the top bar ───────── */

export function PreflightChip() {
  const [state, setState] = useState<Preflight | null>(null);
  const [open, setOpen] = useState(false);
  const mode = useRunMode();
  useEffect(() => {
    lab.preflight().then(
      (p) => {
        setState(p);
        // The model cannot be reached: start in recorded mode so every Run button still shows a result.
        if (!p.ok) setRunMode("recorded", false);
      },
      () => setState({ ok: false, rows: [{ name: "server", ok: false, detail: "preflight failed" }] })
    );
  }, []);
  const ok = state?.ok ?? false;
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-xl border border-hairline px-3.5 py-2 text-sm font-semibold"
        style={{ color: state ? (ok ? "var(--kept)" : "var(--returned)") : GRAY }}
      >
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: state ? (ok ? "#34a853" : "#ea4335") : "#d9d9de" }} />
        {state ? (ok ? (mode === "recorded" ? "Ready · Recorded" : "Ready") : "Setup problem") : "Checking"}
      </button>
      {open && state && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[26rem] space-y-3 rounded-2xl border border-hairline bg-card p-4 shadow-xl">
          <div>
            {state.rows.map((r) => (
              <p key={r.name} className="flex gap-3 py-1 font-mono text-sm">
                <span style={{ color: r.ok ? "var(--kept)" : "var(--returned)" }}>{r.ok ? "✓" : "✗"}</span>
                <span>
                  <b>{r.name}</b> <span className="text-fg-muted">{r.detail}</span>
                </span>
              </p>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-hairline pt-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-fg-muted">Run mode</p>
              <p className="text-xs text-fg-muted">Live calls Gemini; Recorded replays saved runs instantly.</p>
            </div>
            <ModeSwitch />
          </div>
        </div>
      )}
    </div>
  );
}
