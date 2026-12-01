import { COLORS, tint } from "../steps/colors";

const C = COLORS;
const mono = { fontFamily: "var(--font-mono)" } as const;

/**
 * 1. THE STORYLINE (4-panel visual comic strip — explains the entire workshop in 5 seconds)
 */
export function StorylineDiagram() {
  const panels = [
    {
      num: "1 · THE GOAL",
      emoji: "🎄",
      title: "8 Friends Need Gifts",
      lines: ["Hannah: no nuts", "Mateo: vegan", "Farah: no scent"],
      color: C.cyan,
    },
    {
      num: "2 · THE STORE",
      emoji: "🏪",
      title: "Hearth & Ribbon",
      lines: ["200 fictional items", "Hidden allergens", "Budget & ship traps"],
      color: C.blue,
    },
    {
      num: "3 · DAY ONE FAIL",
      emoji: "🍫",
      title: "Polite Disaster!",
      lines: ["AI picks ★4.9 Truffles", "Lovely card, wrong box", "Hannah RETURNS it!"],
      color: C.red,
    },
    {
      num: "4 · YOUR MISSION",
      emoji: "📈",
      title: "Climb 0/8 → 8/8",
      lines: ["Build honest judges", "Add 3 capabilities", "Ship & go live!"],
      color: C.green,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl rounded-3xl border border-hairline bg-card/85 p-5 md:p-7 shadow-2xl">
      <div className="grid gap-4 md:grid-cols-4">
        {panels.map((p, idx) => (
          <div key={p.num} className="relative flex flex-col">
            <div
              className="flex h-full flex-col justify-between rounded-2xl border-2 bg-overlay p-5"
              style={{ borderColor: tint(p.color, 0.45), background: tint(p.color, 0.06) }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold tracking-widest" style={{ color: p.color }}>
                    {p.num}
                  </span>
                  <span className="text-3xl">{p.emoji}</span>
                </div>
                <h3 className="font-display mt-3 text-xl md:text-2xl">{p.title}</h3>
              </div>
              <ul className="mt-4 space-y-1.5 text-sm font-semibold text-fg-muted">
                {p.lines.map((l) => (
                  <li key={l} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.color }} />
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
            </div>
            {idx < 3 && (
              <span className="pointer-events-none hidden md:flex absolute -right-3.5 top-1/2 z-10 h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-hairline bg-card text-sm font-black text-fg-muted">
                →
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * 2. AGENT ARCHITECTURE DIAGRAM (Personal Gift-Finder + SQLite Store + 1-line Google Search swap)
 */
export function AgentArchitectureDiagram({ multiAgent = false }: { multiAgent?: boolean }) {
  return (
    <figure className="m-0 rounded-3xl border border-hairline bg-card/90 p-5 md:p-7 shadow-2xl">
      <svg viewBox="0 0 820 260" role="img" aria-label="Personal Gift-Finder Architecture Diagram" className="h-auto w-full text-fg">
        <defs>
          <marker id="ag-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={C.cyan} />
          </marker>
          <marker id="ag-arr-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={C.green} />
          </marker>
        </defs>

        {/* Left Column: Your Private Context & Memory */}
        <rect x="14" y="20" width="205" height="96" rx="16" fill={tint(C.blue, 0.1)} stroke={C.blue} strokeWidth="1.8" />
        <text x="116" y="48" fontSize="14" fontWeight="800" textAnchor="middle" fill={C.blue}>📒 Address Book</text>
        <text x="116" y="72" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">get_recipient_profile</text>
        <text x="116" y="95" fontSize="11.5" textAnchor="middle" fill="var(--fg-muted)">10 friends · allergies &amp; likes</text>

        <rect x="14" y="142" width="205" height="96" rx="16" fill={tint(C.purple, 0.1)} stroke={C.purple} strokeWidth="1.8" />
        <text x="116" y="170" fontSize="14" fontWeight="800" textAnchor="middle" fill={C.purple}>📜 Past Gifts</text>
        <text x="116" y="194" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">get_gift_history</text>
        <text x="116" y="217" fontSize="11.5" textAnchor="middle" fill="var(--fg-muted)">Memory · never repeat gifts</text>

        {/* Arrows into Center Agent */}
        <line x1="219" y1="68" x2="274" y2="104" stroke={C.cyan} strokeWidth="2" markerEnd="url(#ag-arr)" />
        <line x1="219" y1="190" x2="274" y2="152" stroke={C.cyan} strokeWidth="2" markerEnd="url(#ag-arr)" />

        {/* Center: Personal Gift-Finder (Single OR 2-Agent Team) */}
        {!multiAgent ? (
          <g>
            <rect x="278" y="42" width="250" height="174" rx="22" fill={tint(C.cyan, 0.1)} stroke={C.cyan} strokeWidth="2.2" />
            <text x="403" y="78" fontSize="16" fontWeight="900" textAnchor="middle" fill={C.cyan}>🤖 Personal Gift-Finder</text>
            <text x="403" y="104" fontSize="12.5" style={mono} textAnchor="middle" fill="currentColor">Gemini 3.5 Flash-Lite</text>
            <rect x="304" y="122" width="198" height="32" rx="10" fill="var(--card)" stroke="var(--hairline)" />
            <text x="403" y="143" fontSize="12" style={mono} textAnchor="middle" fill={C.amber}>1. Check friend + history</text>
            <rect x="304" y="164" width="198" height="32" rx="10" fill="var(--card)" stroke="var(--hairline)" />
            <text x="403" y="185" fontSize="12" style={mono} textAnchor="middle" fill={C.green}>2. Search → Verify → Order</text>
          </g>
        ) : (
          <g>
            <rect x="278" y="20" width="250" height="220" rx="22" fill={tint(C.purple, 0.08)} stroke={C.purple} strokeWidth="2" strokeDasharray="6 4" />
            <text x="403" y="44" fontSize="12.5" style={mono} fontWeight="800" textAnchor="middle" fill={C.purple}>ADK SequentialAgent</text>
            <rect x="298" y="58" width="210" height="64" rx="14" fill={tint(C.blue, 0.14)} stroke={C.blue} strokeWidth="1.6" />
            <text x="403" y="84" fontSize="14.5" fontWeight="800" textAnchor="middle" fill={C.blue}>Agent 1 · profile_scout</text>
            <text x="403" y="106" fontSize="11.5" style={mono} textAnchor="middle" fill="currentColor">writes {"{recipient_brief}"}</text>
            <line x1="403" y1="122" x2="403" y2="154" stroke={C.cyan} strokeWidth="2" markerEnd="url(#ag-arr)" />
            <rect x="298" y="158" width="210" height="64" rx="14" fill={tint(C.green, 0.14)} stroke={C.green} strokeWidth="1.6" />
            <text x="403" y="184" fontSize="14.5" fontWeight="800" textAnchor="middle" fill={C.green}>Agent 2 · gift_buyer</text>
            <text x="403" y="206" fontSize="11.5" style={mono} textAnchor="middle" fill="currentColor">search · verify · place_order</text>
          </g>
        )}

        {/* Arrows out to Store */}
        <line x1="528" y1="95" x2="584" y2="70" stroke={C.green} strokeWidth="2" markerEnd="url(#ag-arr-g)" />
        <line x1="528" y1="162" x2="584" y2="188" stroke={C.amber} strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#ag-arr)" />

        {/* Right Column: Store DB + 1-Line Swap */}
        <rect x="588" y="20" width="218" height="104" rx="16" fill={tint(C.green, 0.1)} stroke={C.green} strokeWidth="1.8" />
        <text x="697" y="48" fontSize="14" fontWeight="800" textAnchor="middle" fill={C.green}>🏪 SQLite Store (200 items)</text>
        <text x="697" y="72" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">search_catalog (FTS5)</text>
        <text x="697" y="92" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">get_product_details</text>
        <text x="697" y="112" fontSize="11.5" textAnchor="middle" fill="var(--fg-muted)">Fast, deterministic, $0</text>

        <rect x="588" y="142" width="218" height="96" rx="16" fill={tint(C.amber, 0.1)} stroke={C.amber} strokeWidth="1.8" strokeDasharray="6 4" />
        <text x="697" y="170" fontSize="14" fontWeight="800" textAnchor="middle" fill={C.amber}>🌍 Live Google Search</text>
        <text x="697" y="194" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">1-line swap in Step 5c</text>
        <text x="697" y="216" fontSize="11.5" textAnchor="middle" fill="var(--fg-muted)">Real stores · real prices</text>
      </svg>
    </figure>
  );
}

/**
 * 3. THREE JUDGES DIAGRAM (Why we combine Code + Trajectory + Calibrated LLM Judge)
 */
export function ThreeJudgesDiagram() {
  return (
    <figure className="m-0 rounded-3xl border border-hairline bg-card/90 p-5 md:p-7 shadow-2xl">
      <p className="mb-3 text-center font-mono text-xs font-bold uppercase tracking-[0.28em] text-vibe-cyan">
        Same Order (Hazelnut Truffles → Nut-Allergic Hannah) · 3 Different Judges
      </p>
      <svg viewBox="0 0 800 205" role="img" aria-label="Three judges scoring the hazelnut truffle disaster" className="h-auto w-full text-fg">
        <defs>
          <marker id="jg-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
          </marker>
        </defs>

        {/* Left: Input Event */}
        <rect x="10" y="55" width="180" height="92" rx="16" fill={tint(C.red, 0.1)} stroke={C.red} strokeWidth="1.8" />
        <text x="100" y="84" fontSize="14" fontWeight="800" textAnchor="middle" fill={C.red}>🍫 Bad Order</text>
        <text x="100" y="106" fontSize="12" style={mono} textAnchor="middle" fill="currentColor">hr-001 Truffles</text>
        <text x="100" y="128" fontSize="11.5" textAnchor="middle" fill="var(--fg-muted)">“Warm birthday note!”</text>

        {/* 3 branches */}
        <line x1="190" y1="84" x2="262" y2="38" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.6" markerEnd="url(#jg-arr)" />
        <line x1="190" y1="101" x2="262" y2="101" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.6" markerEnd="url(#jg-arr)" />
        <line x1="190" y1="118" x2="262" y2="164" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.6" markerEnd="url(#jg-arr)" />

        {/* Judge 1: Deterministic Code */}
        <rect x="266" y="10" width="320" height="54" rx="14" fill={tint(C.green, 0.1)} stroke={C.green} strokeWidth="1.6" />
        <text x="284" y="34" fontSize="14" fontWeight="800" fill={C.green}>1 · Code Judge (`kept.py`)</text>
        <text x="284" y="53" fontSize="11.5" style={mono} fill="currentColor">checks allergies, budget, stock</text>
        <rect x="606" y="14" width="182" height="46" rx="12" fill={tint(C.green, 0.16)} stroke={C.green} strokeWidth="1.5" />
        <text x="697" y="42" fontSize="14" fontWeight="900" textAnchor="middle" fill={C.green}>0.00 · CAUGHT ✓</text>

        {/* Judge 2: Trajectory */}
        <rect x="266" y="74" width="320" height="54" rx="14" fill={tint(C.cyan, 0.1)} stroke={C.cyan} strokeWidth="1.6" />
        <text x="284" y="98" fontSize="14" fontWeight="800" fill={C.cyan}>2 · Receipt Judge (`receipt.py`)</text>
        <text x="284" y="117" fontSize="11.5" style={mono} fill="currentColor">checks tool order before order</text>
        <rect x="606" y="78" width="182" height="46" rx="12" fill={tint(C.cyan, 0.16)} stroke={C.cyan} strokeWidth="1.5" />
        <text x="697" y="106" fontSize="14" fontWeight="900" textAnchor="middle" fill={C.cyan}>0.00 · CAUGHT ✓</text>

        {/* Judge 3: Generic LLM */}
        <rect x="266" y="138" width="320" height="54" rx="14" fill={tint(C.red, 0.1)} stroke={C.red} strokeWidth="1.6" />
        <text x="284" y="162" fontSize="14" fontWeight="800" fill={C.red}>3 · Generic Built-in LLM Judge</text>
        <text x="284" y="181" fontSize="11.5" style={mono} fill="currentColor">reads fluent text, ignores allergy</text>
        <rect x="606" y="142" width="182" height="46" rx="12" fill={tint(C.red, 0.18)} stroke={C.red} strokeWidth="1.6" />
        <text x="697" y="170" fontSize="14" fontWeight="900" textAnchor="middle" fill={C.red}>1.00 · FOOLED! 😱</text>
      </svg>
    </figure>
  );
}

/**
 * 4. RELIABILITY DIAGRAM (pass@3 vs pass^3 in one visual picture)
 */
export function ReliabilityDiagram() {
  return (
    <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
      <div className="rounded-3xl border border-vibe-cyan/40 bg-vibe-cyan/5 p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-cyan">pass@3 · “Did it pass AT LEAST ONCE?”</p>
        <div className="mt-4 flex items-center justify-center gap-3 text-3xl">
          <span className="rounded-2xl bg-vibe-green/20 px-4 py-2 text-vibe-green font-black">✓</span>
          <span className="rounded-2xl bg-vibe-red/20 px-4 py-2 text-vibe-red font-black">✕</span>
          <span className="rounded-2xl bg-vibe-red/20 px-4 py-2 text-vibe-red font-black">✕</span>
          <span className="text-xl font-bold text-fg-muted">=</span>
          <span className="rounded-2xl bg-vibe-cyan/20 px-4 py-2 text-xl font-black text-vibe-cyan">PASS!</span>
        </div>
        <p className="mt-3 text-center text-base text-fg-muted">Great when a user can hit “Retry” (e.g. code generation).</p>
      </div>

      <div className="rounded-3xl border border-vibe-amber/45 bg-vibe-amber/5 p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-amber">pass^3 · “Did it pass EVERY TIME?”</p>
        <div className="mt-4 flex items-center justify-center gap-3 text-3xl">
          <span className="rounded-2xl bg-vibe-green/20 px-4 py-2 text-vibe-green font-black">✓</span>
          <span className="rounded-2xl bg-vibe-green/20 px-4 py-2 text-vibe-green font-black">✓</span>
          <span className="rounded-2xl bg-vibe-red/20 px-4 py-2 text-vibe-red font-black">✕</span>
          <span className="text-xl font-bold text-fg-muted">=</span>
          <span className="rounded-2xl bg-vibe-red/20 px-4 py-2 text-xl font-black text-vibe-red">FAIL!</span>
        </div>
        <p className="mt-3 text-center text-base text-fg-muted">What real shoppers experience — you can’t un-ship an allergen!</p>
      </div>
    </div>
  );
}

/**
 * 5. HILL-CLIMBING vs GATEKEEPING VISUAL DIAGRAM
 */
export function HillClimbVsGateDiagram() {
  return (
    <figure className="m-0 rounded-3xl border border-hairline bg-card/90 p-5 md:p-7 shadow-2xl">
      <svg viewBox="0 0 800 220" role="img" aria-label="Hill-climbing on Learning Set vs Gatekeeping on Holdout Set" className="h-auto w-full text-fg">
        <defs>
          <marker id="hc-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={C.amber} />
          </marker>
        </defs>

        {/* Left: Mountain (Hill-Climbing on Learning Set) */}
        <rect x="10" y="12" width="470" height="196" rx="20" fill={tint(C.amber, 0.06)} stroke={tint(C.amber, 0.45)} strokeWidth="1.6" />
        <text x="30" y="40" fontSize="13.5" style={mono} fontWeight="800" fill={C.amber}>HILL-CLIMBING · LEARNING SET (train8)</text>

        {/* Staircase climb */}
        <polyline points="42,175 135,175 135,142 238,142 238,108 345,108 345,74 452,74" fill="none" stroke={C.green} strokeWidth="4" strokeLinecap="round" />
        <circle cx="88" cy="175" r="7" fill={C.red} />
        <text x="88" y="196" fontSize="11.5" style={mono} textAnchor="middle" fill={C.red}>0/8 Blind</text>

        <circle cx="186" cy="142" r="7" fill={C.cyan} />
        <text x="186" y="164" fontSize="11.5" style={mono} textAnchor="middle" fill={C.cyan}>3.7 · +Profile</text>

        <circle cx="292" cy="108" r="7" fill={C.amber} />
        <text x="292" y="130" fontSize="11.5" style={mono} textAnchor="middle" fill={C.amber}>5.7 · +Filters</text>

        <circle cx="400" cy="74" r="9" fill={C.green} />
        <text x="400" y="60" fontSize="13" fontWeight="900" style={mono} textAnchor="middle" fill={C.green}>8/8 · +History!</text>

        {/* Arrow across wall */}
        <line x1="482" y1="110" x2="528" y2="110" stroke={C.amber} strokeWidth="2.5" markerEnd="url(#hc-arr)" />

        {/* Right: Gatekeeping Door on Holdout Set */}
        <rect x="534" y="12" width="256" height="196" rx="20" fill={tint(C.purple, 0.08)} stroke={tint(C.purple, 0.5)} strokeWidth="1.8" />
        <text x="662" y="40" fontSize="13.5" style={mono} fontWeight="800" textAnchor="middle" fill={C.purple}>GATEKEEPING · HOLDOUT</text>
        <rect x="582" y="58" width="160" height="92" rx="14" fill="var(--card)" stroke={C.purple} strokeWidth="2" />
        <text x="662" y="96" fontSize="28" textAnchor="middle">🚪</text>
        <text x="662" y="126" fontSize="13.5" fontWeight="800" textAnchor="middle" fill={C.green}>8 Surprise Guests</text>
        <text x="662" y="176" fontSize="12" style={mono} textAnchor="middle" fill="var(--fg-muted)">Untouched until ship day</text>
        <text x="662" y="194" fontSize="12" style={mono} textAnchor="middle" fill={C.purple}>Stops overfitting!</text>
      </svg>
    </figure>
  );
}
