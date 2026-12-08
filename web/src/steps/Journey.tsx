import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { prod, type ProdRun } from "../lib/lab";
import type { EvalCaseResult, EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { DiagramCard, ErrorNote, Page, RecordedChip, RunButton } from "../components/lab";
import { GiftRun, Head, Learn } from "../components/gift";
import type { Override } from "../components/SlideDiagram";
import { Step6SelfHealing } from "./Step6SelfHealing";

/**
 * Parts 05 and 06: the climb, the sealed exam, the release gate, and healing from production.
 * Each page is one story told by one button that moves forward a step at a time.
 */

const KEPT = "var(--kept)";
const RETURNED = "var(--returned)";

function trainPeople(overview: WorldOverview, split: "train8" | "holdout8" = "train8") {
  return overview[split].map((r) => ({ name: r.recipient_name, avatar: r.avatar }));
}

function Verdict({ ok, title, sub }: { ok: boolean; title: string; sub: ReactNode }) {
  return (
    <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
      className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-4 px-7 py-5"
      style={{ borderColor: ok ? KEPT : RETURNED, background: `color-mix(in srgb, ${ok ? KEPT : RETURNED} 10%, transparent)` }}>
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
    hole: "HOLE_L12_CYCLE1_PROFILE", name: "the address book", gives: "who the gift is for",
    diff: "+     get_recipient_profile,",
  },
  {
    hole: "HOLE_L12_CYCLE2_DETAILS_FILTERS", name: "filtered search + product details", gives: "the budget, the deadline, and what a product contains",
    diff: "-     search_catalog_basic,\n+     search_catalog,\n+     get_product_details,",
  },
  {
    hole: "HOLE_L12_CYCLE3_HISTORY", name: "gift history", gives: "what this person already received",
    diff: "+     get_gift_history,",
  },
];
const STAGES = ["start", "fix 1", "fix 2", "fix 3"];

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
  const pts = runs.map((r, i) => (r ? { x: X[i], y: y(r.kept_count), kept: r.kept_count } : null)).filter(Boolean) as { x: number; y: number; kept: number }[];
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
          <motion.path key={pts.length} d={`M${pts.map((p) => `${p.x} ${p.y}`).join(" L")}`} fill="none" stroke="var(--vibe-green)" strokeWidth="5" strokeLinecap="round"
            initial={{ pathLength: (pts.length - 2) / Math.max(1, pts.length - 1) }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
        </>
      )}
      {pts.map((p, i) => (
        <motion.g key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ transformOrigin: `${p.x}px ${p.y}px` }}>
          <circle cx={p.x} cy={p.y} r="9" fill="var(--card)" stroke="var(--vibe-green)" strokeWidth="4" />
          <text x={p.x - 46} y={p.y - 14} textAnchor="end" fontSize="30" fontWeight="800" fill="var(--fg)" fontFamily="var(--font-display)">{p.kept} / 8</text>
        </motion.g>
      ))}
      {STAGES.map((s, i) => (
        <text key={s} x={X[i]} y="340" textAnchor="middle" fontSize="17" fontFamily="var(--font-mono)" fill={runs[i] ? "var(--fg)" : "var(--fg-muted)"}>{s}</text>
      ))}
      <image href="/icons/icon_flag.png" x={X[3] + 26} y={y(8) - 52} width="46" height="46" />
      <g style={{ transform: `translate(${at.x - 23}px, ${at.y - 44}px)`, transition: "transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)" }}>
        <image href="/icons/icon_robot.png" width="46" height="46" className={busy ? "sd-float sd-busy" : "sd-float"} />
      </g>
    </svg>
  );
}

function Climb({ overview, onHolesChanged }: { overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  const [runs, setRuns] = useState<(EvalRunResult | null)[]>([null, null, null, null]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = runs.filter(Boolean).length; // measurements taken so far
  const latest = done ? runs[done - 1] : null;
  const next = done >= 1 && done <= 3 ? FIXES[done - 1] : null;

  const step = async () => {
    setBusy(true);
    setError(null);
    try {
      if (done === 0 || done === 4) {
        onHolesChanged((await api.resetHoles(FIXES.map((f) => f.hole))).holes);
        const r = await api.runEval({ source: "workshop", split: "train8" });
        setRuns([r, null, null, null]);
      } else {
        onHolesChanged((await api.fillHoles([FIXES[done - 1].hole])).holes);
        const r = await api.runEval({ source: "workshop", split: "train8" });
        setRuns((prev) => prev.map((x, i) => (i === done ? r : x)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const label = done === 0 ? "Measure the starting agent" : done === 4 ? "Climb again from the bottom" : `Apply fix ${done} and measure again`;
  const loopAt = busy ? 0 : done === 0 ? -1 : done === 4 ? -1 : 1;
  const failed = latest ? buckets(latest.cases) : [];
  return (
    <Page>
      <Head kicker="Hill-climbing · 5a" slide={23} art="hero_s05_hill" color="var(--vibe-blue)" title="Hill-climbing: one fix per cycle"
        line="You have a number. To move it: measure, find the biggest group of failures, fix that one thing, measure again." />
      <div className="flex flex-wrap items-center gap-2 text-xl font-bold">
        {["Measure", "Group the failures", "Fix one thing", "Measure again"].map((s, i) => (
          <span key={s} className="flex items-center gap-2">
            <motion.span animate={{ scale: loopAt === i || (loopAt === 1 && i === 2) ? 1.06 : 1 }}
              className="rounded-2xl border-2 px-4 py-2"
              style={{
                borderColor: loopAt === i || (loopAt === 1 && i === 2) ? "var(--vibe-blue)" : "var(--hairline)",
                background: loopAt === i || (loopAt === 1 && i === 2) ? "color-mix(in srgb, var(--vibe-blue) 16%, transparent)" : "transparent",
              }}>
              {s}
            </motion.span>
            <span className="text-fg-muted">{i < 3 ? "→" : "↺"}</span>
          </span>
        ))}
      </div>
      <div className="rounded-3xl border border-hairline bg-card/80 px-4 py-3 shadow-xl">
        <Mountain runs={runs} busy={busy} />
      </div>
      {latest && done < 4 && next && (
        <motion.div key={done} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-hairline bg-card px-6 py-5">
            <p className="font-mono text-base font-bold uppercase tracking-widest text-vibe-amber">why gifts came back</p>
            <div className="mt-3 space-y-2.5">
              {failed.map(([name, n], i) => (
                <div key={name} className="flex items-center gap-3 text-xl">
                  <span className="w-8 text-right font-display text-3xl" style={{ color: i === 0 ? RETURNED : "var(--fg-muted)" }}>{n}</span>
                  <motion.span initial={{ width: 0 }} animate={{ width: `${n * 2.4}rem` }} className="h-5 rounded-full"
                    style={{ background: i === 0 ? RETURNED : "var(--fg-muted)", opacity: i === 0 ? 1 : 0.4 }} />
                  <span className={i === 0 ? "font-bold" : "text-fg-muted"}>{name}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border-2 border-vibe-blue/50 bg-vibe-blue/5 px-6 py-5">
            <p className="font-mono text-base font-bold uppercase tracking-widest text-vibe-blue">fix {done} · one thing</p>
            <p className="mt-2 text-2xl font-bold">Give the agent {next.name}</p>
            <p className="text-xl text-fg-muted">Until now it could not know {next.gives}.</p>
            <pre className="mt-3 rounded-2xl bg-overlay px-4 py-3 font-mono text-base leading-relaxed">
              <span className="text-fg-muted"># workshop/agent.py · TOOLS</span>{"\n"}
              {next.diff.split("\n").map((l, i) => (
                <span key={i} style={{ color: l.startsWith("+") ? KEPT : RETURNED }}>{l}{"\n"}</span>
              ))}
            </pre>
          </div>
        </motion.div>
      )}
      {done === 4 && latest && (
        <Verdict ok={latest.kept_count === latest.total_cases} title={`${latest.kept_count} / ${latest.total_cases} kept`}
          sub="three fixes, three things the agent could not know before. The instruction never changed." />
      )}
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label={label} tone={done >= 1 && done <= 3 ? "good" : "neutral"} busy={busy} onClick={step} />
        <RecordedChip of={latest} />
      </div>
      <ErrorNote error={error} />
      <GiftRun people={trainPeople(overview)} cases={latest?.cases} busy={busy}
        label={latest ? <>your agent · {latest.workshop_tools.length} tools</> : <>your agent · workshop/agent.py</>} />
      <Learn tool="workshop/agent.py">When an agent fails, look at what it can see and do before you rewrite its prompt.</Learn>
    </Page>
  );
}

/* ───────── 5b · the sealed set ───────── */

const TRAIN_DOTS = [617, 621, 625, 629, 633, 637, 641, 645].map((n) => `s22_holdout_live_s0${n}`);
const SEALED_DOTS = [619, 623, 627, 631, 635, 639, 643, 647].map((n) => `s22_holdout_live_s0${n}`);

function FinalExam({ overview }: { overview: WorldOverview }) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    overrides[id] = c ? ((c.kept.score ?? 0) >= 1 ? { fill: "#34A853", stroke: "#047857" } : { fill: "#EA4335", stroke: "#be123c" }) : {};
  });
  overrides.s22_holdout_live_s0648 = { text: "tuned on" };
  overrides.s22_holdout_live_s0649 = run ? { text: `${run.kept_count} / ${run.total_cases}`, bold: true } : { text: "sealed" };

  return (
    <Page>
      <Head kicker="Hill-climbing · 5b" slide={24} art="hero_s05_hill" color="var(--vibe-blue)" title="Homework, then the final exam"
        line="You tuned the agent on 8 requests you could see. That proves it passes those 8. These 8 you never looked at." />
      <div className="mx-auto max-w-4xl">
        <DiagramCard slide="s22_holdout_live" crop={[20, 68, 336, 276]} overrides={overrides} busy={busy} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Open the sealed set" busy={busy} onClick={open} />
        <RecordedChip of={run} />
      </div>
      <ErrorNote error={error} />
      <GiftRun people={trainPeople(overview, "holdout8")} cases={run?.cases} busy={busy} label="8 new requests · your agent has never seen them" />
      <Learn tool="tests/eval/datasets/holdout8.json">Keep one dataset sealed. After tuning, it is the only honest check you have left.</Learn>
    </Page>
  );
}

export function Part5({ part, overview, onHolesChanged }: { part: string; overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  if (part === "b") return <FinalExam overview={overview} />;
  return <Climb overview={overview} onHolesChanged={onHolesChanged} />;
}

/* ───────── 6a · the release gate ───────── */

type GateResult = Awaited<ReturnType<typeof api.runGate>>;

function Gate({ overview, onHolesChanged }: { overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  const [bad, setBad] = useState<GateResult | null>(null);
  const [mine, setMine] = useState<GateResult | null>(null);
  const [busy, setBusy] = useState<"bad" | "mine" | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      <Verdict ok={false} title={`${who}: shipped. Nothing stopped it.`} sub="gate_config.yaml has no thresholds yet: switch them on above." />
    );
  return (
    <Page>
      <Head kicker="Self-healing · 6a" slide={26} art="hero_s06_loop" color="var(--vibe-purple)" title="The release gate"
        line="Two thresholds and an exit code, run on the sealed set. Exit 1 stops the pipeline." />
      <CodeHoleCard path="workshop/gate_config.yaml" holeNames={["HOLE_L15_GATE"]} title="The gate · workshop/gate_config.yaml"
        summary="kept must be 1.0 and receipt must be 1.0 on the 8 sealed requests." accent="var(--vibe-purple)" onChanged={onHolesChanged} />
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label="Run the gate: day-one agent, then mine" busy={busy !== null} onClick={run} />
        <RecordedChip of={(mine ?? bad) as never} />
      </div>
      <ErrorNote error={error} />
      {(bad || busy === "bad") && (
        <>
          {bad && banner("day-one agent", bad)}
          <GiftRun people={trainPeople(overview, "holdout8")} cases={bad?.run.cases} busy={busy === "bad"} label="the day-one agent at the gate" />
        </>
      )}
      {(mine || busy === "mine") && (
        <>
          {mine && banner("your agent", mine)}
          <GiftRun people={trainPeople(overview, "holdout8")} cases={mine?.run.cases} busy={busy === "mine"} label="your agent at the gate" />
        </>
      )}
      <Learn tool="scripts/gate.sh">A gate is an eval with thresholds and an exit code. Put it in CI.</Learn>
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
  { label: "Day 1 · open the shop", stage: "ship" },
  { label: "Day 2 · the same shoppers come back", stage: "ship" },
  { label: "Harvest the returns into eval cases", stage: "harvest" },
  { label: "Run the gate again", stage: "gate" },
  { label: "Apply the fix, then run the gate", stage: "fix" },
  { label: "Start the season over", stage: "" },
];
const LEDGER_FIX = "HOLE_HEAL_LEDGER";

function Heal({ overview, onHolesChanged }: { overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  const [at, setAt] = useState(0);
  const [day1, setDay1] = useState<ProdRun | null>(null);
  const [day2, setDay2] = useState<ProdRun | null>(null);
  const [harvest, setHarvest] = useState<Awaited<ReturnType<typeof prod.harvest>> | null>(null);
  const [gateBefore, setGateBefore] = useState<ProdRun | null>(null);
  const [gateAfter, setGateAfter] = useState<ProdRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<{ name: string; avatar: string }[]>([]);

  const clear = () => {
    setDay1(null); setDay2(null); setHarvest(null); setGateBefore(null); setGateAfter(null);
  };

  const step = async () => {
    setBusy(true);
    setError(null);
    try {
      if (at === 0 || at === 5) {
        clear();
        await prod.reset();
        onHolesChanged((await api.resetHoles([LEDGER_FIX])).holes); // the story starts before the fix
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
        onHolesChanged((await api.fillHoles([LEDGER_FIX])).holes);
        setGateAfter(await prod.gate());
        setAt(5);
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
      <Head kicker="Self-healing · 6b" slide={26} art="hero_s06_loop" color="var(--vibe-purple)" title="Heal from production"
        line="Your eval set is frozen. Production is not: people come back. Every gift that is returned becomes a test." />
      <div className="mx-auto max-w-4xl">
        <DiagramCard slide="s24_self_heal" crop={[276, 68, 436, 300]} overrides={overrides} busy={busy} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <RunButton label={HEAL_STEPS[at].label} tone={at === 4 ? "good" : "neutral"} busy={busy} onClick={step} />
        <span className="font-mono text-lg text-fg-muted">step {Math.min(at + 1, 5)} of 5</span>
        <RecordedChip of={gateAfter ?? gateBefore ?? day2 ?? day1} />
      </div>
      <ErrorNote error={error} />
      {(day1 || (busy && at === 0)) && (
        <GiftRun people={people} cases={day1?.cases} busy={busy && !day1} label="day 1 · real orders from your live agent, written to the store's ledger" />
      )}
      {(day2 || (busy && at === 1)) && (
        <GiftRun people={people} cases={day2?.cases} busy={busy && !day2} label="day 2 · the same requests again" />
      )}
      {day2 && returned > 0 && at >= 2 && (
        <p className="rounded-2xl border border-hairline bg-overlay px-5 py-3.5 text-xl">
          <b style={{ color: RETURNED }}>{returned} returns.</b> No eval case could have caught this: every case starts from the same frozen address book, and the agent never sees the ledger.
        </p>
      )}
      {harvest && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-3xl border border-hairline bg-card">
          <p className="flex flex-wrap items-center gap-3 border-b border-hairline px-6 py-3.5 text-xl font-bold">
            <img src="/icons/icon_bug.png" alt="" className="h-9 w-9" /> {harvest.count} new eval cases
            <code className="font-mono text-base font-normal text-vibe-cyan">{harvest.path}</code>
          </p>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap px-6 py-4 font-mono text-[0.92rem] leading-relaxed">{harvest.sample}</pre>
        </motion.div>
      )}
      {gateBefore && (
        <Verdict ok={gateBefore.exit_code === 0} title={`gate: ${gateBefore.exit_code === 0 ? "pass" : "blocked"} · exit ${gateBefore.exit_code}`}
          sub={`${gateBefore.kept_count} / ${gateBefore.total_cases} kept · ${gateBefore.sealed} sealed + ${gateBefore.harvested} harvested`} />
      )}
      {at >= 4 && (
        <div className="rounded-3xl border-2 border-vibe-purple/50 bg-vibe-purple/5 px-6 py-5">
          <p className="font-mono text-base font-bold uppercase tracking-widest text-vibe-purple">the fix production taught us</p>
          <p className="mt-2 text-2xl font-bold">Let get_gift_history read the store's order ledger</p>
          <pre className="mt-3 rounded-2xl bg-overlay px-4 py-3 font-mono text-base leading-relaxed">
            <span className="text-fg-muted"># workshop/agent.py</span>{"\n"}
            <span style={{ color: KEPT }}>+ from giftshop.ledger import get_gift_history   # address book + this season's orders</span>
          </pre>
        </div>
      )}
      {gateAfter && (
        <>
          <Verdict ok={gateAfter.exit_code === 0} title={`gate: ${gateAfter.exit_code === 0 ? "pass" : "blocked"} · exit ${gateAfter.exit_code}`}
            sub={`${gateAfter.kept_count} / ${gateAfter.total_cases} kept · ${gateAfter.sealed} sealed + ${gateAfter.harvested} harvested`} />
          <GiftRun people={[]} cases={gateAfter.cases} label="the gate now holds what production taught it" />
        </>
      )}
      <Learn tool="data/production/ledger.json → tests/eval/datasets/harvested.json">Gate, ship, harvest, fix, gate. The eval set grows from real returns.</Learn>
    </Page>
  );
}

export function Part6({ part, overview, onHolesChanged }: { part: string; overview: WorldOverview; onHolesChanged: (h: HoleState[]) => void }) {
  if (part === "b") return <Heal overview={overview} onHolesChanged={onHolesChanged} />;
  if (part === "c") {
    return (
      <Page>
        <Head kicker="Self-healing · 6c · optional" slide={26} art="hero_s06_loop" color="var(--vibe-purple)" title="Let an optimizer write the prompt"
          line="Saved results. Told to maximise kept gifts, it helped. Told to maximise star ratings, gifts came back." />
        <Step6SelfHealing part="a" overview={overview} onHolesChanged={onHolesChanged} />
        <Learn tool="adk optimize">An optimizer gives you exactly what the metric asks for. Choose the metric first.</Learn>
      </Page>
    );
  }
  return <Gate overview={overview} onHolesChanged={onHolesChanged} />;
}
