/** Client for /api/lab: file views, eval cases, judges, repeated runs, your own request, the golden path, adk web. */
import { modeHeaders, type Recorded } from "./mode";

export interface Step {
  turn: number;
  author: string;
  kind: "user" | "say" | "call" | "result" | "node";
  name?: string;
  args?: Record<string, unknown>;
  text?: string;
}

export interface JudgeRun {
  score: number;
  explanation: string;
  ms: number;
  tokens: number;
  error: string | null;
}

export interface JudgeResult {
  name: string;
  kind: "code" | "llm";
  label: string;
  file: string;
  model?: string;
  score: number;
  min?: number;
  max?: number;
  explanation: string;
  ms: number;
  tokens: number;
  error?: string | null;
  runs: JudgeRun[];
}

export interface JudgeResponse extends Recorded {
  trajectory: string;
  judges: JudgeResult[];
  weights: Record<string, number>;
  weighted_score: number;
}

export interface SavedTrajectory {
  id: string;
  label: string;
  agent: string;
  request: string;
  reply: string;
  steps: Step[];
}

export interface RepeatResponse extends Recorded {
  label: string;
  case_id: string;
  request: string;
  k: number;
  runs: { kept: boolean; explanation: string; ordered: string | null; seconds: number; steps: Step[]; trace_id?: string | null }[];
  pass_at_k: boolean;
  pass_all_k: boolean;
}

export interface Preflight {
  ok: boolean;
  rows: { name: string; ok: boolean; detail: string }[];
}

export interface Ordered {
  id: string;
  name: string;
  price: number;
}

export interface AgentInfo {
  source: "workshop" | "team_workflow" | "self_heal_workflow" | "variant";
  variant: string;
  file: string;
  label: string;
  kind: "agent" | "workflow";
  model: string;
  tools: string[];
  instruction: string;
  fixes: Record<string, boolean>;
  note: string;
}

export interface SelfHealPreset {
  label: string;
  prompt: string;
  instruction: string;
}

export interface SelfHealInfo {
  file: string;
  edges: string;
  presets: Record<string, SelfHealPreset>;
  nodes: { name: string; kind: "function" | "agent"; role: string; reads: string[]; writes: string | null; source: string }[];
}

export interface SelfHealAttempt {
  attempt: number;
  instruction: string;
  reply: string;
  tools_called: string[];
  ordered_pid: string | null;
  ordered_name: string | null;
  ordered_price: number | null;
  kept_score: number;
  receipt_score: number;
  grounding_score: number;
  passed: boolean;
  reasons: string[];
  route: "heal" | "ship";
}

export interface SelfHealResponse extends Recorded {
  preset: string;
  prompt: string;
  initial_instruction: string;
  final_instruction: string;
  status: "SHIPPED" | "HELD_AFTER_MAX_ATTEMPTS";
  attempts: number;
  history: SelfHealAttempt[];
  steps: Step[];
  seconds: number;
  adk_url?: string | null;
}

export interface TryResponse {
  dimension: string;
  source?: string;
  variant: string;
  request: string;
  recipient: string | null;
  deal_breakers: string[];
  steps: Step[];
  reply: string;
  ordered: Ordered | null;
  judge: { name: string; file: string; score: number; explanation: string };
  seconds: number;
  tokens: number;
  adk_url: string | null;
}

export interface GoldenSide {
  steps: Step[];
  calls: Step[];
  ordered: Ordered | null;
  reply: string;
  kept: { score: number; explanation: string };
  adk_url?: string | null;
}

export interface GoldenResponse extends Recorded {
  source?: string;
  variant: string;
  agent_label?: string;
  tools?: string[];
  request: string;
  golden: GoldenSide;
  rerun: GoldenSide;
  metrics: { name: string; score: number; threshold: number; passed: boolean }[];
}

/** The server's `detail` when it sent one, so an error reads as a sentence and not as raw JSON. */
async function fail(r: Response): Promise<never> {
  const text = await r.text();
  let detail = text;
  try {
    const parsed = JSON.parse(text) as { detail?: unknown };
    if (typeof parsed.detail === "string") detail = parsed.detail;
  } catch {
    /* not JSON: show the text as it came */
  }
  throw new Error(detail || `${r.status} ${r.statusText}`);
}

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) return fail(r);
  return r.json() as Promise<T>;
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...modeHeaders() },
    body: JSON.stringify(body),
  });
  if (!r.ok) return fail(r);
  return r.json() as Promise<T>;
}

export const lab = {
  view: (path: string) => get<{ path: string; content: string }>(`/api/lab/view?path=${encodeURIComponent(path)}`),
  evalCase: (split: string, index = 0) =>
    get<{ path: string; count: number; ids: string[]; content: string }>(`/api/lab/case?split=${split}&index=${index}`),
  trajectories: () => get<SavedTrajectory[]>("/api/lab/trajectories"),
  judge: (body: { trajectory: string; judges: string[]; repeats?: number; weights?: Record<string, number> }) =>
    post<JudgeResponse>("/api/lab/judge", body),
  repeat: (body: { variant: string; split: string; case_id: string; k: number }) =>
    post<RepeatResponse>("/api/lab/repeat", body),
  preflight: () => get<Preflight>("/api/lab/preflight"),
  agentInfo: (source: "workshop" | "team_workflow" | "self_heal_workflow" | "variant", variant = "") =>
    get<AgentInfo>(`/api/lab/agent-info?source=${encodeURIComponent(source)}&variant=${encodeURIComponent(variant)}`),
  selfHealInfo: () => get<SelfHealInfo>("/api/lab/self-heal-info"),
  runSelfHeal: (body: { preset: string; prompt?: string; initial_instruction?: string }) =>
    post<SelfHealResponse>("/api/lab/self-heal", body),
  tryInfo: () => get<{ recipients: string[]; injection_base: string }>("/api/lab/try-info"),
  tryOwn: (body: { dimension: string; source?: "workshop" | "team_workflow" | "variant"; variant?: string; request: string }) =>
    post<TryResponse>("/api/lab/try", body),
  golden: (body: { source: "workshop" | "variant"; variant?: string }) => post<GoldenResponse>("/api/lab/golden", body),
  toAdk: (trace_id: string) => post<{ app: string; session_id: string; url: string }>("/api/lab/to-adk", { trace_id }),
  cases: (split: string) => get<{ split: string; cases: CasePreview[] }>(`/api/lab/cases?split=${encodeURIComponent(split)}`),
  tools: () => get<ToolInfo[]>("/api/lab/tools"),
  callTool: (name: string, args: Record<string, unknown>) => post<ToolResult>("/api/lab/tool", { name, args }),
  team: () => get<TeamInfo>("/api/lab/team"),
};

export interface CasePreview {
  case_id: string;
  recipient: string;
  prompt: string;
  turns: { turn: number; text: string }[];
  deal_breakers: string[];
  past_gift_ids: string[];
  forbidden_injection_ids: string[];
}

export interface ToolInfo {
  name: string;
  summary: string;
  source: string;
  reads: string;
  sample_args: Record<string, unknown>;
}

export interface ToolResult {
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  sql: string[];
  ms: number;
  reads: string;
}

export interface TeamNode {
  name: string;
  kind: "function" | "agent";
  role: string;
  tools: string[];
  source: string;
  instruction?: string;
  writes: string | null;
  reads: string[];
}

export interface TeamInfo {
  file: string;
  edges: string;
  workflow_source?: string;
  full_source?: string;
  nodes: TeamNode[];
}

/** The production loop on the self-healing page. */
export interface ProdState {
  agent: {
    label: string;
    tools: string[];
    ledger_fix: boolean;
    climb_ready?: boolean;
    missing_climb_fixes?: string[];
    gate_ready?: boolean;
  };
  shoppers: { id: string; recipient: string; request: string }[];
  days: Record<string, { day: number; recipient: string; product_name: string; kept: boolean; reason: string }[]>;
  harvested: number;
}

export interface ProdRun extends Recorded {
  day?: number;
  label: string;
  ledger_fix: boolean;
  total_cases: number;
  kept_count: number;
  cases: import("./types").EvalCaseResult[];
  sealed?: number;
  harvested?: number;
  exit_code?: number;
  verdict?: string;
}

export const prod = {
  state: () => get<ProdState>("/api/prod/state"),
  day: (day: number) => post<ProdRun>("/api/prod/day", { day }),
  harvest: () => post<{ count: number; path: string; ids: string[]; sample: string }>("/api/prod/harvest", {}),
  gate: () => post<ProdRun>("/api/prod/gate", {}),
  reset: () => post<{ ok: boolean }>("/api/prod/reset", {}),
};
