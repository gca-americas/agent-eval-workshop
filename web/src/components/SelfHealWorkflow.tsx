import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Code2, ExternalLink, RefreshCw } from "lucide-react";
import { lab, type SelfHealInfo, type SelfHealResponse } from "../lib/lab";
import { useRunMode } from "../lib/mode";
import { AgentIdentityBar } from "./AgentBanner";
import { CodeFile } from "./CodeDrawer";
import { AdkFrame } from "./gift";
import { ErrorNote, Pill, RecordedChip, RunButton, Trajectory } from "./lab";

const KEPT = "var(--kept)";
const RETURNED = "var(--returned)";

/**
 * Interactive SVG & live runner for `self_heal_workflow/agent.py`:
 *   START -> seed_state -> gift_shopper (reads {shopper_instruction}) -> eval_gate
 *     ├── route="heal" -> heal_instruction (rewrites state.shopper_instruction) ↺ loops back to gift_shopper
 *     └── route="ship" -> ship_gift
 */
export function SelfHealWorkflowLab() {
  const mode = useRunMode();
  const [info, setInfo] = useState<SelfHealInfo | null>(null);
  const [preset, setPreset] = useState<string>("speed_shortcut");
  const [prompt, setPrompt] = useState("");
  const [instruction, setInstruction] = useState("");
  const [res, setRes] = useState<SelfHealResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<number>(0);
  const [showCode, setShowCode] = useState(false);
  const [showTrace, setShowTrace] = useState(false);
  const [showAdk, setShowAdk] = useState(false);
  const [tick, setTick] = useState(0);
  const nodeCard = useRef<HTMLDivElement>(null);

  // Jump to the healer's real code: the part of this workflow that decides how the agent gets better.
  const showHealer = () => {
    const i = info?.nodes.findIndex((n) => n.name === "heal_instruction") ?? -1;
    if (i < 0) return;
    setSelectedNode(i);
    setShowCode(true);
    setTimeout(() => nodeCard.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };

  useEffect(() => {
    lab.selfHealInfo().then(
      (d) => {
        setInfo(d);
        const p = d.presets.speed_shortcut;
        if (p) {
          setPrompt(p.prompt);
          setInstruction(p.instruction);
        }
      },
      (e) => setError(String(e))
    );
  }, []);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setTick((n) => n + 1), 650);
    return () => clearInterval(t);
  }, [busy]);

  const choosePreset = (key: string) => {
    setPreset(key);
    setRes(null);
    setError(null);
    const p = info?.presets[key];
    if (p) {
      setPrompt(p.prompt);
      setInstruction(p.instruction);
    }
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    setRes(null);
    setShowTrace(false);
    try {
      setRes(await lab.runSelfHeal({ preset, prompt, initial_instruction: instruction }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const presetSpec = info?.presets[preset];
  const isCustom =
    Boolean(presetSpec) &&
    (prompt.trim() !== presetSpec!.prompt.trim() || instruction.trim() !== presetSpec!.instruction.trim());
  const healed = Boolean(res && res.status === "SHIPPED");
  const looped = Boolean(res && res.attempts >= 2);
  const activeNode = info?.nodes[selectedNode];

  return (
    <div className="space-y-6">
      <AgentIdentityBar source="self_heal_workflow" accent="var(--vibe-purple)" />

      {/* Interactive ADK Self-Healing Workflow Loop SVG */}
      <section className="space-y-4 rounded-3xl border border-hairline bg-card/85 p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-vibe-purple/15 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-vibe-purple">
              ADK Workflow cyclic loop · state-controlled instruction
            </span>
            <CodeFile path="self_heal_workflow/agent.py" className="text-xs" />
          </div>
          <div className="flex items-center gap-4 font-mono text-xs text-fg-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-vibe-cyan" /> Agent node (Gemini)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-vibe-purple" /> Function node / Eval Gate ($0)
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-hairline bg-overlay/50 p-3">
          <svg viewBox="0 0 1120 380" className="block h-auto min-w-[760px] w-full" role="img" aria-label="ADK self-healing workflow loop with state-controlled instruction and eval gate">
            <defs>
              <marker id="sh-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--fg-muted)" />
              </marker>
              <marker id="sh-arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#10b981" />
              </marker>
              <marker id="sh-arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#f59e0b" />
              </marker>
            </defs>

            {/* Shared State Store bar across the top */}
            <rect x="210" y="12" width="690" height="44" rx="14" fill="var(--card)" stroke="#f59e0b" strokeOpacity="0.65" strokeWidth="1.8" />
            <text x="232" y="39" fontSize="12" fontWeight="800" fontFamily="var(--font-mono)" fill="#f59e0b">
              SHARED WORKFLOW STATE
            </text>
            <rect x="435" y="21" width="210" height="26" rx="10" fill="#f59e0b" fillOpacity="0.14" stroke="#f59e0b" strokeOpacity="0.4" />
            <text x="540" y="38" textAnchor="middle" fontSize="11.5" fontWeight="700" fontFamily="var(--font-mono)" fill="var(--fg)">
              state.shopper_instruction
            </text>
            <rect x="660" y="21" width="220" height="26" rx="10" fill="#a855f7" fillOpacity="0.14" stroke="#a855f7" strokeOpacity="0.4" />
            <text x="770" y="38" textAnchor="middle" fontSize="11.5" fontWeight="700" fontFamily="var(--font-mono)" fill="var(--fg)">
              state.failure_diagnosis
            </text>

            {/* Dashed state read/write links */}
            <line x1="340" y1="56" x2="340" y2="96" stroke="#f59e0b" strokeDasharray="4 3" strokeWidth="1.8" />
            <text x="348" y="82" fontSize="10.5" fontFamily="var(--font-mono)" fill="#f59e0b">reads {"{shopper_instruction}"}</text>
            <line x1="650" y1="56" x2="650" y2="96" stroke="#a855f7" strokeDasharray="4 3" strokeWidth="1.8" />
            <text x="658" y="82" fontSize="10.5" fontFamily="var(--font-mono)" fill="#a855f7">writes diagnosis</text>

            {/* Left Input: seed_state */}
            <rect x="18" y="106" width="150" height="96" rx="18" fill="var(--card)" stroke="var(--hairline)" strokeWidth="2" />
            <text x="93" y="132" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="var(--fg-muted)">START · SEED</text>
            <text x="93" y="158" textAnchor="middle" fontSize="16" fontWeight="800" fontFamily="var(--font-mono)" fill="var(--fg)">seed_state</text>
            <text x="93" y="182" textAnchor="middle" fontSize="12" fill="var(--fg-muted)">v1 instruction</text>
            <line x1="168" y1="154" x2="220" y2="154" stroke="var(--fg-muted)" strokeWidth="2.5" markerEnd="url(#sh-arr)" />

            {/* Node 1: gift_shopper */}
            <g onClick={() => setSelectedNode(0)} style={{ cursor: "pointer" }} role="button" tabIndex={0}>
              {selectedNode === 0 && (
                <rect x="220" y="96" width="248" height="116" rx="22" fill="none" stroke="#06b6d4" strokeWidth="3" strokeOpacity="0.85" />
              )}
              <rect x="225" y="101" width="238" height="106" rx="18" fill="var(--card)" stroke="#06b6d4" strokeWidth={busy && tick % 4 === 0 ? 3.5 : 2.2} />
              <rect x="225" y="101" width="238" height="29" rx="16" fill="#06b6d4" fillOpacity="0.18" />
              <text x="240" y="120" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="#06b6d4">1 · AGENT NODE · GEMINI</text>
              <text x="240" y="154" fontSize="20" fontWeight="800" fontFamily="var(--font-mono)" fill="var(--fg)">gift_shopper</text>
              <text x="240" y="176" fontSize="12.5" fill="var(--fg-muted)">5 tools · reads live instruction</text>
              <text x="240" y="195" fontSize="11" fontFamily="var(--font-mono)" fill="#06b6d4">
                {res ? `ran ${res.attempts}× (${looped ? "v1 → healed" : "v1"})` : "click to inspect"}
              </text>
            </g>

            {/* Arrow gift_shopper -> eval_gate */}
            <line x1="463" y1="154" x2="530" y2="154" stroke="var(--fg-muted)" strokeWidth="2.5" markerEnd="url(#sh-arr)" />
            {busy && (
              <circle r="5" cy="154" fill="#22d3ee">
                <animate attributeName="cx" from="465" to="526" dur="0.8s" repeatCount="indefinite" />
              </circle>
            )}

            {/* Node 2: eval_gate */}
            <g onClick={() => setSelectedNode(1)} style={{ cursor: "pointer" }} role="button" tabIndex={0}>
              {selectedNode === 1 && (
                <rect x="530" y="96" width="252" height="116" rx="22" fill="none" stroke="#a855f7" strokeWidth="3" strokeOpacity="0.85" />
              )}
              <rect x="535" y="101" width="242" height="106" rx="18" fill="var(--card)" stroke="#a855f7" strokeWidth={busy && tick % 4 === 1 ? 3.5 : 2.2} />
              <rect x="535" y="101" width="242" height="29" rx="16" fill="#a855f7" fillOpacity="0.2" />
              <text x="550" y="120" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="#a855f7">2 · EVAL GATE · ROUTER</text>
              <text x="550" y="154" fontSize="20" fontWeight="800" fontFamily="var(--font-mono)" fill="var(--fg)">eval_gate</text>
              <text x="550" y="176" fontSize="12.5" fill="var(--fg-muted)">kept + receipt + fact_check</text>
              <text x="550" y="195" fontSize="11" fontFamily="var(--font-mono)" fill={healed ? "#10b981" : "#a855f7"}>
                {res ? (healed ? "Attempt 1: HEAL → Attempt 2: SHIP ✓" : "Evaluated") : "emits route='heal' or 'ship'"}
              </text>
            </g>

            {/* Branch A: route="ship" -> ship_gift */}
            <line
              x1="777"
              y1="154"
              x2="882"
              y2="154"
              stroke={healed ? "#10b981" : "var(--fg-muted)"}
              strokeWidth={healed ? 3.5 : 2.5}
              markerEnd={healed ? "url(#sh-arr-green)" : "url(#sh-arr)"}
            />
            <rect x="790" y="122" width="84" height="22" rx="11" fill="var(--card)" stroke="#10b981" strokeOpacity="0.7" />
            <text x="832" y="137" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="#10b981">
              route="ship"
            </text>

            {/* Node 4: ship_gift */}
            <g onClick={() => setSelectedNode(3)} style={{ cursor: "pointer" }} role="button" tabIndex={0}>
              {selectedNode === 3 && (
                <rect x="882" y="96" width="218" height="116" rx="22" fill="none" stroke="#10b981" strokeWidth="3" strokeOpacity="0.85" />
              )}
              <rect
                x="887"
                y="101"
                width="208"
                height="106"
                rx="18"
                fill="var(--card)"
                stroke={healed ? "#10b981" : "var(--hairline)"}
                strokeWidth={healed ? 3 : 2}
              />
              <rect x="887" y="101" width="208" height="29" rx="16" fill="#10b981" fillOpacity={healed ? 0.24 : 0.12} />
              <text x="902" y="120" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="#10b981">4 · OUTPUT GATE</text>
              <text x="902" y="154" fontSize="20" fontWeight="800" fontFamily="var(--font-mono)" fill="var(--fg)">ship_gift</text>
              <text x="902" y="176" fontSize="12.5" fill="var(--fg-muted)">
                {res?.history[res.history.length - 1]?.ordered_pid
                  ? `🎁 ${res.history[res.history.length - 1].ordered_pid}`
                  : "Verified safe gift"}
              </text>
              <text x="902" y="195" fontSize="11.5" fontWeight="800" fontFamily="var(--font-mono)" fill={healed ? "#10b981" : "var(--fg-muted)"}>
                {res ? (healed ? "SHIPPED ✓" : "HELD ⛔") : "waiting"}
              </text>
            </g>

            {/* Branch B: route="heal" loopback down to heal_instruction and back to gift_shopper */}
            <path
              d="M 656 207 L 656 308 L 626 308"
              fill="none"
              stroke={looped || busy ? "#f59e0b" : "var(--fg-muted)"}
              strokeWidth={looped || busy ? 3.2 : 2.2}
              markerEnd={looped || busy ? "url(#sh-arr-amber)" : "url(#sh-arr)"}
            />
            <rect x="666" y="232" width="88" height="22" rx="11" fill="var(--card)" stroke="#f59e0b" strokeOpacity="0.8" />
            <text x="710" y="247" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="#f59e0b">
              route="heal"
            </text>

            {/* Node 3: heal_instruction */}
            <g onClick={() => setSelectedNode(2)} style={{ cursor: "pointer" }} role="button" tabIndex={0}>
              {selectedNode === 2 && (
                <rect x="366" y="253" width="260" height="114" rx="22" fill="none" stroke="#f59e0b" strokeWidth="3" strokeOpacity="0.85" />
              )}
              <rect
                x="371"
                y="258"
                width="250"
                height="104"
                rx="18"
                fill="var(--card)"
                stroke="#f59e0b"
                strokeWidth={busy && tick % 4 === 2 ? 3.5 : 2.2}
              />
              <rect x="371" y="258" width="250" height="29" rx="16" fill="#f59e0b" fillOpacity="0.18" />
              <text x="386" y="277" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="#f59e0b">3 · STATE CONTROLLER · HEALER</text>
              <text x="386" y="310" fontSize="19" fontWeight="800" fontFamily="var(--font-mono)" fill="var(--fg)">heal_instruction</text>
              <text x="386" y="332" fontSize="12" fill="var(--fg-muted)">rewrites state.shopper_instruction</text>
              <text x="386" y="350" fontSize="11" fontFamily="var(--font-mono)" fill="#f59e0b">output_key="shopper_instruction"</text>
            </g>

            {/* Loopback arrow: heal_instruction -> gift_shopper */}
            <path
              d="M 371 308 L 306 308 L 306 212"
              fill="none"
              stroke={looped || busy ? "#f59e0b" : "var(--fg-muted)"}
              strokeWidth={looped || busy ? 3.2 : 2.2}
              markerEnd={looped || busy ? "url(#sh-arr-amber)" : "url(#sh-arr)"}
            />
            <rect x="190" y="264" width="106" height="24" rx="12" fill="var(--card)" stroke="#f59e0b" strokeOpacity="0.7" />
            <text x="243" y="280" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="var(--font-mono)" fill="#f59e0b">
              ↺ retry with v2
            </text>
          </svg>
        </div>

        {/* Selected Node Details */}
        {activeNode && (
          <div ref={nodeCard} className="scroll-mt-40 rounded-2xl border border-hairline bg-overlay/50 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <code className="font-mono text-xl font-bold text-fg">{activeNode.name}</code>
                <span className="rounded-full bg-vibe-purple/15 px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-vibe-purple">
                  {activeNode.kind === "function" ? "Python @node" : "ADK Agent"}
                </span>
                <span className="text-base text-fg-muted">{activeNode.role}</span>
              </div>
              <button
                onClick={() => setShowCode((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-card px-3 py-1.5 font-mono text-xs font-bold text-fg-muted hover:border-vibe-purple hover:text-fg"
              >
                <Code2 size={14} /> {showCode ? "Hide node code" : "View node code"}
              </button>
            </div>
            {showCode && (
              <pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl border border-hairline bg-card px-4 py-3 font-mono text-xs leading-relaxed">
                {activeNode.source}
              </pre>
            )}
          </div>
        )}
      </section>

      {/* How the agent gets better, and what the loop does not do */}
      <section className="space-y-3 rounded-3xl border border-hairline bg-card/85 px-6 py-5">
        <p className="font-mono text-sm font-bold uppercase tracking-widest text-vibe-purple">How the agent gets better</p>
        <ol className="grid gap-3 lg:grid-cols-3">
          <li className="space-y-1 rounded-2xl border border-hairline bg-overlay/50 px-4 py-3">
            <p className="text-lg font-bold">1 · eval_gate grades the order</p>
            <p className="text-sm leading-snug text-fg-muted">
              The same rules as the judges you met (kept, receipt, fact_check), run on this one order. The exact reasons it failed go
              into <code className="font-mono">state.failure_diagnosis</code>.
            </p>
          </li>
          <li className="space-y-1 rounded-2xl border border-hairline bg-overlay/50 px-4 py-3">
            <p className="text-lg font-bold">2 · heal_instruction rewrites the prompt</p>
            <p className="text-sm leading-snug text-fg-muted">
              A second agent reads those reasons and writes a new <code className="font-mono">state.shopper_instruction</code>.
            </p>
            <button
              type="button"
              onClick={showHealer}
              className="inline-flex items-center gap-1.5 pt-1 font-mono text-xs font-bold text-vibe-purple hover:underline"
            >
              <Code2 size={13} /> See the healer&apos;s real prompt
            </button>
          </li>
          <li className="space-y-1 rounded-2xl border border-hairline bg-overlay/50 px-4 py-3">
            <p className="text-lg font-bold">3 · gift_shopper tries again</p>
            <p className="text-sm leading-snug text-fg-muted">
              Same tools, new instruction. It gets up to 3 tries; after that the order is held, not shipped.
            </p>
          </li>
        </ol>
        <p className="text-base leading-snug text-fg-muted">
          <b className="text-fg">What it does not do:</b> nothing is saved. The new instruction lives in this run&apos;s state, so the next
          request starts from the broken v1 again. And the healer rewrites the whole prompt at once, which breaks rule 3 from 5a (one fix per
          cycle). That&apos;s fine for a safety net at run time. To keep a fix for good, put it in the agent yourself and re-run the evals on
          train and holdout.
        </p>
      </section>

      {/* Preset & Editable v1 Starting Instruction Controls */}
      <section className="space-y-4 rounded-3xl border border-hairline bg-card/85 p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-sm font-bold uppercase tracking-widest text-vibe-purple">
            Choose a broken v1 instruction (or write your own) to watch the loop self-heal
          </p>
          {info && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(info.presets).map(([key, spec]) => (
                <button
                  key={key}
                  onClick={() => choosePreset(key)}
                  className={`rounded-xl border-2 px-3.5 py-1.5 text-sm font-bold transition-colors ${
                    preset === key
                      ? "border-vibe-purple bg-vibe-purple/15 text-vibe-purple"
                      : "border-hairline bg-overlay text-fg-muted hover:text-fg"
                  }`}
                >
                  {spec.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <label className="space-y-1.5">
            <span className="block font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
              Shopper request (input to seed_state)
            </span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="w-full rounded-2xl border-2 border-hairline bg-input px-4 py-3 text-base outline-none focus:border-vibe-purple"
            />
          </label>
          <label className="space-y-1.5">
            <span className="block font-mono text-xs font-bold uppercase tracking-wider text-vibe-amber">
              Starting state.shopper_instruction (v1 · broken prompt)
            </span>
            <textarea
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              rows={3}
              className="w-full rounded-2xl border-2 border-vibe-amber/40 bg-input px-4 py-3 font-mono text-sm outline-none focus:border-vibe-amber"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <RunButton
            label={res ? "Run the self-healing workflow again" : "Run ADK self-healing workflow loop"}
            tone="good"
            busy={busy}
            disabled={isCustom && mode === "recorded"}
            onClick={run}
          />
          <RecordedChip of={res} />
          {isCustom && mode === "recorded" && (
            <span className="font-mono text-sm text-vibe-amber">Custom instruction needs Live mode in the top bar.</span>
          )}
        </div>
        <ErrorNote error={error} />
      </section>

      {/* Live Cycle-by-Cycle Result + Instruction State Diff */}
      {res && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          {/* Final Verdict Banner */}
          <div
            className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-4 px-6 py-5"
            style={{
              borderColor: healed ? KEPT : RETURNED,
              background: `color-mix(in srgb, ${healed ? KEPT : RETURNED} 10%, transparent)`,
            }}
          >
            <div>
              <p className="font-display text-3xl md:text-4xl" style={{ color: healed ? KEPT : RETURNED }}>
                {healed
                  ? `Self-healed & shipped in ${res.attempts} cycle${res.attempts > 1 ? "s" : ""}!`
                  : `Held after ${res.attempts} attempts`}
              </p>
              <p className="mt-1 font-mono text-base text-fg-muted">
                {looped
                  ? "Attempt 1 failed eval_gate → route='heal' patched state.shopper_instruction → Attempt 2 passed eval_gate → route='ship'"
                  : "Attempt 1 passed eval_gate directly → route='ship'"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {res.adk_url && (
                <a
                  href={res.adk_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-2xl border-2 border-vibe-cyan bg-card px-4 py-2.5 text-base font-bold text-vibe-cyan hover:bg-vibe-cyan/10"
                >
                  Inspect workflow trace in adk web <ExternalLink size={16} />
                </a>
              )}
            </div>
          </div>

          {/* Side-by-side state.shopper_instruction Diff (Before vs Healed) */}
          {looped && (
            <section className="overflow-hidden rounded-3xl border-2 border-vibe-amber/50 bg-card/85 shadow-xl">
              <div className="flex items-center gap-2.5 border-b border-hairline bg-vibe-amber/10 px-6 py-3">
                <RefreshCw size={18} className="text-vibe-amber" />
                <span className="font-mono text-sm font-bold uppercase tracking-widest text-vibe-amber">
                  State Control Patch · heal_instruction updated state.shopper_instruction
                </span>
              </div>
              <div className="grid gap-0 lg:grid-cols-2">
                <div className="border-b border-hairline p-5 lg:border-b-0 lg:border-r">
                  <p className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-vibe-red">
                    Before (v1 · failed eval_gate)
                  </p>
                  <pre className="whitespace-pre-wrap rounded-2xl border border-vibe-red/30 bg-vibe-red/5 p-4 font-mono text-sm leading-relaxed text-fg-muted">
                    {res.initial_instruction}
                  </pre>
                </div>
                <div className="p-5">
                  <p className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-vibe-green">
                    After (rewritten in state by heal_instruction → passed eval_gate)
                  </p>
                  <pre className="whitespace-pre-wrap rounded-2xl border border-vibe-green/40 bg-vibe-green/8 p-4 font-mono text-sm leading-relaxed text-fg">
                    {res.final_instruction}
                  </pre>
                </div>
              </div>
            </section>
          )}

          {/* Cycle-by-Cycle Attempt Cards */}
          <div className="grid gap-4 lg:grid-cols-2">
            {res.history.map((h) => (
              <div
                key={h.attempt}
                className="space-y-3 rounded-3xl border-2 bg-card/85 p-5 shadow-lg"
                style={{ borderColor: h.passed ? KEPT : RETURNED }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-2xl">
                    Attempt {h.attempt} ·{" "}
                    <span style={{ color: h.passed ? KEPT : "var(--vibe-amber)" }}>
                      route=&quot;{h.route}&quot;
                    </span>
                  </span>
                  <Pill ok={h.passed}>{h.passed ? "EVAL GATE PASS ✓" : "BLOCKED → HEAL ↺"}</Pill>
                </div>
                <div className="flex flex-wrap gap-2 font-mono text-xs">
                  <Pill ok={h.kept_score >= 1}>kept {h.kept_score.toFixed(0)}</Pill>
                  <Pill ok={h.receipt_score >= 1}>receipt {h.receipt_score.toFixed(0)}</Pill>
                  <Pill ok={h.grounding_score >= 1}>fact_check {h.grounding_score.toFixed(0)}</Pill>
                </div>
                <p className="text-base font-semibold">
                  🎁 Ordered:{" "}
                  {h.ordered_name ? `${h.ordered_name} (${h.ordered_pid}) · $${h.ordered_price}` : "no order"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {h.tools_called.map((t, i) => (
                    <code key={i} className="rounded-lg border border-hairline bg-overlay px-2 py-0.5 font-mono text-xs text-vibe-cyan">
                      {t}
                    </code>
                  ))}
                </div>
                {h.reasons.length > 0 ? (
                  <div className="rounded-xl border border-vibe-red/35 bg-vibe-red/8 px-3.5 py-2.5 font-mono text-xs text-vibe-red">
                    <b>state.failure_diagnosis:</b> {h.reasons.join(" · ")}
                  </div>
                ) : (
                  <p className="font-mono text-xs text-vibe-green">✓ Zero violations — routed to ship_gift</p>
                )}
                {h.reply && (
                  <p className="line-clamp-3 rounded-xl bg-overlay px-3 py-2 text-sm italic text-fg-muted">
                    “{h.reply}”
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setShowTrace((v) => !v)}
              className="rounded-2xl border border-hairline bg-overlay px-4 py-2 font-mono text-sm font-bold text-fg-muted hover:text-fg"
            >
              {showTrace ? "Hide raw ADK event trace" : `Show full ADK event trace (${res.steps.length} events)`}
            </button>
            <button
              onClick={() => setShowAdk((v) => !v)}
              className="rounded-2xl border border-vibe-cyan/50 bg-vibe-cyan/10 px-4 py-2 font-mono text-sm font-bold text-vibe-cyan hover:bg-vibe-cyan/20"
            >
              {showAdk ? "Hide embedded adk web" : "Try self_heal_workflow live in embedded adk web"}
            </button>
          </div>
          {showTrace && (
            <div className="rounded-3xl border border-hairline bg-card p-5">
              <Trajectory steps={res.steps} />
            </div>
          )}
        </motion.div>
      )}

      {showAdk && <AdkFrame app="self_heal_workflow" prompt={prompt} />}
    </div>
  );
}
