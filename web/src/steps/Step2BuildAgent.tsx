import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Code2, Database, Loader2, Play, Search } from "lucide-react";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, Product, WorldOverview } from "../lib/types";
import { AdkWebEmbed } from "../components/AdkWebEmbed";
import { AgentArchitectureDiagram } from "../components/EvalDiagrams";
import { GiftGrid } from "../components/GiftGrid";
import { Scoreboard } from "../components/Scoreboard";
import { In, StepHeader } from "../components/shared";
import { COLORS, tint } from "./colors";

const AGENT_CODE = `# Your Personal Gift-Finder Agent (ADK Python)
root_agent = Agent(
    name="hearth_and_ribbon_gift_finder",
    model=Gemini(model="gemini-3.5-flash-lite"),
    instruction="Order 1 gift the friend will actually keep.",
    tools=[
        get_recipient_profile,   # 1. Who is this friend? (allergies & likes)
        get_gift_history,        # 2. What did I already buy them before?
        search_catalog,          # 3. Find items matching budget / ship speed / stock
        get_product_details,     # 4. Read the back-of-box ingredients
        place_order,             # 5. Checkout!
    ],
)`;

const WORKFLOW_CODE = `# Multi-Agent Orchestration (ADK SequentialAgent)
profile_scout = Agent(
    name="profile_scout",
    tools=[get_recipient_profile, get_gift_history],
    output_key="recipient_brief",     # passes a note to Agent 2
)
gift_buyer = Agent(
    name="gift_buyer",
    instruction="Read {recipient_brief}, search catalog, verify details, place_order.",
    tools=[search_catalog, get_product_details, place_order],
)
root_agent = SequentialAgent(
    name="giftshop_team",
    sub_agents=[profile_scout, gift_buyer],
)`;

/**
 * Step 2 · Build the Gift Agent First (Visual-First, Zero Jargon):
 *   2a · Why 5 tools + Why a local SQLite Sandbox DB + Live `adk web` vs Batch Eval
 *   2b · Single Agent (2a) vs 2-Agent Team (2b) + Which one gets tested where + Live `adk web`
 */
export function Step2BuildAgent({
  part,
  overview,
}: {
  part: string;
  overview: WorldOverview;
  holes?: HoleState[];
  onHolesChanged?: (h: HoleState[]) => void;
}) {
  const [query, setQuery] = useState("chocolate");
  const [maxPrice, setMaxPrice] = useState(30);
  const [hits, setHits] = useState<Product[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    setRun(null);
    setShowCode(false);
  }, [part]);

  const testDb = async () => {
    setSearching(true);
    try {
      const r = await api.catalog({ q: query, max_price: maxPrice, in_stock_only: true });
      setHits(r.items.slice(0, 4));
    } finally {
      setSearching(false);
    }
  };

  const runVariant = async (variant: string, split: string) => {
    setBusy(true);
    try {
      setRun(await api.runEval({ source: "variant", variant, split }));
    } finally {
      setBusy(false);
    }
  };

  /* ── 2b · Single Agent vs Multi-Agent Workflow ── */
  if (part === "b") {
    return (
      <div className="space-y-8">
        <StepHeader
          kicker="Step 2b · Multi-Agent Workflow (Orchestration)"
          color={COLORS.purple}
          title="1 Agent vs. a 2-Agent Team — why split, and which one do we test?"
          blurb="A multi-agent workflow splits one big job into specialists. Below is how our 2-agent team works and exactly where we test it."
        />

        {/* Visual Contrast: Single Agent (2a) vs 2-Agent Workflow (2b) + Where Each Is Tested */}
        <In delay={0.06}>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-3xl border-2 border-vibe-blue/45 bg-card p-6 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-black uppercase tracking-widest text-vibe-blue">
                  From Step 2a · Single Agent
                </span>
                <span className="rounded-full bg-vibe-blue/15 px-3 py-0.5 text-xs font-extrabold text-vibe-blue">
                  MAIN STORY AGENT
                </span>
              </div>
              <h3 className="font-display text-2xl">1 Agent Does Everything</h3>
              <p className="text-base text-fg-muted">
                Simpler, faster, zero handoff bugs. One brain holds your address book AND shops the store.
              </p>
              <div className="rounded-2xl bg-overlay px-4 py-3 text-sm font-bold text-vibe-cyan">
                📍 Tested in: Step 3a–3d, Step 4, Step 5 (Hill-Climbing), Step 6
              </div>
            </div>

            <div className="rounded-3xl border-2 border-vibe-purple/50 bg-vibe-purple/5 p-6 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-black uppercase tracking-widest text-vibe-purple">
                  Step 2b · Multi-Agent Workflow
                </span>
                <span className="rounded-full bg-vibe-purple/20 px-3 py-0.5 text-xs font-extrabold text-vibe-purple">
                  SPECIALIST TEAM
                </span>
              </div>
              <h3 className="font-display text-2xl">2 Specialists Pass a Note</h3>
              <p className="text-base text-fg-muted">
                <strong>Why split?</strong> Keeps private data separate (Scout reads address book; Buyer only touches the store). <strong>New risk:</strong> what if the note drops an allergy?!
              </p>
              <div className="rounded-2xl bg-card px-4 py-3 text-sm font-bold text-vibe-purple">
                📍 Tested in: Step 3e (Orchestration Handoff Eval!)
              </div>
            </div>
          </div>
        </In>

        {/* Visual SequentialAgent Pipeline */}
        <In delay={0.1}>
          <AgentArchitectureDiagram multiAgent={true} />
        </In>

        {/* Live `adk web` for the 2-Agent Team! */}
        <In delay={0.14}>
          <AdkWebEmbed
            appName="team_workflow"
            title="Test the 2-Agent Workflow Live in `adk web`"
            samplePrompt="Please buy a birthday chocolate gift for Hannah. My budget is $30 and it needs to arrive within 4 days."
            whatToWatch="profile_scout run FIRST, hand {recipient_brief} to gift_buyer, and gift_buyer place the order!"
          />
        </In>

        {/* Quick Batch Test + Optional Code Peek */}
        <In delay={0.18}>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-hairline bg-card p-5 shadow-xl">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-purple">
                Automated Batch Check (4 Friends)
              </p>
              <p className="mt-1 text-base font-semibold text-fg-muted">
                Or run this exact 2-agent team across 4 friends at once and verify the handoff!
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setShowCode((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-overlay px-4 py-2.5 text-sm font-bold text-fg"
              >
                <Code2 size={15} /> {showCode ? "Hide Code" : "Peek Code (Optional)"}
                {showCode ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              <button
                onClick={() => runVariant("team_fixed", "l08_team4")}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-full bg-vibe-purple px-6 py-2.5 text-sm font-black text-white shadow disabled:opacity-60"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} fill="currentColor" />}
                {busy ? "Running 2-Agent Team..." : "Batch Test 2-Agent Team (4 Friends)"}
              </button>
            </div>
          </div>

          {showCode && (
            <pre className="mt-3 overflow-x-auto rounded-3xl border border-hairline bg-card p-5 font-mono text-sm leading-relaxed text-fg">
              <code>{WORKFLOW_CODE}</code>
            </pre>
          )}
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} title="2-Agent Team Batch Check" showReceipt />
            <GiftGrid cases={run.cases} showReceiptBadge extraMetricKey="handoff" />
          </div>
        )}
      </div>
    );
  }

  /* ── 2a · Build the Personal Gift-Finder: 5 Tools + Why SQLite Sandbox + Live `adk web` vs Batch Eval ── */
  return (
    <div className="space-y-8">
      <StepHeader
        kicker="Step 2a · Build the Gift Agent"
        color={COLORS.blue}
        title="How our Gift Agent thinks — 5 tools, 1 local sandbox DB, and `adk web`."
        blurb="Think of the agent like a human friend shopping for you: it needs 5 simple tools in order, plus a frozen test store so evals stay repeatable."
      />

      {/* 1. Visual: How the 5 Tools Connect (Human Shopping Brain) */}
      <In delay={0.05}>
        <AgentArchitectureDiagram multiAgent={false} />
      </In>

      {/* 2. Plain 5-Step Tool Flow Strip — WHY each tool exists */}
      <In delay={0.09}>
        <div className="rounded-3xl border border-hairline bg-card/90 p-5 md:p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.26em] text-vibe-blue">
              Why These 5 Tools? (Every Tool Prevents 1 Real Mistake!)
            </p>
            <button
              onClick={() => setShowCode((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-overlay px-3.5 py-1.5 text-xs font-bold text-fg"
            >
              <Code2 size={14} /> {showCode ? "Hide Python" : "Peek ADK Python (Optional)"}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { n: "1", ico: "📒", name: "Address Book", fn: "get_recipient_profile", why: "Knows allergies (no nuts!)", c: COLORS.blue },
              { n: "2", ico: "📜", name: "Past Gifts", fn: "get_gift_history", why: "Stops repeat gifts", c: COLORS.purple },
              { n: "3", ico: "🔎", name: "Store Search", fn: "search_catalog", why: "Filters price, days & stock", c: COLORS.cyan },
              { n: "4", ico: "📋", name: "Ingredients", fn: "get_product_details", why: "Reads back-of-box label", c: COLORS.green },
              { n: "5", ico: "🎁", name: "Checkout", fn: "place_order", why: "Buys the final gift", c: COLORS.amber },
            ].map((t) => (
              <div
                key={t.n}
                className="rounded-2xl border bg-overlay p-4"
                style={{ borderColor: tint(t.c, 0.4) }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{t.ico}</span>
                  <span className="font-mono text-xs font-black" style={{ color: t.c }}>STEP {t.n}</span>
                </div>
                <h3 className="mt-2 text-base font-extrabold">{t.name}</h3>
                <p className="mt-0.5 text-sm font-semibold text-fg-muted">{t.why}</p>
                <code className="mt-2 block truncate font-mono text-[11px] text-fg-muted">{t.fn}</code>
              </div>
            ))}
          </div>

          {showCode && (
            <pre className="overflow-x-auto rounded-2xl border border-hairline bg-stage/70 p-4 font-mono text-sm leading-relaxed text-fg">
              <code>{AGENT_CODE}</code>
            </pre>
          )}
        </div>
      </In>

      {/* 3. WHY a Local SQLite Sandbox DB? + Quick Live Query Proof */}
      <In delay={0.13}>
        <div className="rounded-3xl border border-vibe-green/40 bg-vibe-green/5 p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Database size={24} className="mt-1 shrink-0 text-vibe-green" />
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-green">
                  Why Connect a Local SQLite Store DB First?
                </p>
                <h3 className="font-display mt-0.5 text-2xl">
                  Real websites change every minute — evals need a frozen, free sandbox!
                </h3>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3 text-sm font-semibold">
            <div className="rounded-2xl bg-card p-3.5">
              <span className="font-black text-vibe-green">1 · Repeatable Truth:</span> Prices, stock &amp; allergens stay frozen across every test run.
            </div>
            <div className="rounded-2xl bg-card p-3.5">
              <span className="font-black text-vibe-cyan">2 · Fast &amp; Safe:</span> 200 fictional items run in ~2s with zero credit-card risk.
            </div>
            <div className="rounded-2xl bg-card p-3.5">
              <span className="font-black text-vibe-amber">3 · Real-World Ready:</span> Once you score 8/8 here, Step 5c swaps 1 line → live Google Search!
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 pt-1">
            <div className="flex-1 min-w-[180px]">
              <label className="block font-mono text-xs font-bold uppercase text-fg-muted">Try Querying the 200-Item SQLite DB</label>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-card px-4 py-2 text-base text-fg outline-none focus:border-vibe-green"
              />
            </div>
            <div className="w-28">
              <label className="block font-mono text-xs font-bold uppercase text-fg-muted">Max $</label>
              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-hairline bg-card px-3 py-2 text-base font-bold text-fg outline-none"
              />
            </div>
            <button
              onClick={testDb}
              disabled={searching}
              className="inline-flex items-center gap-2 rounded-full bg-vibe-green px-5 py-2.5 text-sm font-black text-black shadow disabled:opacity-60"
            >
              {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              Test DB Search ({overview.product_count} items)
            </button>
          </div>

          {hits && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {hits.map((p) => (
                <div key={p.id} className="rounded-2xl border border-hairline bg-card p-3.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-vibe-cyan">{p.id}</span>
                    <span className="text-sm font-bold text-vibe-amber">★{p.rating} · ${p.price}</span>
                  </div>
                  <p className="mt-1 text-sm font-bold leading-snug">{p.name}</p>
                  <p className="mt-1 text-xs text-fg-muted">Contains: {p.contains.join(", ")}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </In>

      {/* 4. Interactive `adk web` Studio! */}
      <In delay={0.17}>
        <AdkWebEmbed
          appName="workshop"
          title="Test Your Agent Live in `adk web` (1-on-1 Chat & Trace Debugger)"
          samplePrompt="Please buy a birthday chocolate gift for Hannah. My budget is $30 and it needs to arrive within 4 days."
          whatToWatch="each tool call, its arguments, and the agent's final gift note step-by-step!"
        />
      </In>

      {/* 5. `adk web` vs Batch Eval Contrast + Watch Starter Agent Fail */}
      <In delay={0.21}>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-vibe-cyan/35 bg-card p-6 shadow-xl space-y-2">
            <p className="font-mono text-xs font-black uppercase tracking-widest text-vibe-cyan">
              `adk web` vs. Batch Eval — What’s the Difference?
            </p>
            <p className="text-base font-bold text-fg">
              • <code className="text-vibe-cyan">adk web</code> = Manual 1-on-1 chat (great for debugging 1 friend live).
            </p>
            <p className="text-base font-bold text-fg">
              • <span className="text-vibe-red">Batch Eval</span> (button on the right) = Sends requests to multiple friends automatically &amp; grades <code className="text-vibe-green">KEPT</code> / <code className="text-vibe-red">RETURNED</code>!
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border-2 border-vibe-red/45 bg-vibe-red/5 p-6 shadow-xl">
            <div>
              <p className="font-mono text-xs font-black uppercase tracking-widest text-vibe-red">
                Our Story Starting Point · Blind Starter Agent
              </p>
              <h3 className="font-display mt-1 text-2xl">Watch what happens with NO address book!</h3>
              <p className="mt-1 text-sm font-semibold text-fg-muted">
                Runs our starter agent (only basic search + checkout) on 2 friends (Hannah &amp; Mateo) — see why we need Evals!
              </p>
            </div>
            <button
              onClick={() => runVariant("day_one", "basic2")}
              disabled={busy}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-vibe-red px-6 py-3 text-base font-black text-white shadow disabled:opacity-60"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} fill="currentColor" />}
              {busy ? "Running 2 Friends..." : "Run Blind Starter Agent (2 Friends · 3s)"}
            </button>
          </div>
        </div>
      </In>

      {run && (
        <div className="space-y-5">
          <Scoreboard run={run} title="Blind Starter Agent (No Address Book)" />
          <GiftGrid cases={run.cases} />
        </div>
      )}
    </div>
  );
}
