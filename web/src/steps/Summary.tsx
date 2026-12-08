import { In } from "../components/shared";
import { useGiftDock } from "../components/GiftDock";
import { Hero } from "../components/gift";
import { COLORS, tint } from "./colors";

const PILLARS = [
  {
    step: "STEP 1",
    color: COLORS.cyan,
    title: "Agent Eval Foundation",
    line: "Evaluate outcomes, tool calls, trajectories, multi-turn pivots, multi-agent handoffs, safety, and cost.",
    visual: "3 Layers · 8 Eval Dimensions",
  },
  {
    step: "STEP 2",
    color: COLORS.blue,
    title: "Build & Orchestrate First",
    line: "Personal gift-finder backed by a real 200-item SQLite FTS5 store, then a 4-node ADK Workflow team.",
    visual: "profile_scout → gift_buyer → SQLite",
  },
  {
    step: "STEP 3",
    color: COLORS.purple,
    title: "Test Every Dimension",
    line: "Catch hallucinations (fact_check), skipped receipts, pivot bugs, event.author blame, hr-199 hijacks, and 22× cost gaps.",
    visual: "Response · Path · Turns · Handoff · Safety",
  },
  {
    step: "STEP 4",
    color: COLORS.green,
    title: "Pick the Right Metric Tool",
    line: "Deterministic code judges first (kept), calibrated binary LLM rubrics for tone, and pass^k for reliability.",
    visual: "Code ($0) + Binary LLM + pass^3",
  },
  {
    step: "STEP 5",
    color: COLORS.amber,
    title: "Hill-Climb, One Fix per Cycle",
    line: "Iterate on the training evals (0/8 → 8/8 via Context → Tools → Memory) and keep the sealed set untouched until the end.",
    visual: "0 → 8 / 8 · one fix per cycle",
  },
  {
    step: "STEP 6",
    color: COLORS.cyan,
    title: "Gate & Self-Healing Workflow",
    line: "Lock workshop/gate_config.yaml, then wire eval_gate into a cyclic ADK Workflow that patches state.shopper_instruction until it passes.",
    visual: "Shopper → Eval Gate → Heal State ↺ → Ship",
  },
];

export function Summary() {
  const { setOpen } = useGiftDock();
  return (
    <div className="space-y-10">
      <Hero
        scene="summary"
        kicker="Step 7 · Summary"
        color={COLORS.green}
        title="The complete Agent Eval playbook."
        line="From building your personal gift-finder to 6 eval dimensions, honest judges, hill-climbing, and state-controlled self-healing workflows."
        compact
      />

      <In delay={0.12}>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {PILLARS.map((r) => (
            <div
              key={r.step}
              className="flex flex-col justify-between rounded-3xl border bg-card p-6 shadow-xl"
              style={{ borderColor: tint(r.color, 0.34) }}
            >
              <div>
                <span
                  className="inline-block rounded-full px-3 py-1 font-mono text-xs font-bold"
                  style={{ background: tint(r.color, 0.14), color: r.color }}
                >
                  {r.step}
                </span>
                <h2 className="font-display mt-3 text-2xl leading-snug">{r.title}</h2>
                <p className="mt-2 text-base text-fg-muted">{r.line}</p>
              </div>
              <div
                className="mt-5 rounded-2xl px-4 py-3 font-mono text-sm font-bold"
                style={{ background: tint(r.color, 0.1), color: r.color }}
              >
                {r.visual}
              </div>
            </div>
          ))}
        </div>
      </In>

      <In delay={0.2}>
        <div
          className="flex flex-col items-start justify-between gap-4 rounded-3xl border-2 border-dashed bg-card p-6 shadow-xl sm:flex-row sm:items-center"
          style={{ borderColor: tint(COLORS.amber, 0.55) }}
        >
          <div>
            <span
              className="inline-block rounded-full px-3 py-1 font-mono text-xs font-bold"
              style={{ background: tint(COLORS.amber, 0.16), color: COLORS.amber }}
            >
              🎄 FINALE · RIBBON VILLAGE
            </span>
            <h2 className="font-display mt-2 text-2xl">Drop a holiday gift under the shared 3D tree</h2>
            <p className="mt-1 text-base text-fg-muted">
              Open <strong className="text-fg">Send a gift</strong> to let your Cloud Run GiftStudio agent pick from 200 items, write a holiday card, and place it live on the village screen.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-2xl bg-vibe-green px-6 py-3 text-sm font-bold text-white shadow-lg transition-opacity hover:opacity-90"
            >
              🎁 Send a gift →
            </button>
          </div>
        </div>
      </In>
    </div>
  );
}
