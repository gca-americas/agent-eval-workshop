import { In, StepHeader } from "../components/shared";
import { COLORS, tint } from "./colors";

const RULES = [
  {
    num: "01",
    color: COLORS.green,
    title: "Grade actions, not polite chat.",
    line: "Check what `place_order` actually bought — allergens, budget, stock, shipping, repeats.",
    visual: "🎁 Box → ✓ KEPT / ✕ RETURNED",
  },
  {
    num: "02",
    color: COLORS.cyan,
    title: "Read the tool receipt.",
    line: "Outcome tells you if it landed; trajectory tells you why (and which sub-agent broke it).",
    visual: "👤 Profile → 📋 Details → 🎁 Order",
  },
  {
    num: "03",
    color: COLORS.amber,
    title: "Ask twice (pass^k, not pass@k).",
    line: "A 62% lucky pass@3 can still be a flaky 25% pass^3 for real shoppers.",
    visual: "✓ ✓ ✕  →  pass^3 exposes flakiness",
  },
  {
    num: "04",
    color: COLORS.blue,
    title: "Capabilities beat prompt begging.",
    line: "One lever per cycle: Context (Address Book) → Tools (Filters) → Memory (History).",
    visual: "0.0 → 3.7 → 5.7 → 8.0 / 8",
  },
  {
    num: "05",
    color: COLORS.red,
    title: "Optimizers will game weak metrics.",
    line: "Optimize ★ stars and GEPA invents `rating >= 4.5` — breaking working gifts!",
    visual: "★4.45 → ★4.58 · Kept 8/8 → 6/8",
  },
  {
    num: "06",
    color: COLORS.purple,
    title: "Lock the door & harvest returns.",
    line: "Gate CI on unseen Surprise Guests (`holdout8`), and turn production returns into free tests.",
    visual: "🚪 EXIT 0 · SHIP IT  →  🌍 Live Web",
  },
];

export function Summary() {
  return (
    <div className="space-y-10">
      <StepHeader
        kicker="Step 9 · Summary"
        color={COLORS.purple}
        title="Six rules of agent evaluation."
        blurb="Everything you proved live on Hearth & Ribbon — on one screen."
      />

      <In delay={0.12}>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {RULES.map((r) => (
            <div
              key={r.num}
              className="flex flex-col justify-between rounded-3xl border bg-card p-6 shadow-xl"
              style={{ borderColor: tint(r.color, 0.32) }}
            >
              <div>
                <span
                  className="inline-block rounded-full px-3 py-1 font-mono text-xs font-bold"
                  style={{ background: tint(r.color, 0.14), color: r.color }}
                >
                  RULE {r.num}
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
    </div>
  );
}
