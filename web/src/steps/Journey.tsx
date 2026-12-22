import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, type MotionProps } from "framer-motion";
import { CheckCircle2, Circle, Code2, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import type { EvalCaseResult, EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { AgentIdentityBar } from "../components/AgentBanner";
import { CodeFile } from "../components/CodeDrawer";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { DiagramCard, ErrorNote, Page, RecordedChip, RunButton } from "../components/lab";
import { GiftRun, Head, Learn } from "../components/gift";
import { SelfHealWorkflowLab } from "../components/SelfHealWorkflow";
import type { Override } from "../components/SlideDiagram";
import { InPractice } from "../components/TeachingInserts";

/**
 * Parts 05 and 06: hill-climbing your workshop/agent.py with 3 explicit fixes, the sealed exam,
 * the release gate, and end-to-end self-healing from live production returns.
 */

const KEPT = "var(--kept)";
const RETURNED = "var(--returned)";

/**
 * How much of an SVG path is drawn, 0 to 1, for framer-motion's `initial` and `animate`.
 * framer-motion animates `pathLength` as a number. csstype 3.2 added a CSS property of the same
 * name typed as a string, and the two types cannot both hold, so with that version `tsc` rejects
 * the plain object. The value is the same at run time under every version.
 */
const drawnFrom = (pathLength: number) => ({ pathLength }) as unknown as MotionProps["initial"];
const drawnTo = (pathLength: number) => ({ pathLength }) as unknown as MotionProps["animate"];

function trainPeople(overview: WorldOverview, split: "train8" | "holdout8" = "train8") {
  return overview[split].map((r) => ({ name: r.recipient_name, avatar: r.avatar }));
}

function isFilled(holes: HoleState[], name: string): boolean {
  return holes.some((h) => h.name === name && h.state === "filled");
}

function Verdict({ ok, title, sub }: { ok: boolean; title: string; sub: ReactNode }) {
  return (
    <motion.div
      initial={{ scale: 0.94, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-4 px-7 py-5"
      style={{ borderColor: ok ? KEPT : RETURNED, background: `color-mix(in srgb, ${ok ? KEPT : RETURNED} 10%, transparent)` }}
    >
      <div>
        <p className="font-display text-4xl" style={{ color: ok ? KEPT : RETURNED }}>{title}</p>
        <p className="mt-1 font-mono text-lg text-fg-muted">{sub}</p>
      </div>
      <span className="text-6xl">{ok ? "🚀" : "⛔"}</span>
    </motion.div>
  );
}

/* ───────── 5a · the climb ───────── */

const FIXES = [
  {
    n: 1,
    hole: "HOLE_L12_CYCLE1_PROFILE",
    name: "Address book",
    fixesBucket: "allergy & deal-breaker returns",
    gives: "lets the agent look up who the gift is for and what they avoid",
    diff: "+ get_recipient_profile",
  },
  {
    n: 2,
    hole: "HOLE_L12_CYCLE2_DETAILS_FILTERS",
    name: "Filtered search + product details",
    fixesBucket: "budget, deadline, stock & ingredient returns",
    gives: "replaces basic search with price/ship filters + ingredient inspection",
    diff: "- search_catalog_basic\n+ search_catalog\n+ get_product_details",
  },
  {
    n: 3,
    hole: "HOLE_L12_CYCLE3_HISTORY",
    name: "Gift history",
    fixesBucket: "repeat-gift returns",
    gives: "lets the agent see past gifts so it never sends a duplicate",
    diff: "+ get_gift_history",
  },
] as const;

const CLIMB_HOLES = FIXES.map((f) => f.hole);
const STAGES = ["start (2 tools)", "fix 1 (3 tools)", "fix 2 (4 tools)", "fix 3 (5 tools)"];

function buckets(cases: EvalCaseResult[]) {
  const b = { "allergy or deal-breaker": 0, "budget, shipping or stock": 0, "repeat gift": 0, other: 0 };
  for (const c of cases) {
    if ((c.kept.score ?? 0) >= 1) continue;
    const why = (c.kept.explanation || "").toLowerCase();
    if (why.includes("avoids") || why.includes("contains")) b["allergy or deal-breaker"] += 1;
    else if (why.includes("already received") || why.includes("previously")) b["repeat gift"] += 1;
    else if (why.includes("exceeds") || why.includes("ships in") || why.includes("out of stock")) b["budget, shipping or stock"] += 1;
    else b.other += 1;
  }
  return Object.entries(b).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]);
}

/** The mountain: each measurement is a point; the robot climbs to the latest one. */
function Mountain({ runs, busy }: { runs: (EvalRunResult | null)[]; busy: boolean }) {
  const X = [110, 300, 490, 680];
  const y = (kept: number) => 300 - (kept / 8) * 190;
  const pts = runs
    .map((r, i) => (r ? { x: X[i], y: y(r.kept_count), kept: r.kept_count } : null))
    .filter(Boolean) as { x: number; y: number; kept: number }[];
  const at = pts[pts.length - 1] ?? { x: 60, y: 300, kept: 0 };
  return (
    <svg viewBox="0 0 800 360" className="block h-auto w-full" role="img" aria-label="Gifts kept out of 8 after each fix">
      <defs>
        <linearGradient id="mt-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--vibe-green)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--vibe-green)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 2, 4, 6, 8].map((k) => (
        <g key={k}>
          <line x1="70" x2="760" y1={y(k)} y2={y(k)} stroke="var(--hairline)" />
          <text x="56" y={y(k) + 5} textAnchor="end" fontSize="14" fill="var(--fg-muted)" fontFamily="var(--font-mono)">{k}</text>
        </g>
      ))}
      <path d={`M${X[0]} ${y(0)} L${X[3]} ${y(8)}`} stroke="var(--fg-muted)" strokeDasharray="4 7" strokeOpacity="0.5" fill="none" />
      {pts.length > 1 && (
        <>
          <path d={`M${pts[0].x} 300 ${pts.map((p) => `L${p.x} ${p.y}`).join(" ")} L${at.x} 300 Z`} fill="url(#mt-fill)" />
          <motion.path
            key={pts.length}
            d={`M${pts.map((p) => `${p.x} ${p.y}`).join(" L")}`}
            fill="none"
            stroke="var(--vibe-green)"
            strokeWidth="5"
            strokeLinecap="round"
            initial={drawnFrom((pts.length - 2) / Math.max(1, pts.length - 1))}
            animate={drawnTo(1)}
            transition={{ duration: 0.9 }}
          />
        </>
      )}
      {pts.map((p, i) => (
        <motion.g key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ transformOrigin: `${p.x}px ${p.y}px` }}>
          <circle cx={p.x} cy={p.y} r="9" fill="var(--card)" stroke="var(--vibe-green)" strokeWidth="4" />
          <text x={p.x - 42} y={p.y - 14} textAnchor="end" fontSize="28" fontWeight="800" fill="var(--fg)" fontFamily="var(--font-display)">
            {p.kept} / 8
          </text>
        </motion.g>
      ))}
      {STAGES.map((s, i) => (
        <text key={s} x={X[i]} y="340" textAnchor="middle" fontSize="14" fontFamily="var(--font-mono)" fill={runs[i] ? "var(--fg)" : "var(--fg-muted)"}>
          {s}
        </text>
      ))}
      <image href="/icons/icon_flag.png" x={X[3] + 26} y={y(8) - 52} width="46" height="46" />
      <g style={{ transform: `translate(${at.x - 23}px, ${at.y - 44}px)`, transition: "transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)" }}>
        <image href="/icons/icon_robot.png" width="46" height="46" className={busy ? "sd-float sd-busy" : "sd-float"} />
      </g>
    </svg>
  );
}

/** The four rules of the climb, each pointing at the part of this page that shows it. */
const CLIMB_RULES = [
  {
    n: 1,
    title: "Tools and context first",
    text: "Before you touch the prompt, ask what the agent can't see or can't do. All 3 fixes here add a tool. The prompt never changes.",
    where: "↓ the 3 fixes",
  },
  {
    n: 2,
    title: "Bucket the failures",
    text: "Don't guess from one trace. Group why the gifts came back, then fix the biggest group first.",
    where: "↓ error analysis after each run",
  },
  {
    n: 3,
    title: "One fix per cycle",
    text: "Change three things and the score goes up: which one helped? It goes down: which one do you roll back? One fix, then measure.",
    where: "↓ one button press = one fix + one measurement",
  },
  {
    n: 4,
    title: "Tune on train, test on holdout",
    text: "Climb on the 8 train requests only. The 8 holdout requests stay sealed until the final exam, so they can tell you if the fixes really work.",
    where: "→ 5b · The final exam",
  },
] as const;

function ClimbRules({ active }: { active: number | null }) {
  return (
    <section className="space-y-2.5">
      <p className="font-mono text-sm font-bold uppercase tracking-widest text-vibe-blue">Four rules of hill-climbing</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {CLIMB_RULES.map((r) => {
          const on = active === r.n;
          return (
            <div
              key={r.n}
              className="flex flex-col gap-1.5 rounded-2xl border-2 bg-card/85 px-4 py-3 transition-colors"
              style={{
                borderColor: on ? "var(--vibe-blue)" : "var(--hairline)",
                background: on ? "color-mix(in srgb, var(--vibe-blue) 8%, var(--card))" : undefined,
              }}
            >
              <p className="flex items-baseline gap-2 text-lg font-bold leading-snug">
                <span className="font-display text-2xl text-vibe-blue">{r.n}</span>
                {r.title}
              </p>
              <p className="text-sm leading-snug text-fg-muted">{r.text}</p>
              {r.n === 4 ? (
                <Link to="/step/hill-climb/b" className="mt-auto pt-1 font-mono text-xs font-bold text-vibe-blue hover:underline">
                  {r.where}
                </Link>
              ) : (
                <p className="mt-auto pt-1 font-mono text-xs text-fg-muted">{r.where}</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Always-visible 3-fix roadmap so attendees always know what each fix in workshop/agent.py actually changes. */
function FixRoadmap({
  holes,
  nextIndex,
}: {
  holes: HoleState[];
  nextIndex: number;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-sm font-bold uppercase tracking-widest text-vibe-blue">
          The 3 fixes in workshop/agent.py · one capability per cycle
        </p>
        <span className="font-mono text-sm text-fg-muted">
          {FIXES.filter((f) => isFilled(holes, f.hole)).length} / 3 active in your file right now
        </span>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {FIXES.map((f, i) => {
          const on = isFilled(holes, f.hole);
          const isNext = nextIndex === i;
          return (
            <div
              key={f.hole}
              className="flex flex-col justify-between rounded-2xl border-2 bg-card/85 p-4 transition-all"
              style={{
                borderColor: on ? KEPT : isNext ? "var(--vibe-blue)" : "var(--hairline)",
                background: isNext && !on ? "color-mix(in srgb, var(--vibe-blue) 8%, var(--card))" : undefined,
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">Fix {f.n}</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold"
                    style={{
                      color: on ? KEPT : isNext ? "var(--vibe-blue)" : "var(--fg-muted)",
                      background: on
                        ? "color-mix(in srgb, var(--kept) 14%, transparent)"
                        : isNext
                          ? "color-mix(in srgb, var(--vibe-blue) 14%, transparent)"
                          : "var(--overlay)",
                    }}
                  >
                    {on ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                    {on ? "ON" : isNext ? "NEXT" : "OFF"}
                  </span>
                </div>
                <p className="mt-1.5 text-xl font-bold text-fg">{f.name}</p>
                <p className="mt-1 text-sm text-fg-muted">{f.gives}</p>
                <p className="mt-2 font-mono text-xs text-vibe-amber">Targets: {f.fixesBucket}</p>
              </div>
              <pre className="mt-3 rounded-xl bg-overlay px-3 py-2 font-mono text-xs leading-relaxed">
                {f.diff.split("\n").map((l, li) => (
                  <span key={li} style={{ color: l.startsWith("+") ? KEPT : RETURNED }}>
                    {l}
                    {"\n"}
                  </span>
                ))}
              </pre>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Climb({
  overview,
  holes,
  onHolesChanged,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [runs, setRuns] = useState<(EvalRunResult | null)[]>([null, null, null, null]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [agentKey, setAgentKey] = useState(0);

  const done = runs.filter(Boolean).length;
  const latest = done ? runs[done - 1] : null;
  const next = done >= 1 && done <= 3 ? FIXES[done - 1] : null;

  const step = async () => {
    setBusy(true);
    setError(null);
    try {
      if (done === 0 || done === 4) {
        onHolesChanged((await api.resetHoles([...CLIMB_HOLES])).holes);
        setAgentKey((k) => k + 1);
        const r = await api.runEval({ source: "workshop", split: "train8" });
        setRuns([r, null, null, null]);
      } else {
        onHolesChanged((await api.fillHoles([FIXES[done - 1].hole])).holes);
        setAgentKey((k) => k + 1);
        const r = await api.runEval({ source: "workshop", split: "train8" });
        setRuns((prev) => prev.map((x, i) => (i === done ? r : x)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const label =
    done === 0
      ? "Step 0 · Measure starting agent (0 fixes)"
      : done === 4
        ? "Climb again from 0 fixes"
        : `Apply Fix ${done} (${FIXES[done - 1].name}) & measure`;
  const loopAt = busy ? 0 : done === 0 || done === 4 ? -1 : 1;
  const failed = latest ? buckets(latest.cases) : [];
  // Which of the four rules the page is showing right now: a fix going in, the error analysis, or the result.
  const activeRule = busy ? (done >= 1 && done <= 3 ? 3 : null) : done === 1 ? 2 : done === 2 || done === 3 ? 3 : done === 4 ? 1 : null;
  // The fix measured last, and the kept count before and after it. It was the only change, so it gets the credit.
  const lastFix = done >= 2 ? FIXES[done - 2] : null;
  const before = done >= 2 ? runs[done - 2] : null;

  return (
    <Page>
      <Head
        kicker="Hill-climbing · 5a"
        slide={23}
        hero="climb"
        color="var(--vibe-blue)"
        title="Hill-climbing: one fix per cycle"
        line="Measure your workshop/agent.py, group the biggest bucket of failures, add the one tool that fixes it, and measure again."
      />
      <AgentIdentityBar source="workshop" refreshKey={agentKey} accent="var(--vibe-blue)" />

      <div className="flex flex-wrap items-center gap-2 text-lg font-bold">
        {["Measure", "Group failures", "Apply 1 fix", "Measure again"].map((s, i) => (
          <span key={s} className="flex items-center gap-2">
            <motion.span
              animate={{ scale: loopAt === i || (loopAt === 1 && i === 2) ? 1.05 : 1 }}
              className="rounded-2xl border-2 px-4 py-1.5"
              style={{
                borderColor: loopAt === i || (loopAt === 1 && i === 2) ? "var(--vibe-blue)" : "var(--hairline)",
                background:
                  loopAt === i || (loopAt === 1 && i === 2) ? "color-mix(in srgb, var(--vibe-blue) 16%, transparent)" : "transparent",
              }}
            >
              {s}
            </motion.span>
            <span className="text-fg-muted">{i < 3 ? "→" : "↺"}</span>
          </span>
        ))}
      </div>

      <ClimbRules active={activeRule} />

      <FixRoadmap holes={holes} nextIndex={done >= 1 && done <= 3 ? done - 1 : -1} />

      <div className="rounded-3xl border border-hairline bg-card/80 px-4 py-3 shadow-xl">
        <Mountain runs={runs} busy={busy} />
        {lastFix && before && latest && !busy && (
          <p className="px-2 pb-1 text-base">
            <b className="text-vibe-blue">Fix {lastFix.n} was the only change</b>{" "}
            <span className="font-mono text-sm text-fg-muted">
              ({lastFix.diff.split("\n").filter((l) => l.startsWith("+")).map((l) => l.slice(2)).join(", ")})
            </span>
            : kept {before.kept_count} → {latest.kept_count} / {latest.total_cases}.{" "}
            {latest.kept_count > before.kept_count
              ? "So the gain belongs to it."
              : "No gain, so you would roll back just this one fix."}
          </p>
        )}
      </div>

      {latest && done < 4 && next && failed.length > 0 && (
        <motion.div key={done} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-hairline bg-card px-6 py-5">
          <p className="font-mono text-sm font-bold uppercase tracking-widest text-vibe-amber">
            Error analysis after {done === 1 ? "baseline" : `Fix ${done - 1}`} · why gifts came back
          </p>
          <div className="mt-3 space-y-2.5">
            {failed.map(([name, n], i) => (
              <div key={name} className="flex items-center gap-3 text-lg">
                <span className="w-8 text-right font-display text-3xl" style={{ color: i === 0 ? RETURNED : "var(--fg-muted)" }}>{n}</span>
                <motion.span
                  initial={{ width: 0 }}
                  animate={{ width: `${n * 2.4}rem` }}
                  className="h-5 rounded-full"
                  style={{ background: i === 0 ? RETURNED : "var(--fg-muted)", opacity: i === 0 ? 1 : 0.4 }}
                />
                <span className={i === 0 ? "font-bold" : "text-fg-muted"}>{name}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-base text-fg-muted">
            Biggest failure group points straight to <b className="text-vibe-blue">Fix {done}: {next.name}</b>.
          </p>
        </motion.div>
      )}

      {done === 4 && latest && (
        <Verdict
          ok={latest.kept_count === latest.total_cases}
          title={`${latest.kept_count} / ${latest.total_cases} kept`}
          sub="All 3 fixes are now active in workshop/agent.py. The prompt never changed — only the agent's tools."
        />
      )}

      <div className="flex flex-wrap items-center gap-4">
        <RunButton label={label} tone={done >= 1 && done <= 3 ? "good" : "neutral"} busy={busy} onClick={step} />
        <button
          onClick={() => setShowEditor((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-overlay px-4 py-3 font-mono text-sm font-bold text-fg-muted hover:border-vibe-blue hover:text-fg"
        >
          <Code2 size={16} /> {showEditor ? "Hide workshop/agent.py editor" : "Edit workshop/agent.py manually"}
        </button>
        <RecordedChip of={latest} />
      </div>
      <ErrorNote error={error} />

      {showEditor && (
        <CodeHoleCard
          path="workshop/agent.py"
          holeNames={[...CLIMB_HOLES]}
          title="2a · Single Agent (workshop/agent.py)"
          summary="Uncomment one tool per cycle yourself, or use the guided button above."
          accent="var(--vibe-blue)"
          onChanged={(h) => {
            onHolesChanged(h);
            setAgentKey((k) => k + 1);
          }}
        />
      )}

      <GiftRun
        people={trainPeople(overview)}
        cases={latest?.cases}
        busy={busy}
        label={
          latest ? (
            <>2a Single Agent (<CodeFile path="workshop/agent.py" className="text-xs" />) · {latest.workshop_tools.length} tools on <CodeFile split="train8" label="train8.json" className="text-xs" /></>
          ) : (
            <>2a Single Agent (<CodeFile path="workshop/agent.py" className="text-xs" />) · <CodeFile split="train8" label="train8.json" className="text-xs" /> (8 study requests)</>
          )
        }
      />
      <Learn tool="workshop/agent.py">When an agent fails, bucket the errors and add missing tools/context before rewriting the prompt.</Learn>
    </Page>
  );
}

/* ───────── 5b · the sealed set ───────── */

const TRAIN_DOTS = [617, 621, 625, 629, 633, 637, 641, 645].map((n) => `s22_holdout_live_s0${n}`);
const SEALED_DOTS = [619, 623, 627, 631, 635, 639, 643, 647].map((n) => `s22_holdout_live_s0${n}`);

function FinalExam({
  overview,
  holes,
  onHolesChanged,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agentKey, setAgentKey] = useState(0);

  const missingFixes = FIXES.filter((f) => !isFilled(holes, f.hole));

  const loadAllFixes = async () => {
    onHolesChanged((await api.fillHoles([...CLIMB_HOLES])).holes);
    setAgentKey((k) => k + 1);
  };

  const open = async () => {
    setBusy(true);
    setError(null);
    try {
      setRun(await api.runEval({ source: "workshop", split: "holdout8" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const overrides: Record<string, Override> = { s22_holdout_live_l0608: { hidden: true } };
  TRAIN_DOTS.forEach((id) => (overrides[id] = { fill: "#34A853", stroke: "#047857" }));
  SEALED_DOTS.forEach((id, i) => {
    const c = run?.cases[i];
    overrides[id] = c
      ? (c.kept.score ?? 0) >= 1
        ? { fill: "#34A853", stroke: "#047857" }
        : { fill: "#EA4335", stroke: "#be123c" }
      : {};
  });
  overrides.s22_holdout_live_s0648 = { text: "tuned on (5a)" };
  overrides.s22_holdout_live_s0649 = run ? { text: `${run.kept_count} / ${run.total_cases}`, bold: true } : { text: "sealed" };

  return (
    <Page>
      <Head
        kicker="Hill-climbing · 5b"
        slide={24}
        hero="climb"
        color="var(--vibe-blue)"
        title="Homework, then the final exam"
        line="In 5a you added 3 fixes to workshop/agent.py using 8 training requests. Now test that same agent on 8 unseen sealed requests."
      />
      <AgentIdentityBar
        source="workshop"
        refreshKey={agentKey}
        accent="var(--vibe-blue)"
        extra={
          missingFixes.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-base">
              <span className="text-vibe-amber">
                <b>Heads up:</b> workshop/agent.py is still missing {missingFixes.map((f) => `Fix ${f.n} (${f.name})`).join(", ")} from 5a.
              </span>
              <button
                onClick={loadAllFixes}
                className="inline-flex items-center gap-1.5 rounded-xl bg-vibe-blue px-4 py-1.5 text-sm font-bold text-white"
              >
                <Sparkles size={15} /> Load all 3 fixes from 5a
              </button>
            </div>
          ) : (
            <p className="font-mono text-sm text-vibe-green">
              ✓ All 3 fixes from 5a are active (Address book · Filtered search + details · Gift history). Ready for the sealed exam.
            </p>
          )
        }
      />
      <div className="mx-auto max-w-4xl">
        <DiagramCard slide="s22_holdout_live" crop={[20, 68, 336, 276]} overrides={overrides} busy={busy} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Run 2a Single Agent on the 8 sealed requests" busy={busy} onClick={open} />
        <RecordedChip of={run} />
      </div>
      <ErrorNote error={error} />
      <GiftRun people={trainPeople(overview, "holdout8")} cases={run?.cases} busy={busy} label="holdout8 · 8 unseen requests for 2a Single Agent (workshop/agent.py)" />
      <Learn tool="tests/eval/datasets/holdout8.json">Keep one dataset sealed. After tuning on train8, holdout8 is the only honest check that your fixes generalize.</Learn>
      <InPractice>
        Never tune on the holdout. Once you change the agent because of a holdout failure, <b>holdout8 stops being a fair test</b>: move
        those cases into train and add fresh, unseen ones to the holdout.
      </InPractice>
    </Page>
  );
}

export function Part5({
  part,
  overview,
  holes,
  onHolesChanged,
}: {
  part: string;
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  if (part === "b") return <FinalExam overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
  return <Climb overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
}

/* ───────── 6a · the release gate ───────── */

type GateResult = Awaited<ReturnType<typeof api.runGate>>;

function Gate({
  overview,
  holes,
  onHolesChanged,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [bad, setBad] = useState<GateResult | null>(null);
  const [mine, setMine] = useState<GateResult | null>(null);
  const [busy, setBusy] = useState<"bad" | "mine" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [agentKey, setAgentKey] = useState(0);

  const missingFixes = FIXES.filter((f) => !isFilled(holes, f.hole));

  const loadAllFixes = async () => {
    onHolesChanged((await api.fillHoles([...CLIMB_HOLES])).holes);
    setAgentKey((k) => k + 1);
  };

  const run = async () => {
    setError(null);
    setBad(null);
    setMine(null);
    try {
      setBusy("bad");
      setBad(await api.runGate({ source: "variant", variant: "day_one" }));
      setBusy("mine");
      setMine(await api.runGate({ source: "workshop" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const banner = (who: string, g: GateResult) =>
    g.hole_filled ? (
      <Verdict ok={g.exit_code === 0} title={`${who}: ${g.exit_code === 0 ? "ship it" : "blocked"} · exit ${g.exit_code}`} sub={g.reason} />
    ) : (
      <Verdict ok={false} title={`${who}: shipped. Nothing stopped it.`} sub="workshop/gate_config.yaml has no thresholds yet: switch them on above." />
    );

  return (
    <Page>
      <Head
        kicker="Self-healing · 6a"
        slide={26}
        hero="heal"
        color="var(--vibe-purple)"
        title="The release gate"
        line="Two thresholds and an exit code, run on the sealed set. Exit 1 stops CI from shipping a broken agent."
      />
      <AgentIdentityBar
        source="workshop"
        refreshKey={agentKey}
        accent="var(--vibe-purple)"
        extra={
          missingFixes.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-base">
              <span className="text-vibe-amber">
                <b>Heads up:</b> workshop/agent.py is missing {missingFixes.length} fix(es) from 5a, so the gate will block it too.
              </span>
              <button
                onClick={loadAllFixes}
                className="inline-flex items-center gap-1.5 rounded-xl bg-vibe-purple px-4 py-1.5 text-sm font-bold text-white"
              >
                <Sparkles size={15} /> Load finished 5a agent (5 tools)
              </button>
            </div>
          ) : null
        }
      />
      <CodeHoleCard
        path="workshop/gate_config.yaml"
        holeNames={["HOLE_L15_GATE"]}
        title="The gate · workshop/gate_config.yaml"
        summary="kept must be 1.0 and receipt must be 1.0 on the 8 sealed requests."
        accent="var(--vibe-purple)"
        onChanged={onHolesChanged}
      />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Test gate: 2-tool baseline → your 2a Single Agent" busy={busy !== null} onClick={run} />
        <RecordedChip of={(mine ?? bad) as never} />
      </div>
      <ErrorNote error={error} />
      {(bad || busy === "bad") && (
        <>
          {bad && banner("baseline day_one (2 tools)", bad)}
          <GiftRun people={trainPeople(overview, "holdout8")} cases={bad?.run.cases} busy={busy === "bad"} label="baseline day_one (2 tools) at the gate" />
        </>
      )}
      {(mine || busy === "mine") && (
        <>
          {mine && banner("your 2a Single Agent (workshop/agent.py)", mine)}
          <GiftRun
            people={trainPeople(overview, "holdout8")}
            cases={mine?.run.cases}
            busy={busy === "mine"}
            label={<>your 2a Single Agent (<CodeFile path="workshop/agent.py" className="text-xs" />) at the gate (<CodeFile split="holdout8" label="holdout8.json" className="text-xs" />)</>}
          />
        </>
      )}
      <Learn tool="scripts/gate.sh">A release gate is an eval with thresholds and an exit code. Put it in CI.</Learn>
    </Page>
  );
}

/* ───────── 6b · self-healing ADK workflow loop ───────── */

function Heal() {
  return (
    <Page>
      <Head
        kicker="Self-healing · 6b"
        slide={26}
        hero="heal"
        color="var(--vibe-purple)"
        title="Self-healing workflow loop"
        line="Put eval_gate inside an ADK Workflow loop: when an order fails the gate, route='heal' rewrites state.shopper_instruction and retries until it passes."
      />
      <SelfHealWorkflowLab />
      <Learn tool="google.adk.Workflow · Edge(route='heal' | 'ship')">
        State control + conditional routing turns an eval gate from a static alarm into a live self-healing loop.
      </Learn>
    </Page>
  );
}

export function Part6({
  part,
  overview,
  holes,
  onHolesChanged,
}: {
  part: string;
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  if (part === "b") return <Heal />;
  return <Gate overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
}
