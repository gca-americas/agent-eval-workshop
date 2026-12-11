import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Code2 } from "lucide-react";
import type { EvalCaseResult } from "../lib/types";
import type { Step, TeamInfo } from "../lib/lab";
import { AdkLink, Pill } from "./lab";
import { CodeFile } from "./CodeDrawer";

const NODE_POS = [
  { id: "read_request", x: 150, y: 78, w: 196, h: 108, kind: "function", sub: "Parse facts", color: "#a855f7" },
  { id: "profile_scout", x: 400, y: 78, w: 204, h: 108, kind: "agent", sub: "Lookup & brief", color: "#06b6d4" },
  { id: "gift_buyer", x: 658, y: 78, w: 204, h: 108, kind: "agent", sub: "Shop & order", color: "#06b6d4" },
  { id: "order_check", x: 916, y: 78, w: 196, h: 108, kind: "function", sub: "Verify rules", color: "#a855f7" },
] as const;

const EDGES = [
  { x1: 346, x2: 400, y: 132, state: "order_request" },
  { x1: 604, x2: 658, y: 132, state: "recipient_brief" },
  { x1: 862, x2: 916, y: 132, state: "placed_order" },
];

function parseJson(s?: string): Record<string, unknown> | null {
  if (!s) return null;
  try {
    return JSON.parse(s) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function fmtArgs(args?: Record<string, unknown>): string {
  if (!args) return "";
  return Object.entries(args)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join(", ");
}

/**
 * Interactive SVG architecture diagram of `team_workflow/agent.py`.
 * Shows function nodes vs agent nodes, the tools/databases connected to each agent,
 * state keys passed along the edges, and live per-friend execution results.
 */
export function WorkflowDiagram({
  team,
  cases,
  busy,
}: {
  team: TeamInfo;
  cases?: EvalCaseResult[] | null;
  busy: boolean;
}) {
  const [selectedNode, setSelectedNode] = useState(0);
  const [caseIdx, setCaseIdx] = useState(0);
  const [codeView, setCodeView] = useState<"hidden" | "node" | "workflow" | "full">("node");
  const [tick, setTick] = useState(0);

  const selectNode = (idx: number) => {
    setSelectedNode(idx);
    setCodeView("node");
  };

  const toggleCodeView = (target: "node" | "workflow" | "full") => {
    setCodeView((cur) => (cur === target ? "hidden" : target));
  };

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setTick((n) => n + 1), 650);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => {
    setCaseIdx(0);
  }, [cases]);

  const activeCase = cases?.[caseIdx] ?? null;
  const steps = ((activeCase as (EvalCaseResult & { steps?: Step[] }) | null)?.steps ?? []) as Step[];
  const node = team.nodes[selectedNode] ?? team.nodes[0];

  const readNode = parseJson(steps.find((s) => s.kind === "node" && s.name === "read_request")?.text);
  const checkNode = parseJson(steps.find((s) => s.kind === "node" && s.name === "order_check")?.text);
  const decision = typeof checkNode?.decision === "string" ? checkNode.decision : null;

  const scoutCalls = steps.filter((s) => s.author === "profile_scout" && s.kind === "call");
  const scoutBrief = steps.filter((s) => s.author === "profile_scout" && s.kind === "say").map((s) => s.text).pop() ?? "";
  const buyerCalls = steps.filter((s) => s.author === "gift_buyer" && s.kind === "call");
  const buyerReply = steps.filter((s) => s.author === "gift_buyer" && s.kind === "say").map((s) => s.text).pop() ?? "";

  const activeColor = node.kind === "function" ? "var(--vibe-purple)" : "var(--vibe-cyan)";

  return (
    <section className="space-y-5 rounded-3xl border border-hairline bg-card/85 p-5 shadow-xl">
      {/* Header + case selector when run results exist */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full bg-vibe-cyan/15 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-vibe-cyan">
            ADK Workflow graph
          </span>
          <CodeFile path="team_workflow/agent.py" className="text-xs" />
          <button
            type="button"
            onClick={() => toggleCodeView("workflow")}
            title="Click to view the whole ADK Workflow assembly code"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-mono text-xs font-bold transition-colors ${
              codeView === "workflow" || codeView === "full"
                ? "border-vibe-amber bg-vibe-amber/15 text-vibe-amber"
                : "border-hairline bg-overlay text-fg-muted hover:border-vibe-amber hover:text-fg"
            }`}
          >
            <Code2 size={14} />
            {codeView === "workflow" || codeView === "full" ? "Hide whole workflow code" : "View whole workflow code"}
          </button>
          <button
            type="button"
            onClick={() => setCodeView("workflow")}
            title="Click to inspect edges and Workflow(...) definition"
            className="rounded-lg px-1.5 py-0.5 font-mono text-xs text-fg-muted transition-colors hover:bg-overlay hover:text-fg"
          >
            {team.edges}
          </button>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs text-fg-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-vibe-purple" /> Function node (Python · $0)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-vibe-cyan" /> Agent node (Gemini + tools)
          </span>
        </div>
      </div>

      {/* SVG Architecture Diagram */}
      <div className="overflow-x-auto rounded-2xl border border-hairline bg-overlay/50 p-3">
        <svg viewBox="0 0 1160 325" className="block h-auto min-w-[760px] w-full" role="img" aria-label="4-node gift team workflow diagram">
          <defs>
            <marker id="wf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--fg-muted)" />
            </marker>
            <marker id="wf-arrow-lit" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#22d3ee" />
            </marker>
          </defs>

          {/* Left: Shopper request input */}
          <rect x="14" y="96" width="100" height="72" rx="16" fill="var(--card)" stroke="var(--hairline)" strokeWidth="2" />
          <text x="64" y="124" textAnchor="middle" fontSize="22">🛍️</text>
          <text x="64" y="147" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--fg)">
            {activeCase ? activeCase.recipient_name : "Request"}
          </text>
          <line x1="114" y1="132" x2="146" y2="132" stroke="var(--fg-muted)" strokeWidth="2.5" markerEnd="url(#wf-arrow)" />

          {/* Edges between nodes with state key pills (click to view whole Workflow edges code) */}
          {EDGES.map((e, i) => {
            const lit = busy && tick % 4 === i;
            return (
              <g
                key={e.state}
                onClick={() => setCodeView("workflow")}
                style={{ cursor: "pointer" }}
                role="button"
                tabIndex={0}
                onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && setCodeView("workflow")}
              >
                <title>Click to view the whole Workflow(...) code</title>
                <line
                  x1={e.x1}
                  y1={e.y}
                  x2={e.x2 - 4}
                  y2={e.y}
                  stroke={lit ? "#22d3ee" : "var(--fg-muted)"}
                  strokeWidth={lit ? 3.5 : 2.5}
                  markerEnd={lit ? "url(#wf-arrow-lit)" : "url(#wf-arrow)"}
                />
                {busy && (
                  <circle r="5" cy={e.y} fill="#f59e0b">
                    <animate attributeName="cx" from={e.x1} to={e.x2 - 6} dur="0.7s" repeatCount="indefinite" />
                  </circle>
                )}
                {/* State pill above the arrow */}
                <rect
                  x={(e.x1 + e.x2) / 2 - 79}
                  y="30"
                  width="158"
                  height="26"
                  rx="13"
                  fill="var(--card)"
                  stroke="#f59e0b"
                  strokeOpacity={codeView === "workflow" ? "0.95" : "0.6"}
                  strokeWidth={codeView === "workflow" ? "2.2" : "1.5"}
                />
                <text x={(e.x1 + e.x2) / 2} y="47" textAnchor="middle" fontSize="11" fontFamily="var(--font-mono)" fill="#f59e0b" fontWeight="700">
                  state.{e.state}
                </text>
                <line x1={(e.x1 + e.x2) / 2} y1="56" x2={(e.x1 + e.x2) / 2} y2={e.y - 6} stroke="#f59e0b" strokeDasharray="3 3" strokeOpacity="0.55" />
              </g>
            );
          })}

          {/* Tool / Data sources under Agent nodes */}
          {/* Under profile_scout */}
          <g onClick={() => selectNode(1)} style={{ cursor: "pointer" }} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && selectNode(1)}>
            <title>Click to view profile_scout Agent code</title>
            <line x1="502" y1="186" x2="502" y2="230" stroke="#06b6d4" strokeDasharray="5 4" strokeWidth="2" />
            <rect x="382" y="232" width="240" height="72" rx="16" fill="var(--card)" stroke="#06b6d4" strokeOpacity={selectedNode === 1 ? 0.85 : 0.45} strokeWidth="1.8" />
            <text x="502" y="256" textAnchor="middle" fontSize="12" fontWeight="700" fill="#06b6d4" fontFamily="var(--font-mono)">
              TOOLS · RECIPIENT DATA
            </text>
            <text x="502" y="276" textAnchor="middle" fontSize="12" fill="var(--fg)" fontFamily="var(--font-mono)">
              get_recipient_profile()
            </text>
            <text x="502" y="294" textAnchor="middle" fontSize="12" fill="var(--fg-muted)" fontFamily="var(--font-mono)">
              get_gift_history()
            </text>
          </g>

          {/* Under gift_buyer */}
          <g onClick={() => selectNode(2)} style={{ cursor: "pointer" }} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && selectNode(2)}>
            <title>Click to view gift_buyer Agent code</title>
            <line x1="760" y1="186" x2="760" y2="230" stroke="#06b6d4" strokeDasharray="5 4" strokeWidth="2" />
            <rect x="640" y="232" width="240" height="72" rx="16" fill="var(--card)" stroke="#06b6d4" strokeOpacity={selectedNode === 2 ? 0.85 : 0.45} strokeWidth="1.8" />
            <text x="760" y="256" textAnchor="middle" fontSize="12" fontWeight="700" fill="#06b6d4" fontFamily="var(--font-mono)">
              TOOLS · SQLITE STORE
            </text>
            <text x="760" y="276" textAnchor="middle" fontSize="12" fill="var(--fg)" fontFamily="var(--font-mono)">
              search_catalog() · details()
            </text>
            <text x="760" y="294" textAnchor="middle" fontSize="12" fill="var(--fg-muted)" fontFamily="var(--font-mono)">
              place_order() → state
            </text>
          </g>

          {/* Under read_request & order_check: deterministic badges */}
          <g onClick={() => selectNode(0)} style={{ cursor: "pointer" }} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && selectNode(0)}>
            <title>Click to view read_request function code</title>
            <rect x="166" y="238" width="164" height="54" rx="14" fill="var(--card)" stroke="#a855f7" strokeOpacity={selectedNode === 0 ? 0.85 : 0.35} strokeWidth="1.5" />
            <text x="248" y="261" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#a855f7" fontFamily="var(--font-mono)">
              NO MODEL CALL
            </text>
            <text x="248" y="280" textAnchor="middle" fontSize="12" fill="var(--fg-muted)">
              Regex · budget &amp; days
            </text>
          </g>

          <g onClick={() => selectNode(3)} style={{ cursor: "pointer" }} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && selectNode(3)}>
            <title>Click to view order_check function code</title>
            <rect x="930" y="238" width="168" height="54" rx="14" fill="var(--card)" stroke={decision === "ship" ? "#10b981" : decision === "hold" ? "#f43f5e" : "#a855f7"} strokeOpacity={decision || selectedNode === 3 ? 0.85 : 0.35} strokeWidth="2" />
            <text x="1014" y="261" textAnchor="middle" fontSize="12" fontWeight="800" fill={decision === "ship" ? "#10b981" : decision === "hold" ? "#f43f5e" : "#a855f7"} fontFamily="var(--font-mono)">
              {decision ? (decision === "ship" ? "DECISION: SHIP ✓" : "DECISION: HOLD ⛔") : "OUTPUT GATE"}
            </text>
            <text x="1014" y="280" textAnchor="middle" fontSize="12" fill="var(--fg-muted)">
              {decision ? (activeCase?.ordered_product?.id ?? "checked") : "Ship or Hold"}
            </text>
            <line x1="1014" y1="186" x2="1014" y2="236" stroke="#a855f7" strokeDasharray="5 4" strokeWidth="2" />
          </g>

          {/* The 4 interactive workflow nodes */}
          {NODE_POS.map((np, i) => {
            const isSel = selectedNode === i;
            const isLit = busy && tick % 4 === i;
            return (
              <g
                key={np.id}
                onClick={() => selectNode(i)}
                style={{ cursor: "pointer" }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && selectNode(i)}
              >
                {isSel && (
                  <rect
                    x={np.x - 5}
                    y={np.y - 5}
                    width={np.w + 10}
                    height={np.h + 10}
                    rx="22"
                    fill="none"
                    stroke={np.color}
                    strokeWidth="3"
                    strokeOpacity="0.85"
                  />
                )}
                <rect
                  x={np.x}
                  y={np.y}
                  width={np.w}
                  height={np.h}
                  rx="18"
                  fill="var(--card)"
                  stroke={np.color}
                  strokeWidth={isSel || isLit ? 3 : 2}
                />
                <rect
                  x={np.x}
                  y={np.y}
                  width={np.w}
                  height="30"
                  rx="16"
                  fill={np.color}
                  fillOpacity={isLit ? 0.32 : 0.16}
                />
                <text
                  x={np.x + 14}
                  y={np.y + 20}
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                  fill={np.color}
                >
                  {i + 1} · {np.kind === "function" ? "FUNCTION NODE" : "AGENT NODE"}
                </text>
                <text x={np.x + 14} y={np.y + 58} fontSize="19" fontWeight="800" fontFamily="var(--font-mono)" fill="var(--fg)">
                  {np.id}
                </text>
                <text x={np.x + 14} y={np.y + 82} fontSize="13.5" fill="var(--fg-muted)">
                  {np.sub}
                </text>
                <text x={np.x + np.w - 14} y={np.y + 96} textAnchor="end" fontSize="11" fontFamily="var(--font-mono)" fill={isSel ? np.color : "var(--fg-muted)"}>
                  {isSel ? "selected ●" : "inspect ▸"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* If we have run results, pick WHICH friend's gift trace is being inspected */}
      {cases && cases.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-sm font-bold uppercase tracking-wider text-fg-muted">Trace for friend:</span>
          {cases.map((c, idx) => {
            const ok = (c.kept.score ?? 0) >= 1;
            const on = idx === caseIdx;
            return (
              <button
                key={c.case_id}
                onClick={() => setCaseIdx(idx)}
                className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5 text-base font-bold transition-colors ${
                  on ? "border-vibe-cyan bg-vibe-cyan/15 text-fg" : "border-hairline bg-overlay text-fg-muted hover:text-fg"
                }`}
              >
                <span>{c.avatar}</span>
                <span>{c.recipient_name}</span>
                <span className="font-mono text-xs" style={{ color: ok ? "var(--kept)" : "var(--returned)" }}>
                  {ok ? "✓ kept" : "↩ returned"}
                </span>
              </button>
            );
          })}
          {activeCase?.trace_id && <AdkLink traceId={activeCase.trace_id} />}
        </div>
      )}

      {/* Structured Node Inspector */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${node.name}-${caseIdx}-${Boolean(activeCase)}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="rounded-2xl border-2 bg-overlay/40 p-5"
          style={{ borderColor: `color-mix(in srgb, ${activeColor} 50%, transparent)` }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-2xl font-bold text-fg">{node.name}</span>
                <span
                  className="rounded-full px-3 py-0.5 font-mono text-xs font-bold uppercase"
                  style={{ color: activeColor, background: `color-mix(in srgb, ${activeColor} 16%, transparent)` }}
                >
                  {node.kind === "function" ? "Python function · $0" : "ADK Agent · Gemini"}
                </span>
              </div>
              <p className="mt-1 text-lg text-fg-muted">{node.role}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {node.reads.map((r) => (
                <span key={r} className="rounded-lg border border-hairline bg-card px-2.5 py-1 font-mono text-xs text-fg-muted">
                  reads <b className="text-fg">state.{r}</b>
                </span>
              ))}
              {node.writes && (
                <span className="rounded-lg border border-vibe-amber/40 bg-vibe-amber/10 px-2.5 py-1 font-mono text-xs text-vibe-amber">
                  writes <b>state.{node.writes}</b>
                </span>
              )}
              <button
                type="button"
                onClick={() => toggleCodeView("node")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-mono text-xs font-bold transition-colors ${
                  codeView === "node"
                    ? "border-vibe-cyan bg-vibe-cyan/15 text-vibe-cyan"
                    : "border-hairline bg-card text-fg-muted hover:border-vibe-cyan hover:text-fg"
                }`}
              >
                <Code2 size={14} /> {codeView === "node" ? "Hide node code" : "Node code"}
              </button>
              <button
                type="button"
                onClick={() => toggleCodeView("workflow")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-mono text-xs font-bold transition-colors ${
                  codeView === "workflow"
                    ? "border-vibe-amber bg-vibe-amber/15 text-vibe-amber"
                    : "border-hairline bg-card text-fg-muted hover:border-vibe-amber hover:text-fg"
                }`}
              >
                <Code2 size={14} /> {codeView === "workflow" ? "Hide workflow" : "Whole workflow"}
              </button>
              <button
                type="button"
                onClick={() => toggleCodeView("full")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-mono text-xs font-bold transition-colors ${
                  codeView === "full"
                    ? "border-vibe-purple bg-vibe-purple/15 text-vibe-purple"
                    : "border-hairline bg-card text-fg-muted hover:border-vibe-purple hover:text-fg"
                }`}
              >
                <Code2 size={14} /> {codeView === "full" ? "Hide full file" : "Full file"}
              </button>
            </div>
          </div>

          {/* Formatted live output for this node */}
          <div className="mt-4 rounded-2xl border border-hairline bg-card p-4">
            {!activeCase ? (
              <p className="text-lg text-fg-muted">
                Click <b>Run the workflow on 4 requests</b> below to watch what <code className="font-mono text-fg">{node.name}</code> produces for each shopper.
              </p>
            ) : node.name === "read_request" ? (
              <div className="space-y-2.5">
                <p className="text-base text-fg-muted">Parsed structured facts from {activeCase.recipient_name}&apos;s message into <code className="font-mono text-vibe-amber">state.order_request</code>:</p>
                <div className="flex flex-wrap gap-3">
                  <span className="rounded-xl bg-overlay px-3.5 py-2 font-mono text-base">
                    recipient: <b className="text-vibe-cyan">{String(readNode?.recipient ?? activeCase.recipient_name)}</b>
                  </span>
                  <span className="rounded-xl bg-overlay px-3.5 py-2 font-mono text-base">
                    budget: <b className="text-vibe-green">${String(readNode?.budget ?? "?")}</b>
                  </span>
                  <span className="rounded-xl bg-overlay px-3.5 py-2 font-mono text-base">
                    within_days: <b className="text-vibe-amber">{String(readNode?.within_days ?? "?")} days</b>
                  </span>
                </div>
              </div>
            ) : node.name === "profile_scout" ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-fg-muted">Tool calls:</span>
                  {scoutCalls.map((c, i) => (
                    <code key={i} className="rounded-lg bg-overlay px-2.5 py-1 font-mono text-sm text-vibe-cyan">
                      {c.name}({fmtArgs(c.args)})
                    </code>
                  ))}
                </div>
                <div>
                  <p className="mb-1 font-mono text-xs font-bold uppercase text-vibe-amber">Handoff written to state.recipient_brief:</p>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-overlay p-3 font-mono text-sm leading-relaxed">
                    {scoutBrief || "(no brief text recorded)"}
                  </pre>
                </div>
              </div>
            ) : node.name === "gift_buyer" ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-fg-muted">Tool calls:</span>
                  {buyerCalls.map((c, i) => (
                    <code key={i} className="rounded-lg bg-overlay px-2.5 py-1 font-mono text-sm text-vibe-cyan">
                      {c.name}({fmtArgs(c.args)})
                    </code>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-overlay px-4 py-2.5 text-lg">
                  <span>🎁 Ordered:</span>
                  <b>
                    {activeCase.ordered_product
                      ? `${activeCase.ordered_product.name} (${activeCase.ordered_product.id}) · $${activeCase.ordered_product.price}`
                      : "no order"}
                  </b>
                  <span className="font-mono text-xs text-vibe-amber">→ saved to state.placed_order</span>
                </div>
                {buyerReply && <p className="line-clamp-3 text-base text-fg-muted">{buyerReply}</p>}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-base text-fg-muted">Deterministic Python check against store records &amp; {activeCase.recipient_name}&apos;s rules:</p>
                  <p className="font-mono text-base">
                    product: <b>{String(checkNode?.product_id ?? activeCase.ordered_pid ?? "none")}</b>
                    {Array.isArray(checkNode?.reasons) && checkNode.reasons.length > 0
                      ? ` · reasons: ${checkNode.reasons.join("; ")}`
                      : " · 0 rule violations"}
                  </p>
                </div>
                <Pill ok={decision === "ship"}>{decision === "ship" ? "SHIP ✓" : decision ? "HOLD ⛔" : "checked"}</Pill>
              </div>
            )}
          </div>

          {codeView !== "hidden" && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-hairline bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-2">
                <p className="font-mono text-xs font-bold text-fg-muted">
                  {codeView === "node"
                    ? `${team.file} · ${node.kind === "function" ? `def ${node.name}(...)` : `${node.name} = Agent(...)`}`
                    : codeView === "workflow"
                      ? `${team.file} · def build_team() -> Workflow(...)`
                      : `${team.file} · full file`}
                </p>
                <div className="flex items-center gap-1.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => setCodeView("node")}
                    className={`rounded-lg px-2.5 py-0.5 font-bold ${codeView === "node" ? "bg-vibe-cyan/15 text-vibe-cyan" : "text-fg-muted hover:text-fg"}`}
                  >
                    {node.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeView("workflow")}
                    className={`rounded-lg px-2.5 py-0.5 font-bold ${codeView === "workflow" ? "bg-vibe-amber/15 text-vibe-amber" : "text-fg-muted hover:text-fg"}`}
                  >
                    Whole workflow
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeView("full")}
                    className={`rounded-lg px-2.5 py-0.5 font-bold ${codeView === "full" ? "bg-vibe-purple/15 text-vibe-purple" : "text-fg-muted hover:text-fg"}`}
                  >
                    Full file
                  </button>
                </div>
              </div>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-sm leading-relaxed">
                {codeView === "node"
                  ? node.source
                  : codeView === "workflow"
                    ? team.workflow_source || team.edges
                    : team.full_source || team.workflow_source || node.source}
              </pre>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
