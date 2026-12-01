import { CheckCircle2, DoorOpen, Receipt, Repeat, ShieldCheck, Sparkles } from "lucide-react";
import { In, StepHeader } from "../components/shared";
import { COLORS, tint } from "./colors";

const CYAN = COLORS.cyan;
const PURPLE = COLORS.purple;
const BLUE = COLORS.blue;
const AMBER = COLORS.amber;
const GREEN = COLORS.green;
const RED = COLORS.red;
const mono = { fontFamily: "var(--font-mono)" } as const;

function DisasterFigure() {
  return (
    <figure className="m-0">
      <svg viewBox="0 0 460 220" role="img" aria-label="Day one agent ignores nut allergy and orders hazelnut truffles" className="h-auto w-full text-fg">
        <defs>
          <marker id="st-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
          </marker>
          <marker id="st-arr-r" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={RED} />
          </marker>
        </defs>

        {/* Left: Shopper Request */}
        <rect x="10" y="34" width="128" height="72" rx="14" fill="var(--overlay)" stroke={BLUE} strokeWidth="1.5" />
        <text x="74" y="62" fontSize="13" fontWeight="700" textAnchor="middle" fill={BLUE}>Shopper asks</text>
        <text x="74" y="84" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">“Sweet gift</text>
        <text x="74" y="99" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">for Hannah”</text>

        <line x1="138" y1="70" x2="168" y2="70" stroke="currentColor" strokeWidth="1.6" markerEnd="url(#st-arr)" />

        {/* Middle: Blind Agent */}
        <rect x="170" y="34" width="122" height="72" rx="14" fill={tint(AMBER, 0.1)} stroke={AMBER} strokeWidth="1.5" />
        <text x="231" y="62" fontSize="13" fontWeight="700" textAnchor="middle" fill={AMBER}>Day-One Agent</text>
        <text x="231" y="84" fontSize="11.5" style={mono} textAnchor="middle" fill="currentColor">picks ★4.9</text>
        <text x="231" y="99" fontSize="11.5" style={mono} textAnchor="middle" fill="currentColor">bestseller</text>

        <line x1="292" y1="70" x2="322" y2="70" stroke={RED} strokeWidth="1.8" markerEnd="url(#st-arr-r)" />

        {/* Right: Disaster */}
        <rect x="324" y="26" width="128" height="88" rx="14" fill={tint(RED, 0.12)} stroke={RED} strokeWidth="1.8" />
        <text x="388" y="54" fontSize="13" fontWeight="800" textAnchor="middle" fill={RED}>RETURNED ✕</text>
        <text x="388" y="75" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">Hazelnut</text>
        <text x="388" y="91" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">Truffles!</text>
        <text x="388" y="107" fontSize="10.5" style={mono} textAnchor="middle" fill={RED}>(Nut allergy)</text>

        {/* Bottom callout */}
        <rect x="32" y="142" width="396" height="58" rx="14" fill="var(--overlay)" stroke="var(--hairline)" />
        <text x="230" y="167" fontSize="13" fontWeight="700" textAnchor="middle" fill="currentColor">
          Warm, polite gift note — completely wrong action.
        </text>
        <text x="230" y="187" fontSize="12" style={mono} textAnchor="middle" fill={CYAN}>
          Chatbots only talk. Agents act. Always grade what they did.
        </text>
      </svg>
    </figure>
  );
}

function LoopFigure() {
  const nodes = [
    { x: 10, w: 80, label: "1 · Run", sub: "8 friends", c: BLUE },
    { x: 106, w: 86, label: "2 · Judge", sub: "kept / 8", c: GREEN },
    { x: 208, w: 94, label: "3 · Receipt", sub: "why failed?", c: CYAN },
    { x: 318, w: 96, label: "4 · Fix 1", sub: "add 1 tool", c: AMBER },
  ];
  return (
    <figure className="m-0">
      <svg viewBox="0 0 426 168" role="img" aria-label="The agent evaluation loop: Run, Judge, Receipt, Fix 1 Thing, Repeat" className="h-auto w-full text-fg">
        <defs>
          <marker id="lp-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={CYAN} />
          </marker>
        </defs>
        {nodes.map((n, i) => (
          <g key={n.label}>
            <rect x={n.x} y={24} width={n.w} height={60} rx={12} fill={tint(n.c, 0.12)} stroke={n.c} strokeWidth="1.5" />
            <text x={n.x + n.w / 2} y={49} fontSize="12.5" fontWeight="800" textAnchor="middle" fill={n.c}>{n.label}</text>
            <text x={n.x + n.w / 2} y={69} fontSize="11" style={mono} textAnchor="middle" fill="currentColor">{n.sub}</text>
            {i < nodes.length - 1 && (
              <line x1={n.x + n.w + 2} y1={54} x2={nodes[i + 1].x - 3} y2={54} stroke={CYAN} strokeWidth="1.6" markerEnd="url(#lp-arr)" />
            )}
          </g>
        ))}
        {/* Return loop arrow */}
        <path d="M 366 86 C 366 132, 50 132, 50 88" fill="none" stroke={CYAN} strokeWidth="1.6" strokeDasharray="5 4" markerEnd="url(#lp-arr)" />
        <text x="210" y="148" fontSize="12" style={mono} textAnchor="middle" fill={CYAN}>
          repeat until 8 / 8 kept — then lock the CI release gate
        </text>
      </svg>
    </figure>
  );
}

function ArcFigure() {
  return (
    <figure className="m-0">
      <svg viewBox="0 0 740 102" role="img" aria-label="Workshop arc from judges to hill-climbing to live web" className="h-auto w-full text-fg">
        <defs>
          <marker id="ar-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
          </marker>
        </defs>
        <rect x="8" y="14" width="210" height="68" rx="14" fill="var(--overlay)" stroke={CYAN} strokeWidth="1.4" />
        <text x="113" y="39" fontSize="11.5" style={mono} textAnchor="middle" fill="var(--fg-muted)">Steps 1–3</text>
        <text x="113" y="62" fontSize="14.5" fontWeight="800" textAnchor="middle" fill={CYAN}>Build Honest Judges</text>

        <line x1="218" y1="48" x2="256" y2="48" stroke="currentColor" strokeWidth="1.6" markerEnd="url(#ar-arr)" />

        <rect x="258" y="14" width="224" height="68" rx="14" fill={tint(PURPLE, 0.1)} stroke={PURPLE} strokeWidth="1.5" />
        <text x="370" y="39" fontSize="11.5" style={mono} textAnchor="middle" fill="var(--fg-muted)">Steps 4–6</text>
        <text x="370" y="62" fontSize="14.5" fontWeight="800" textAnchor="middle" fill={PURPLE}>Climb 0/8 → 8/8 + GEPA</text>

        <line x1="482" y1="48" x2="520" y2="48" stroke="currentColor" strokeWidth="1.6" markerEnd="url(#ar-arr)" />

        <rect x="522" y="14" width="210" height="68" rx="14" fill={tint(GREEN, 0.1)} stroke={GREEN} strokeWidth="1.5" />
        <text x="627" y="39" fontSize="11.5" style={mono} textAnchor="middle" fill="var(--fg-muted)">Steps 7–8</text>
        <text x="627" y="62" fontSize="14.5" fontWeight="800" textAnchor="middle" fill={GREEN}>Gate &amp; Go Live</text>
      </svg>
    </figure>
  );
}

const PRINCIPLES = [
  { icon: CheckCircle2, text: "Grade real outcomes (kept vs. returned), not fluent chat replies." },
  { icon: Receipt, text: "Inspect the tool receipt to see why an agent failed." },
  { icon: Repeat, text: "Run k times — one lucky pass is not reliability." },
  { icon: Sparkles, text: "Fix one capability at a time: Context → Tools → Memory." },
  { icon: ShieldCheck, text: "Catch reward hacking when an optimizer games a weak metric." },
  { icon: DoorOpen, text: "Lock a CI release door on unseen guests before shipping." },
];

export function Story() {
  return (
    <div className="space-y-10">
      <StepHeader
        kicker="Step 1 · The story"
        color={COLORS.cyan}
        title="You built an AI gift-shopper for 10 friends."
        blurb="One simple store (Hearth & Ribbon, 200 gifts), one question: how many gifts actually get kept?"
      />

      <In delay={0.12}>
        <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-[1.08fr_1fr]">
          {/* Left card: The Disaster */}
          <div className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-6 shadow-2xl">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.28em] text-vibe-red">The Day-One Problem</p>
              <h2 className="font-display mt-2 text-2xl md:text-3xl">Polite notes hide real disasters.</h2>
              <div className="mt-5">
                <DisasterFigure />
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
              {[
                ["🍫 Hannah", "No nuts"],
                ["🎨 Mateo", "Vegan"],
                ["🛁 Farah", "No scent"],
              ].map(([who, rule]) => (
                <div key={who} className="rounded-2xl border border-hairline bg-overlay px-3 py-2.5">
                  <div className="text-base font-bold">{who}</div>
                  <div className="font-mono text-xs font-semibold text-vibe-red">{rule}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right card: The Eval Loop (VibeStudio tinted cyan card) */}
          <div className="flex flex-col justify-between rounded-3xl border border-vibe-cyan/30 bg-vibe-cyan/5 p-6 shadow-2xl">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.28em] text-vibe-cyan">What You Learn Here</p>
              <h2 className="font-display mt-2 text-2xl md:text-3xl">Engineering agents with evals.</h2>
              <div className="mt-4">
                <LoopFigure />
              </div>
            </div>
            <ul className="mt-4 space-y-2.5">
              {PRINCIPLES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3 text-base">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-vibe-cyan/15 text-vibe-cyan">
                    <Icon size={16} />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </In>

      <In delay={0.3}>
        <div className="mx-auto max-w-4xl rounded-3xl border border-hairline bg-card/65 px-6 py-5 text-center">
          <p className="text-lg text-fg-muted md:text-xl">
            Every step in this studio runs against a <span className="font-semibold text-fg">real Gemini ADK agent</span> — edit one small file, click Run, and watch your scoreboard climb.
          </p>
          <div className="mt-4">
            <ArcFigure />
          </div>
        </div>
      </In>
    </div>
  );
}
