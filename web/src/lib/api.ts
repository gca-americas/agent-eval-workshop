import { modeHeaders } from "./mode";
import type { EvalCaseResult, EvalRunResult, HoleState, Product, WorldOverview } from "./types";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { ...(init?.headers ?? {}), ...modeHeaders() } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `${res.status} ${res.statusText}`);
  }
  return data as T;
}

export const api = {
  overview: () => jsonFetch<WorldOverview>("/api/world/overview"),

  catalog: (params: { q?: string; category?: string; max_price?: number; in_stock_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.category) qs.set("category", params.category);
    if (params.max_price) qs.set("max_price", String(params.max_price));
    if (params.in_stock_only) qs.set("in_stock_only", "true");
    return jsonFetch<{ total: number; items: Product[] }>(`/api/world/catalog?${qs.toString()}`);
  },

  harvestReturn: (body: { recipient: string; theme: string; budget: number; within_days: number; returned_note: string }) =>
    jsonFetch<{ case: Record<string, any> }>("/api/world/harvest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  holes: () => jsonFetch<{ holes: HoleState[] }>("/api/code/holes"),

  readFile: (path: string) =>
    jsonFetch<{
      path: string;
      content: string;
      validation: { valid: boolean; message: string; line?: number; import_error?: string };
      holes: HoleState[];
    }>(`/api/code?path=${encodeURIComponent(path)}`),

  writeFile: (path: string, content: string) =>
    jsonFetch<{
      path: string;
      content: string;
      validation: { valid: boolean; message: string; line?: number; import_error?: string };
      holes: HoleState[];
    }>("/api/code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, content }),
    }),

  resetFile: (path: string) =>
    jsonFetch<{
      path: string;
      content: string;
      validation: { valid: boolean; message: string; line?: number; import_error?: string };
      holes: HoleState[];
    }>("/api/code/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
    }),

  fillHoles: (names: string[]) =>
    jsonFetch<{ filled: string[]; holes: HoleState[] }>("/api/code/holes/fill", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names }),
    }),

  resetHoles: (names: string[]) =>
    jsonFetch<{ carved: string[]; holes: HoleState[] }>("/api/code/holes/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names }),
    }),

  runEval: (body: {
    source: "workshop" | "team_workflow" | "variant";
    variant?: string;
    split: string;
    model?: string;
    use_workshop_graders?: boolean;
  }) =>
    jsonFetch<EvalRunResult>("/api/eval/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  evalHistory: () => jsonFetch<{ runs: EvalRunResult[] }>("/api/eval/history"),

  /** 3f: one typed attack through the whole team, graded by every judge. Live only. */
  e2eTry: (body: { attack: string; source?: "team_workflow" | "variant"; variant?: string }) =>
    jsonFetch<{ label: string; base: string; case: EvalCaseResult }>("/api/eval/e2e-try", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  inspector: () =>
    jsonFetch<{ app: string; attached: boolean; status: string; inspector_url: string }>("/api/eval/inspector"),

  gradeRubric: (custom_reply?: string) =>
    jsonFetch<{
      hole_filled: boolean;
      message?: string;
      results: Array<{
        id: string;
        label: string;
        expected: number | null;
        response: string;
        kept_score: number | null;
        builtin_score: number | null;
        rubric_score: number;
        rubric_explanation: string;
      }>;
    }>("/api/eval/grade-rubric", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ custom_reply: custom_reply || null }),
    }),

  runGate: (body: { source: "workshop" | "variant"; variant?: string }) =>
    jsonFetch<{
      hole_filled: boolean;
      exit_code: number;
      verdict: string;
      reason: string;
      thresholds: Record<string, number>;
      run: EvalRunResult;
    }>("/api/eval/gate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),

  shopOne: (body: {
    recipient_id: string;
    theme: string;
    budget: number;
    within_days: number;
    variant: string;
  }) =>
    jsonFetch<{
      variant: string;
      label: string;
      prompt: string;
      recipient: { id: string; name: string; avatar: string; deal_breakers: string[] };
      ordered_product: Product | null;
      is_kept: boolean | null;
      reasons: string[];
      tool_calls: Array<{ name: string; args: Record<string, any>; author: string }>;
      web_sources: Array<{ title: string; url: string }>;
      reply: string;
      seconds: number;
    }>("/api/eval/shop-one", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
};
