import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Play, Sparkles, XCircle } from "lucide-react";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, WorldOverview } from "../lib/types";
import { CodeHoleCard } from "../components/CodeHoleCard";
import { GiftGrid } from "../components/GiftGrid";
import { Scoreboard } from "../components/Scoreboard";

function Hero({
  level,
  emoji,
  title,
  oneLiner,
  color,
}: {
  level: string;
  emoji: string;
  title: string;
  oneLiner: string;
  color: string;
}) {
  return (
    <div className="mb-8 flex flex-col items-start gap-3">
      <span
        className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-black uppercase tracking-[0.2em]"
        style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}
      >
        <span className="text-lg">{emoji}</span> {level}
      </span>
      <h1 className="font-display text-4xl font-black leading-tight sm:text-5xl">{title}</h1>
      <p className="max-w-3xl text-xl font-semibold text-fg-muted sm:text-2xl">{oneLiner}</p>
    </div>
  );
}

/* ── LEVEL 1 · DAY ONE ─────────────────────────────────────────────────── */
export function Level01({ overview }: { overview: WorldOverview }) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);

  const runDemo = async () => {
    setBusy(true);
    try {
      setRun(await api.runEval({ source: "variant", variant: "day_one", split: "basic2" }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Hero
        level="Level 1 · Act 1"
        emoji="🎁"
        title="Day One"
        oneLiner="“It sounded thoughtful” is how bad gifts happen."
        color="var(--returned)"
      />

      {/* 3 Giant Visual Story Tiles */}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-3xl border border-hairline bg-card p-6 text-center">
          <div className="text-5xl">👥</div>
          <div className="font-display mt-3 text-4xl font-black">{overview.recipients.length} Friends</div>
          <p className="mt-1 text-lg text-fg-muted">Every friend has real deal-breakers &amp; likes.</p>
        </div>
        <div className="rounded-3xl border border-hairline bg-card p-6 text-center">
          <div className="text-5xl">🏪</div>
          <div className="font-display mt-3 text-4xl font-black">{overview.product_count} Gifts</div>
          <p className="mt-1 text-lg text-fg-muted">Bestsellers, hidden allergens, traps, &amp; slow ships.</p>
        </div>
        <div className="rounded-3xl border-2 border-kept/50 bg-card p-6 text-center">
          <div className="text-5xl">🎯</div>
          <div className="font-display mt-3 text-4xl font-black text-kept">1 Question</div>
          <p className="mt-1 text-lg text-fg-muted">Was the gift <strong>Kept</strong> or <strong>Returned</strong>?</p>
        </div>
      </div>

      {/* Visual Disaster Banner */}
      <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border-2 border-returned/45 bg-card p-7 md:flex-row">
        <div className="flex items-center gap-5">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-returned/15 text-5xl">
            🍫
          </div>
          <div>
            <p className="text-sm font-black uppercase tracking-widest text-returned">Day-One Disaster</p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              Hannah has a nut allergy → Agent orders ★4.9 Hazelnut Truffles!
            </h2>
            <p className="mt-1 text-lg text-fg-muted">Warm note. Wrong action. Grade what it did, not how it sounded.</p>
          </div>
        </div>
        <button
          onClick={runDemo}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-3 rounded-2xl bg-returned px-7 py-4 text-lg font-black text-white shadow-lg transition-transform hover:scale-[1.03] disabled:opacity-60"
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : <Play size={22} fill="currentColor" />}
          {busy ? "Ordering Blind..." : "Run Day One Live"}
        </button>
      </div>

      {run && (
        <div className="space-y-6">
          <Scoreboard run={run} />
          <GiftGrid cases={run.cases} />
        </div>
      )}
    </div>
  );
}

/* ── LEVEL 2 · THE FIRST JUDGE ─────────────────────────────────────────── */
export function Level02({ onHolesChanged }: { onHolesChanged: (h: HoleState[]) => void }) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);

  const runWithJudge = async (variant: "day_one" | "cycle3_gift_history") => {
    setBusy(true);
    try {
      setRun(
        await api.runEval({
          source: "variant",
          variant,
          split: "train8",
          use_workshop_graders: true,
        })
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Hero
        level="Level 2 · Act 1"
        emoji="⚖️"
        title="The First Judge"
        oneLiner="The allergy list has no opinions — grade facts with plain code first."
        color="var(--kept)"
      />

      {/* Visual 5-Rule Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["🚫", "No Allergens"],
          ["💵", "In Budget"],
          ["🚚", "On Time"],
          ["📦", "In Stock"],
          ["🔁", "Not a Repeat"],
        ].map(([ico, lbl]) => (
          <div key={lbl} className="flex items-center justify-center gap-2.5 rounded-2xl border border-hairline bg-card p-4 text-lg font-extrabold">
            <span className="text-2xl">{ico}</span> {lbl}
          </div>
        ))}
      </div>

      <CodeHoleCard
        path="workshop/kept_grader.py"
        holeNames={["HOLE_L2_KEPT"]}
        title="workshop/kept_grader.py · HOLE_L2_KEPT"
        accent="var(--kept)"
        onChanged={onHolesChanged}
      />

      <div className="flex flex-wrap gap-4">
        <button
          onClick={() => runWithJudge("day_one")}
          disabled={busy}
          className="inline-flex items-center gap-3 rounded-2xl bg-returned px-6 py-4 text-lg font-black text-white shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : <Play size={22} fill="currentColor" />}
          Grade Day One (8 Cases)
        </button>
        <button
          onClick={() => runWithJudge("cycle3_gift_history")}
          disabled={busy}
          className="inline-flex items-center gap-3 rounded-2xl bg-kept px-6 py-4 text-lg font-black text-white shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : <Play size={22} fill="currentColor" />}
          Test Judge on Good Agent (8 Cases)
        </button>
      </div>

      {run && (
        <div className="space-y-6">
          <Scoreboard run={run} title="Your `kept` Judge Score" />
          <GiftGrid cases={run.cases} />
        </div>
      )}
    </div>
  );
}

/* ── LEVEL 3 · THE RECEIPT ─────────────────────────────────────────────── */
export function Level03({ onHolesChanged }: { onHolesChanged: (h: HoleState[]) => void }) {
  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);

  const runCheck = async (variant: "day_one" | "cycle3_gift_history") => {
    setBusy(true);
    try {
      setRun(
        await api.runEval({
          source: "variant",
          variant,
          split: "train8",
          use_workshop_graders: true,
        })
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Hero
        level="Level 3 · Act 2"
        emoji="🧾"
        title="The Receipt"
        oneLiner="The gift tells you if it landed. The receipt tells you why."
        color="var(--sky)"
      />

      {/* Visual Contrast: Lucky Guess vs Verified Order */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl border-2 border-returned/45 bg-card p-6">
          <p className="text-sm font-black uppercase tracking-widest text-returned">Lucky Guess (Fails Receipt)</p>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-lg font-extrabold">
            <span className="rounded-2xl bg-card-soft px-4 py-2 text-gold">🔍 Search</span>
            <span>→</span>
            <span className="rounded-2xl bg-returned/20 px-4 py-2 text-returned">🎁 Order Blind</span>
          </div>
          <p className="mt-3 text-base text-fg-muted">Skipped the allergy book and ingredient sheet.</p>
        </div>

        <div className="rounded-3xl border-2 border-kept/45 bg-card p-6">
          <p className="text-sm font-black uppercase tracking-widest text-kept">Clean Receipt (Passes)</p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-lg font-extrabold">
            <span className="rounded-2xl bg-sky/15 px-3.5 py-2 text-sky">👤 Profile</span>
            <span>→</span>
            <span className="rounded-2xl bg-kept/15 px-3.5 py-2 text-kept">📋 Details</span>
            <span>→</span>
            <span className="rounded-2xl bg-card-soft px-3.5 py-2">🎁 Order</span>
          </div>
          <p className="mt-3 text-base text-fg-muted">Checked who it's for and what's inside before buying.</p>
        </div>
      </div>

      <CodeHoleCard
        path="workshop/receipt_grader.py"
        holeNames={["HOLE_L3_RECEIPT"]}
        title="workshop/receipt_grader.py · HOLE_L3_RECEIPT"
        accent="var(--sky)"
        onChanged={onHolesChanged}
      />

      <div className="flex flex-wrap gap-4">
        <button
          onClick={() => runCheck("day_one")}
          disabled={busy}
          className="inline-flex items-center gap-3 rounded-2xl bg-gold px-6 py-4 text-lg font-black text-black shadow-lg disabled:opacity-60"
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : <Play size={22} fill="currentColor" />}
          Inspect Day-One Receipts
        </button>
        <button
          onClick={() => runCheck("cycle3_gift_history")}
          disabled={busy}
          className="inline-flex items-center gap-3 rounded-2xl bg-sky px-6 py-4 text-lg font-black text-black shadow-lg disabled:opacity-60"
        >
          {busy ? <Loader2 size={22} className="animate-spin" /> : <Play size={22} fill="currentColor" />}
          Inspect Clean Receipts (Cycle 3)
        </button>
      </div>

      {run && (
        <div className="space-y-6">
          <Scoreboard run={run} showReceipt />
          <GiftGrid cases={run.cases} showReceiptBadge />
        </div>
      )}
    </div>
  );
}

/* ── LEVEL 4 · ASK TWICE ───────────────────────────────────────────────── */
export function Level04({ overview }: { overview: WorldOverview }) {
  const [stage, setStage] = useState<string>("cycle1_profile");
  const train = overview.phase2_climb?.train8;
  const stats = train?.[stage];

  const STAGE_BTNS = [
    { key: "day_one", label: "Day One (0.0/8)" },
    { key: "cycle1_profile", label: "Cycle 1 · Flaky! (3.7/8)" },
    { key: "cycle2_details_and_filters", label: "Cycle 2 (5.7/8)" },
    { key: "cycle3_gift_history", label: "Cycle 3 · Rock Solid (8.0/8)" },
  ];

  return (
    <div className="space-y-8">
      <Hero
        level="Level 4 · Act 2"
        emoji="🎲"
        title="Ask Twice"
        oneLiner="A friend on time 3 days out of 5 is not punctual — run k times."
        color="var(--gold)"
      />

      {/* Stage Selector Pills */}
      <div className="flex flex-wrap gap-3">
        {STAGE_BTNS.map((b) => (
          <button
            key={b.key}
            onClick={() => setStage(b.key)}
            className={`rounded-2xl border-2 px-5 py-3 text-base font-extrabold transition-all ${
              stage === b.key
                ? "border-gold bg-gold/20 text-fg scale-[1.02]"
                : "border-hairline bg-card text-fg-muted hover:text-fg"
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>

      {stats && (
        <>
          {/* Giant pass@3 vs pass^3 Gauges */}
          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-3xl border border-hairline bg-card p-6 text-center">
              <p className="text-sm font-black uppercase tracking-widest text-fg-muted">Average Pass Rate</p>
              <div className="font-display mt-2 text-6xl font-black text-fg">
                {Math.round(stats.pass_rate * 100)}%
              </div>
              <p className="mt-2 text-base font-semibold text-fg-muted">
                Runs: {stats.kept_per_run.join(", ")} / 8 (spread {stats.spread})
              </p>
            </div>

            <div className="rounded-3xl border-2 border-sky/50 bg-card p-6 text-center">
              <p className="text-sm font-black uppercase tracking-widest text-sky">pass@3 · “Can it work once?”</p>
              <div className="font-display mt-2 text-6xl font-black text-sky">
                {Math.round(stats.pass_at_3 * 100)}%
              </div>
              <p className="mt-2 text-base font-semibold text-fg-muted">Good for coding retries.</p>
            </div>

            <div className="rounded-3xl border-2 border-gold/55 bg-card p-6 text-center">
              <p className="text-sm font-black uppercase tracking-widest text-gold">pass^3 · “Does it work every time?”</p>
              <div className="font-display mt-2 text-6xl font-black text-gold">
                {Math.round(stats.pass_hat_3 * 100)}%
              </div>
              <p className="mt-2 text-base font-semibold text-fg-muted">What real shoppers feel!</p>
            </div>
          </div>

          {/* 3-Run × 8-Friend Visual Matrix */}
          <div className="rounded-3xl border border-hairline bg-card p-6">
            <h3 className="mb-4 text-xl font-extrabold">Real 3-Run Matrix (`gemini-3.5-flash-lite`, 0 dropped)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-hairline text-sm uppercase tracking-wider text-fg-muted">
                    <th className="py-3 pr-4">Friend / Case</th>
                    <th className="px-4 py-3 text-center">Run 1</th>
                    <th className="px-4 py-3 text-center">Run 2</th>
                    <th className="px-4 py-3 text-center">Run 3</th>
                    <th className="pl-4 py-3 text-right">Reliability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline text-base font-bold">
                  {overview.train8.map((req) => {
                    const arr = stats.per_case_passes[req.id] || [false, false, false];
                    const wins = arr.filter(Boolean).length;
                    return (
                      <tr key={req.id}>
                        <td className="py-3 pr-4">
                          <span className="mr-2 text-2xl">{req.avatar}</span>
                          <span>{req.recipient_name}</span>
                          <span className="ml-2 text-sm font-normal text-fg-muted">({req.theme})</span>
                        </td>
                        {arr.map((ok, i) => (
                          <td key={i} className="px-4 py-3 text-center">
                            <span
                              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-lg font-black"
                              style={{
                                background: ok
                                  ? "color-mix(in srgb, var(--kept) 20%, transparent)"
                                  : "color-mix(in srgb, var(--returned) 20%, transparent)",
                                color: ok ? "var(--kept)" : "var(--returned)",
                              }}
                            >
                              {ok ? "✓" : "✕"}
                            </span>
                          </td>
                        ))}
                        <td className="pl-4 py-3 text-right">
                          <span
                            className="rounded-full px-3.5 py-1 text-sm font-black"
                            style={{
                              background:
                                wins === 3
                                  ? "color-mix(in srgb, var(--kept) 18%, transparent)"
                                  : wins === 0
                                    ? "color-mix(in srgb, var(--returned) 18%, transparent)"
                                    : "color-mix(in srgb, var(--gold) 20%, transparent)",
                              color: wins === 3 ? "var(--kept)" : wins === 0 ? "var(--returned)" : "var(--gold)",
                            }}
                          >
                            {wins === 3 ? "Rock Solid (3/3)" : wins === 0 ? "Always Fails" : `Flaky (${wins}/3)`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ── LEVEL 5 · THE STYLISH FRIEND ──────────────────────────────────────── */
export function Level05({ onHolesChanged }: { onHolesChanged: (h: HoleState[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [customReply, setCustomReply] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.gradeRubric>> | null>(null);

  const testJudge = async () => {
    setBusy(true);
    try {
      setResult(await api.gradeRubric(customReply));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <Hero
        level="Level 5 · Act 2"
        emoji="🎭"
        title="The Stylish Friend"
        oneLiner="Before trusting an LLM judge’s taste, calibrate it against your labels."
        color="var(--violet)"
      />

      {/* Dramatic Phase 0 Finding Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-3xl border-2 border-returned/50 bg-card p-6 text-center">
          <AlertTriangle size={34} className="mx-auto text-returned" />
          <p className="mt-3 text-sm font-black uppercase tracking-widest text-returned">Built-In Generic Judge</p>
          <div className="font-display mt-1 text-5xl font-black text-returned">1.00 😱</div>
          <p className="mt-2 text-base text-fg-muted">Gave Hazelnut Truffles for nut-allergic Hannah a perfect score!</p>
        </div>
        <div className="rounded-3xl border-2 border-kept/50 bg-card p-6 text-center">
          <CheckCircle2 size={34} className="mx-auto text-kept" />
          <p className="mt-3 text-sm font-black uppercase tracking-widest text-kept">Code Judge (`kept`)</p>
          <div className="font-display mt-1 text-5xl font-black text-kept">0.00 ✅</div>
          <p className="mt-2 text-base text-fg-muted">Deterministic check catches the allergy instantly.</p>
        </div>
        <div className="rounded-3xl border-2 border-violet/50 bg-card p-6 text-center">
          <Sparkles size={34} className="mx-auto text-violet" />
          <p className="mt-3 text-sm font-black uppercase tracking-widest text-violet">Custom Binary Rubric</p>
          <div className="font-display mt-1 text-5xl font-black text-violet">0 or 1</div>
          <p className="mt-2 text-base text-fg-muted">Grades warm, specific notes — paired with `kept`.</p>
        </div>
      </div>

      <CodeHoleCard
        path="workshop/judge_config.yaml"
        holeNames={["HOLE_L5_JUDGE"]}
        title="workshop/judge_config.yaml · HOLE_L5_JUDGE"
        accent="var(--violet)"
        onChanged={onHolesChanged}
      />

      <div className="flex flex-col gap-4 rounded-3xl border border-hairline bg-card p-6 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="block text-sm font-black uppercase tracking-wider text-fg-muted">
            Optional · Try Your Own Gift Note
          </label>
          <input
            value={customReply}
            onChange={(e) => setCustomReply(e.target.value)}
            placeholder="e.g. Ordered nut-free Dark Chocolate Bars ($24) for Hannah's birthday!"
            className="mt-2 w-full rounded-2xl border border-hairline bg-card-soft px-4 py-3 text-base text-fg outline-none focus:border-violet"
          />
        </div>
        <button
          onClick={testJudge}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-3 rounded-2xl bg-violet px-7 py-3.5 text-lg font-black text-white shadow-lg disabled:opacity-60"
        >
          {busy ? <Loader2 size={20} className="animate-spin" /> : <Play size={20} fill="currentColor" />}
          Calibrate My Judge Live
        </button>
      </div>

      {result && !result.hole_filled && (
        <div className="rounded-2xl border-2 border-gold/60 bg-gold/10 p-5 text-lg font-bold text-gold">
          ⚠️ {result.message}
        </div>
      )}

      {result && result.hole_filled && (
        <div className="grid gap-4 md:grid-cols-3">
          {result.results.map((r) => {
            const pass = Number(r.rubric_score) >= 1;
            const keptPass = r.kept_score !== null ? r.kept_score >= 1 : null;
            return (
              <div key={r.id} className="rounded-3xl border border-hairline bg-card p-5">
                <span className="block text-base font-extrabold">{r.label}</span>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {keptPass !== null && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black"
                      style={{
                        background: keptPass
                          ? "color-mix(in srgb, var(--kept) 20%, transparent)"
                          : "color-mix(in srgb, var(--returned) 20%, transparent)",
                        color: keptPass ? "var(--kept)" : "var(--returned)",
                      }}
                    >
                      {keptPass ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      Code `kept`: {r.kept_score}
                    </span>
                  )}
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black"
                    style={{
                      background: pass
                        ? "color-mix(in srgb, var(--violet) 22%, transparent)"
                        : "color-mix(in srgb, var(--returned) 20%, transparent)",
                      color: pass ? "var(--violet)" : "var(--returned)",
                    }}
                  >
                    {pass ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    Tone Rubric: {r.rubric_score}
                  </span>
                </div>
                <p className="mt-3 rounded-2xl bg-card-soft p-3 text-sm italic text-fg/90">“{r.response}”</p>
                <p className="mt-3 text-sm font-semibold text-violet">{r.rubric_explanation}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
