import { useState } from "react";
import { Database, Loader2, Play, RotateCcw, Search, Sparkles, Users } from "lucide-react";
import { api } from "../lib/api";
import type { EvalRunResult, HoleState, Product, WorldOverview } from "../lib/types";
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
        get_recipient_profile,   # Context: your private address book (allergies, likes)
        get_gift_history,        # Memory:  past gifts you already sent them
        search_catalog,          # Tools:   SQLite FTS5 search (budget, speed, stock)
        get_product_details,     # Tools:   full ingredient & material sheet
        place_order,             # Action:  sandboxed order ledger
    ],
)`;

const WORKFLOW_CODE = `# Multi-Agent Orchestration (ADK SequentialAgent)
profile_scout = Agent(
    name="profile_scout",
    tools=[get_recipient_profile, get_gift_history],
    output_key="recipient_brief",     # writes brief into shared Session state
)
gift_buyer = Agent(
    name="gift_buyer",
    instruction="Read {recipient_brief}, search catalog, verify details, place_order.",
    tools=[search_catalog, get_product_details, place_order],
)
root_agent = SequentialAgent(
    name="giftshop_team",
    sub_agents=[profile_scout, gift_buyer],   # Step 1 -> Step 2 handoff
)`;

/**
 * Step 2 · Build the Gift Agent First:
 *   2a · How the Personal Gift-Finder is built (Model + Tools + Live SQLite FTS5 DB check + Day One run)
 *   2b · How Multi-Agent Orchestration & Workflow works (SequentialAgent: profile_scout -> gift_buyer)
 */
export function Step2BuildAgent({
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
  const [query, setQuery] = useState("chocolate treat");
  const [maxPrice, setMaxPrice] = useState(30);
  const [hits, setHits] = useState<Product[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [run, setRun] = useState<EvalRunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [modeBusy, setModeBusy] = useState(false);

  const filledCount = holes.filter((h) => h.state === "filled").length;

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

  const switchMode = async (mode: "starter" | "solution") => {
    setModeBusy(true);
    try {
      const names = holes.map((h) => h.name);
      const r = mode === "starter" ? await api.resetHoles(names) : await api.fillHoles(names);
      onHolesChanged(r.holes);
    } finally {
      setModeBusy(false);
    }
  };

  if (part === "b") {
    return (
      <div className="space-y-9">
        <StepHeader
          kicker="Step 2b · Agent Orchestration & Workflow"
          color={COLORS.blue}
          title="How a multi-agent workflow hands off work."
          blurb="Sometimes one agent splits into specialists: `profile_scout` gathers allergies & past gifts, then hands `{recipient_brief}` to `gift_buyer`."
        />

        {/* Visual SequentialAgent Workflow Diagram */}
        <In delay={0.1}>
          <div className="mx-auto max-w-5xl rounded-3xl border border-hairline bg-card p-6 md:p-8 shadow-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.28em] text-vibe-blue">
              ADK SequentialAgent Pipeline (`app/agent.py`)
            </p>
            <svg viewBox="0 0 760 175" className="mt-4 h-auto w-full text-fg">
              <defs>
                <marker id="wf-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill={COLORS.cyan} />
                </marker>
              </defs>

              <rect x="8" y="45" width="120" height="72" rx="14" fill="var(--overlay)" stroke="var(--hairline)" strokeWidth="1.5" />
              <text x="68" y="75" fontSize="13.5" fontWeight="800" textAnchor="middle" fill="currentColor">Shopper</text>
              <text x="68" y="96" fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill="var(--fg-muted)">request</text>

              <line x1="128" y1="81" x2="162" y2="81" stroke={COLORS.cyan} strokeWidth="2" markerEnd="url(#wf-arr)" />

              <rect x="166" y="28" width="186" height="106" rx="16" fill={tint(COLORS.blue, 0.12)} stroke={COLORS.blue} strokeWidth="1.8" />
              <text x="259" y="56" fontSize="14.5" fontWeight="800" textAnchor="middle" fill={COLORS.blue}>1 · profile_scout</text>
              <text x="259" y="79" fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill="currentColor">get_recipient_profile</text>
              <text x="259" y="98" fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill="currentColor">get_gift_history</text>
              <text x="259" y="121" fontSize="11" fontFamily="var(--font-mono)" textAnchor="middle" fill={COLORS.cyan}>writes {"{recipient_brief}"}</text>

              <line x1="352" y1="81" x2="404" y2="81" stroke={COLORS.cyan} strokeWidth="2" markerEnd="url(#wf-arr)" />
              <text x="378" y="68" fontSize="11" fontFamily="var(--font-mono)" textAnchor="middle" fill={COLORS.amber}>state</text>

              <rect x="408" y="28" width="196" height="106" rx="16" fill={tint(COLORS.purple, 0.12)} stroke={COLORS.purple} strokeWidth="1.8" />
              <text x="506" y="56" fontSize="14.5" fontWeight="800" textAnchor="middle" fill={COLORS.purple}>2 · gift_buyer</text>
              <text x="506" y="79" fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill="currentColor">search_catalog (SQLite)</text>
              <text x="506" y="98" fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill="currentColor">get_product_details</text>
              <text x="506" y="121" fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill={COLORS.green}>place_order()</text>

              <line x1="604" y1="81" x2="638" y2="81" stroke={COLORS.cyan} strokeWidth="2" markerEnd="url(#wf-arr)" />

              <rect x="642" y="45" width="110" height="72" rx="14" fill={tint(COLORS.green, 0.12)} stroke={COLORS.green} strokeWidth="1.6" />
              <text x="697" y="75" fontSize="13.5" fontWeight="800" textAnchor="middle" fill={COLORS.green}>Gift Box</text>
              <text x="697" y="96" fontSize="11.5" fontFamily="var(--font-mono)" textAnchor="middle" fill="currentColor">Kept / 8</text>
            </svg>
          </div>
        </In>

        <In delay={0.2}>
          <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div className="overflow-hidden rounded-3xl border border-hairline bg-card">
              <div className="border-b border-hairline bg-overlay px-5 py-3 font-mono text-xs font-bold text-vibe-blue">
                app/agent.py · SequentialAgent orchestration
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-sm leading-relaxed text-fg">
                <code>{WORKFLOW_CODE}</code>
              </pre>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-vibe-purple/35 bg-vibe-purple/5 p-6">
              <div>
                <div className="flex items-center gap-2.5 text-vibe-purple">
                  <Users size={24} />
                  <h3 className="font-display text-2xl">Why this matters for Eval</h3>
                </div>
                <p className="mt-3 text-base text-fg-muted">
                  Every event in ADK’s trace carries an <code className="font-mono font-bold text-fg">author</code> tag (<code className="font-mono text-vibe-blue">profile_scout</code> vs <code className="font-mono text-vibe-purple">gift_buyer</code>).
                </p>
                <p className="mt-2 text-base text-fg-muted">
                  In Step 3d you’ll see how an eval catches <code className="font-mono font-bold text-vibe-red">profile_scout</code> dropping Hannah’s allergy during handoff!
                </p>
              </div>
              <button
                onClick={() => runVariant("team_fixed", "l08_team4")}
                disabled={busy}
                className="mt-5 inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-vibe-purple px-6 py-3.5 text-base font-bold text-white shadow-lg disabled:opacity-60"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} fill="currentColor" />}
                {busy ? "Running 2-Agent Team..." : "Run 2-Agent Team Live (4 Cases)"}
              </button>
            </div>
          </div>
        </In>

        {run && (
          <div className="space-y-5">
            <Scoreboard run={run} title="2-Agent Workflow Live Run" showReceipt />
            <GiftGrid cases={run.cases} showReceiptBadge extraMetricKey="handoff" />
          </div>
        )}
      </div>
    );
  }

  /* ── 2a: Personal Gift-Finder Architecture + SQLite De-Risk + Day One Run ── */
  return (
    <div className="space-y-9">
      <StepHeader
        kicker="Step 2a · Build the Personal Gift-Finder"
        color={COLORS.blue}
        title="How our personal gift-finder agent works."
        blurb="Not a store chatbot — your personal assistant with your address book, past gifts, and a 200-item SQLite FTS5 catalog (swappable in 1 line to Google Search)."
      />

      {/* Visual Architecture Diagram FIRST */}
      <In delay={0.06}>
        <AgentArchitectureDiagram multiAgent={false} />
      </In>

      {/* Agent Anatomy: Architecture + Exact ADK Code */}
      <In delay={0.1}>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-vibe-cyan">
              3 Building Blocks of the Agent
            </p>
            <div className="mt-4 space-y-3">
              {[
                { label: "1 · Model", val: "gemini-3.5-flash-lite", desc: "Fast (2.6s/case), 0 dropped cases across 192+ runs.", color: COLORS.cyan },
                { label: "2 · Context & Memory Tools", val: "get_recipient_profile · get_gift_history", desc: "Your private 10-friend address book & past gift ledger.", color: COLORS.blue },
                { label: "3 · Store Tools (SQLite FTS5)", val: "search_catalog · get_product_details · place_order", desc: "Queries 200 fictional items locally — 1 line swaps to google_search.", color: COLORS.green },
              ].map((row) => (
                <div
                  key={row.label}
                  className="rounded-2xl border bg-overlay p-4"
                  style={{ borderColor: tint(row.color, 0.35) }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-extrabold" style={{ color: row.color }}>{row.label}</span>
                    <code className="font-mono text-xs font-bold text-fg">{row.val}</code>
                  </div>
                  <p className="mt-1 text-sm text-fg-muted">{row.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-hairline bg-card shadow-xl">
            <div className="border-b border-hairline bg-overlay px-5 py-3 font-mono text-xs font-bold text-vibe-blue">
              workshop/agent.py · ADK Agent definition
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-sm leading-relaxed text-fg">
              <code>{AGENT_CODE}</code>
            </pre>
          </div>
        </div>
      </In>

      {/* De-Risk Check: Live SQLite FTS5 Search Proof */}
      <In delay={0.18}>
        <div className="rounded-3xl border border-vibe-green/35 bg-vibe-green/5 p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Database size={24} className="text-vibe-green" />
              <div>
                <h3 className="font-display text-2xl">Live DB De-Risk: Can the agent really find gifts in SQLite?</h3>
                <p className="text-base text-fg-muted">
                  Test the exact SQLite FTS5 tool (`search_catalog`) over all {overview.product_count} JSON/SQLite products right now.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block font-mono text-xs font-bold uppercase text-fg-muted">Search Query</label>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="mt-1 w-full rounded-xl border border-hairline bg-card px-4 py-2.5 text-base text-fg outline-none focus:border-vibe-green"
              />
            </div>
            <div className="w-32">
              <label className="block font-mono text-xs font-bold uppercase text-fg-muted">Max Price $</label>
              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-hairline bg-card px-4 py-2.5 text-base font-bold text-fg outline-none"
              />
            </div>
            <button
              onClick={testDb}
              disabled={searching}
              className="inline-flex items-center gap-2 rounded-full bg-vibe-green px-6 py-2.5 text-base font-bold text-black shadow disabled:opacity-60"
            >
              {searching ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
              Query SQLite DB
            </button>
          </div>

          {hits && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {hits.map((p) => (
                <div key={p.id} className="rounded-2xl border border-hairline bg-card p-4">
                  <div className="flex justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-vibe-cyan">{p.id}</span>
                    <span className="text-sm font-bold text-vibe-amber">★{p.rating} · ${p.price}</span>
                  </div>
                  <p className="mt-1 text-base font-bold leading-snug">{p.name}</p>
                  <p className="mt-1.5 text-xs text-fg-muted">Contains: {p.contains.join(", ")}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </In>

      {/* Run Day-One Agent Live + Mode Toggle */}
      <In delay={0.24}>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-3xl border border-vibe-red/40 bg-vibe-red/5 p-6">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-red">Watch Day One Fail</p>
              <h3 className="font-display mt-1 text-2xl">Before we add evals or capabilities...</h3>
              <p className="mt-1 text-base text-fg-muted">
                Day One only has basic search + order. Watch it send hazelnut truffles to Hannah and leather to vegan Mateo.
              </p>
            </div>
            <button
              onClick={() => runVariant("day_one", "basic2")}
              disabled={busy}
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-vibe-red px-6 py-3 text-base font-bold text-white shadow disabled:opacity-60"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} fill="currentColor" />}
              Run Day One Live (3s)
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-6">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-purple">
                Sandbox Mode · {filledCount}/{holes.length} Edits Filled
              </p>
              <h3 className="font-display mt-1 text-2xl">Hands-On or Demo Mode?</h3>
              <p className="mt-1 text-base text-fg-muted">
                Carve all 9 edits to code along step-by-step, or keep all 9 filled for instant live demos.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                onClick={() => switchMode("starter")}
                disabled={modeBusy || filledCount === 0}
                className="inline-flex items-center gap-2 rounded-full border border-hairline bg-overlay px-4 py-2.5 text-sm font-bold text-fg disabled:opacity-45"
              >
                <RotateCcw size={15} /> Start Fresh (Carve All)
              </button>
              <button
                onClick={() => switchMode("solution")}
                disabled={modeBusy || filledCount === holes.length}
                className="inline-flex items-center gap-2 rounded-full bg-vibe-purple px-4 py-2.5 text-sm font-bold text-white disabled:opacity-45"
              >
                <Sparkles size={15} /> Fill All (Demo Mode)
              </button>
            </div>
          </div>
        </div>
      </In>

      {run && (
        <div className="space-y-5">
          <Scoreboard run={run} />
          <GiftGrid cases={run.cases} />
        </div>
      )}
    </div>
  );
}
