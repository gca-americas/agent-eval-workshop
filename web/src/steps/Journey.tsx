import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Circle, Code2, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import { prod, type ProdRun } from "../lib/lab";
import type { EvalCaseResult, EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { AgentIdentityBar } from "../components/AgentBanner";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { DiagramCard, ErrorNote, Page, RecordedChip, RunButton } from "../components/lab";
import { AdkFrame, GiftRun, Head, Learn } from "../components/gift";
import type { Override } from "../components/SlideDiagram";

/**
 * Parts 05 and 06: hill-climbing your workshop/agent.py with 3 explicit fixes, the sealed exam,
 * the release gate, and end-to-end self-healing from live production returns.
 */

const KEPT = "var(--kept)";
const RETURNED = "var(--returned)";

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
            initial={{ pathLength: (pts.length - 2) / Math.max(1, pts.length - 1) }}
            animate={{ pathLength: 1 }}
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

  return (
    <Page>
      <Head
        kicker="Hill-climbing · 5a"
        slide={23}
        art="hero_s05_hill"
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

      <FixRoadmap holes={holes} nextIndex={done >= 1 && done <= 3 ? done - 1 : -1} />

      <div className="rounded-3xl border border-hairline bg-card/80 px-4 py-3 shadow-xl">
        <Mountain runs={runs} busy={busy} />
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
          title="Your agent · workshop/agent.py"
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
        label={latest ? <>workshop/agent.py · {latest.workshop_tools.length} tools on train8</> : <>workshop/agent.py · train8 (8 study requests)</>}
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
        art="hero_s05_hill"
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
        <RunButton label="Run workshop/agent.py on the 8 sealed requests" busy={busy} onClick={open} />
        <RecordedChip of={run} />
      </div>
      <ErrorNote error={error} />
      <GiftRun people={trainPeople(overview, "holdout8")} cases={run?.cases} busy={busy} label="holdout8 · 8 unseen requests for workshop/agent.py" />
      <Learn tool="tests/eval/datasets/holdout8.json">Keep one dataset sealed. After tuning on train8, holdout8 is the only honest check that your fixes generalize.</Learn>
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
        art="hero_s06_loop"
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
        <RunButton label="Test gate: broken baseline (day_one) → your workshop/agent.py" busy={busy !== null} onClick={run} />
        <RecordedChip of={(mine ?? bad) as never} />
      </div>
      <ErrorNote error={error} />
      {(bad || busy === "bad") && (
        <>
          {bad && banner("baseline day_one (app/agent.py)", bad)}
          <GiftRun people={trainPeople(overview, "holdout8")} cases={bad?.run.cases} busy={busy === "bad"} label="baseline day_one (2 tools) at the gate" />
        </>
      )}
      {(mine || busy === "mine") && (
        <>
          {mine && banner("your workshop/agent.py", mine)}
          <GiftRun people={trainPeople(overview, "holdout8")} cases={mine?.run.cases} busy={busy === "mine"} label="your workshop/agent.py at the gate" />
        </>
      )}
      <Learn tool="scripts/gate.sh">A release gate is an eval with thresholds and an exit code. Put it in CI.</Learn>
    </Page>
  );
}

/* ───────── 6b · heal from production ───────── */

const LOOP_IDS: Record<string, string[]> = {
  gate: ["i0682", "s0693"],
  ship: ["i0684", "s0694", "s0695"],
  harvest: ["i0686", "s0696"],
  fix: ["i0688", "s0697", "s0698"],
};
const HEAL_STEPS = [
  { short: "1 · Day 1", label: "Step 1 · Open Day 1 with your 5-tool agent", stage: "ship" },
  { short: "2 · Day 2 (bug)", label: "Step 2 · Run Day 2 (same shoppers return)", stage: "ship" },
  { short: "3 · Harvest", label: "Step 3 · Harvest Day 2 returns into eval cases", stage: "harvest" },
  { short: "4 · Gate blocked", label: "Step 4 · Re-run release gate (catches the bug)", stage: "gate" },
  { short: "5 · Heal & gate", label: "Step 5 · Apply ledger fix to workshop/agent.py & re-run gate", stage: "fix" },
  { short: "6 · Verify Day 2", label: "Step 6 · Re-run Day 2 in production with healed agent", stage: "ship" },
  { short: "Done", label: "Run the whole self-healing loop again", stage: "" },
];
const LEDGER_FIX = "HOLE_HEAL_LEDGER";
const GATE_HOLE = "HOLE_L15_GATE";

function Heal({
  overview,
  holes,
  onHolesChanged,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const [at, setAt] = useState(0);
  const [day1, setDay1] = useState<ProdRun | null>(null);
  const [day2, setDay2] = useState<ProdRun | null>(null);
  const [day2Healed, setDay2Healed] = useState<ProdRun | null>(null);
  const [harvest, setHarvest] = useState<Awaited<ReturnType<typeof prod.harvest>> | null>(null);
  const [gateBefore, setGateBefore] = useState<ProdRun | null>(null);
  const [gateAfter, setGateAfter] = useState<ProdRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<{ name: string; avatar: string }[]>([]);
  const [agentKey, setAgentKey] = useState(0);
  const [prepNote, setPrepNote] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(false);

  const ledgerFixOn = isFilled(holes, LEDGER_FIX);

  const clear = () => {
    setDay1(null);
    setDay2(null);
    setDay2Healed(null);
    setHarvest(null);
    setGateBefore(null);
    setGateAfter(null);
    setPrepNote(null);
  };

  const step = async () => {
    setBusy(true);
    setError(null);
    try {
      if (at === 0 || at === 6) {
        clear();
        await prod.reset();
        // Production begins from your finished 5a agent (5 tools) + locked gate, BEFORE the ledger fix.
        const hadMissing = FIXES.some((f) => !isFilled(holes, f.hole));
        await api.fillHoles([...CLIMB_HOLES, GATE_HOLE]);
        onHolesChanged((await api.resetHoles([LEDGER_FIX])).holes);
        setAgentKey((k) => k + 1);
        if (hadMissing) {
          setPrepNote("Loaded all 3 fixes from Step 5a into workshop/agent.py so Day 1 opens with your finished 5-tool agent.");
        }
        const st = await prod.state();
        setPeople(st.shoppers.map((s) => ({ name: s.recipient, avatar: overview.recipients.find((r) => r.name === s.recipient)?.avatar ?? "🎁" })));
        setDay1(await prod.day(1));
        setAt(1);
      } else if (at === 1) {
        setDay2(await prod.day(2));
        setAt(2);
      } else if (at === 2) {
        setHarvest(await prod.harvest());
        setAt(3);
      } else if (at === 3) {
        setGateBefore(await prod.gate());
        setAt(4);
      } else if (at === 4) {
        if (!ledgerFixOn) {
          onHolesChanged((await api.fillHoles([LEDGER_FIX])).holes);
          setAgentKey((k) => k + 1);
        }
        setGateAfter(await prod.gate());
        setAt(5);
      } else if (at === 5) {
        setDay2Healed(await prod.day(2));
        setAt(6);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const stage = HEAL_STEPS[at].stage;
  const overrides: Record<string, Override> = { s24_self_heal_l0680: { hidden: true } };
  for (const [name, ids] of Object.entries(LOOP_IDS)) {
    for (const id of ids) overrides[`s24_self_heal_${id}`] = { opacity: !stage || stage === name ? 1 : 0.28 };
  }
  const returned = day2 ? day2.total_cases - day2.kept_count : 0;

  return (
    <Page>
      <Head
        kicker="Self-healing · 6b"
        slide={26}
        art="hero_s06_loop"
        color="var(--vibe-purple)"
        title="Heal your agent from production"
        line="Your eval set is frozen, but real shoppers come back. Watch workshop/agent.py break on Day 2, harvest real returns into tests, fix the agent code, pass the gate, and re-run Day 2."
      />
      <AgentIdentityBar source="workshop" refreshKey={agentKey} accent="var(--vibe-purple)" />

      {/* 6-step transparent progress track */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {HEAL_STEPS.slice(0, 6).map((s, i) => {
          const doneStep = at > i;
          const cur = at === i;
          return (
            <div
              key={s.short}
              className="rounded-2xl border-2 px-3 py-2.5 font-mono text-xs font-bold"
              style={{
                borderColor: doneStep ? KEPT : cur ? "var(--vibe-purple)" : "var(--hairline)",
                background: doneStep
                  ? "color-mix(in srgb, var(--kept) 10%, transparent)"
                  : cur
                    ? "color-mix(in srgb, var(--vibe-purple) 14%, transparent)"
                    : "var(--overlay)",
                color: doneStep ? KEPT : cur ? "var(--vibe-purple)" : "var(--fg-muted)",
              }}
            >
              {doneStep ? "✓ " : ""}
              {s.short}
            </div>
          );
        })}
      </div>

      <div className="mx-auto max-w-4xl">
        <DiagramCard slide="s24_self_heal" crop={[276, 68, 436, 300]} overrides={overrides} busy={busy} />
      </div>

      {prepNote && (
        <p className="rounded-2xl border border-vibe-cyan/40 bg-vibe-cyan/10 px-5 py-3 text-base text-fg">{prepNote}</p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <RunButton label={HEAL_STEPS[at].label} tone={at === 4 || at === 5 ? "good" : "neutral"} busy={busy} onClick={step} />
        <span className="font-mono text-base text-fg-muted">step {Math.min(at + 1, 6)} of 6</span>
        <RecordedChip of={day2Healed ?? gateAfter ?? gateBefore ?? day2 ?? day1} />
      </div>
      <ErrorNote error={error} />

      {(day1 || (busy && at === 0)) && (
        <GiftRun
          people={people}
          cases={day1?.cases}
          busy={busy && !day1}
          label="Step 1 · Day 1: your 5-tool workshop/agent.py serves 8 shoppers → written to data/production/ledger.json"
        />
      )}

      {(day2 || (busy && at === 1)) && (
        <GiftRun
          people={people}
          cases={day2?.cases}
          busy={busy && !day2}
          label="Step 2 · Day 2 (before fix): same shoppers come back — agent still reads static gift_history.json"
        />
      )}

      {day2 && returned > 0 && at >= 2 && (
        <p className="rounded-2xl border border-vibe-red/40 bg-vibe-red/8 px-5 py-3.5 text-lg">
          <b style={{ color: RETURNED }}>{returned} repeat-gift returns on Day 2.</b> Your frozen eval sets couldn&apos;t catch this because{" "}
          <code className="font-mono text-sm">workshop/agent.py</code> never reads <code className="font-mono text-sm">data/production/ledger.json</code>.
        </p>
      )}

      {harvest && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-3xl border border-hairline bg-card">
          <p className="flex flex-wrap items-center gap-3 border-b border-hairline px-6 py-3.5 text-xl font-bold">
            <img src="/icons/icon_bug.png" alt="" className="h-9 w-9" /> Step 3 · {harvest.count} new eval cases harvested into{" "}
            <code className="font-mono text-base font-normal text-vibe-cyan">{harvest.path}</code>
          </p>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap px-6 py-4 font-mono text-[0.9rem] leading-relaxed">{harvest.sample}</pre>
        </motion.div>
      )}

      {gateBefore && (
        <Verdict
          ok={gateBefore.exit_code === 0}
          title={`Step 4 · Gate before fix: ${gateBefore.exit_code === 0 ? "pass" : "blocked"} · exit ${gateBefore.exit_code}`}
          sub={`${gateBefore.kept_count} / ${gateBefore.total_cases} kept · ${gateBefore.sealed} sealed + ${gateBefore.harvested} harvested`}
        />
      )}

      {at >= 4 && (
        <CodeHoleCard
          path="workshop/agent.py"
          holeNames={[LEDGER_FIX]}
          title="Step 5 · Fix workshop/agent.py: read this season's order ledger"
          summary="Import get_gift_history from giftshop.ledger so your agent sees Day 1's live orders too. Edit directly or click Step 5 above."
          accent="var(--vibe-purple)"
          onChanged={(h) => {
            onHolesChanged(h);
            setAgentKey((k) => k + 1);
          }}
        />
      )}

      {gateAfter && (
        <Verdict
          ok={gateAfter.exit_code === 0}
          title={`Step 5 · Gate after fix: ${gateAfter.exit_code === 0 ? "pass" : "blocked"} · exit ${gateAfter.exit_code}`}
          sub={`${gateAfter.kept_count} / ${gateAfter.total_cases} kept · ${gateAfter.sealed} sealed + ${gateAfter.harvested} harvested — ready to ship!`}
        />
      )}

      {(day2Healed || (busy && at === 5)) && (
        <>
          {day2Healed && day2 && (
            <Verdict
              ok={day2Healed.kept_count === day2Healed.total_cases}
              title={`Step 6 · Day 2 healed: ${day2.kept_count}/${day2.total_cases} → ${day2Healed.kept_count}/${day2Healed.total_cases} kept`}
              sub="Your healed workshop/agent.py read data/production/ledger.json and picked a fresh safe gift for every returning shopper."
            />
          )}
          <GiftRun
            people={people}
            cases={day2Healed?.cases}
            busy={busy && !day2Healed}
            label="Step 6 · Day 2 (after fix): healed workshop/agent.py avoids Day 1's gifts"
          />
          <div className="flex justify-center">
            <button
              onClick={() => setShowChat((v) => !v)}
              className="rounded-2xl border border-vibe-cyan/50 bg-vibe-cyan/10 px-5 py-2.5 font-mono text-sm font-bold text-vibe-cyan hover:bg-vibe-cyan/20"
            >
              {showChat ? "Hide adk web" : "Try chatting with your healed workshop/agent.py in adk web"}
            </button>
          </div>
          {showChat && (
            <AdkFrame
              app="workshop"
              prompt="Please buy a birthday chocolate or sweet treat gift for Mateo. My budget is $28 and it needs to arrive within 4 days."
            />
          )}
        </>
      )}

      <Learn tool="data/production/ledger.json → tests/eval/datasets/harvested.json">
        Gate → Ship → Harvest real failures → Fix workshop/agent.py → Re-gate → Verify in production.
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
  if (part === "b") return <Heal overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
  return <Gate overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
}
