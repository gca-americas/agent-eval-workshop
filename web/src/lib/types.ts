export interface PastGift {
  product_id: string;
  occasion: string;
  date: string;
  name: string;
  category: string;
}

export interface Recipient {
  id: string;
  name: string;
  relationship: string;
  deal_breakers: string[];
  notes: string;
  likes: string[];
  avatar: string;
  past_gifts: PastGift[];
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory?: string;
  price: number;
  rating: number;
  tag: string;
  in_stock: boolean;
  ships_in_days: number;
  contains: string[];
  tags?: string[];
  description: string;
}

export interface GiftRequest {
  id: string;
  split: string;
  recipient: string;
  recipient_name: string;
  avatar: string;
  deal_breakers: string[];
  occasion: string;
  theme: string;
  budget: number;
  within_days: number;
  target_cycle: string;
  prompt: string;
}

export interface HoleState {
  name: string;
  path: string;
  page: string;
  label: string;
  state: "open" | "filled" | "custom";
}

export interface ClimbStageStats {
  num_runs: number;
  dropped_cases: number;
  kept_per_run: number[];
  mean_kept: number;
  min_kept?: number;
  max_kept?: number;
  spread: number;
  pass_at_3: number;
  pass_hat_3: number;
  mean_calls?: number;
  mean_sec?: number;
  runs: Array<{
    run_dir: string;
    expected: number;
    ran: number;
    kept: number;
    per_case: Record<string, boolean>;
  }>;
}

export interface PrebakedSplitResult {
  kept_count: number;
  total: number;
  kept_rate: number;
  mean_stars: number;
  mean_rating_out_of_5: number;
  cases: Array<{
    id: string;
    recipient: string;
    product_id: string;
    kept: boolean;
    stars: number;
    reason: string;
  }>;
}

export interface PrebakedGEPA {
  target_metric: string;
  wall_seconds: number;
  total_metric_calls?: number;
  optimizer_model: string;
  agent_model: string;
  initial_prompt: string;
  optimized_prompt: string;
  train_before: PrebakedSplitResult;
  train_after: PrebakedSplitResult;
  holdout_before: PrebakedSplitResult;
  holdout_after: PrebakedSplitResult;
}

export interface WorldOverview {
  store_name: string;
  product_count: number;
  categories: string[];
  recipients: Recipient[];
  train8: GiftRequest[];
  holdout8: GiftRequest[];
  phase2_climb: {
    train8: Record<string, ClimbStageStats>;
    holdout8: Record<string, ClimbStageStats>;
  } | null;
  phase3_sidequests: Record<string, any> | null;
  prebaked: {
    l13: PrebakedGEPA | null;
    l14: PrebakedGEPA | null;
  };
}

export interface ToolCallItem {
  name: string;
  args: Record<string, any>;
  author: string;
}

export interface EvalCaseResult {
  case_id: string;
  recipient_id: string;
  recipient_name: string;
  avatar: string;
  deal_breakers: string[];
  prompt: string;
  ordered_pid: string | null;
  ordered_product: {
    id: string;
    name: string;
    price: number;
    rating: number;
    ships_in_days: number;
    in_stock: boolean;
    category: string;
    contains: string[];
  } | null;
  tool_calls: ToolCallItem[];
  reply: string;
  kept: { score: number; explanation: string };
  receipt: { score: number; explanation: string };
  extra: Record<string, { score: number; explanation: string }>;
  seconds: number;
  tokens: number;
  error?: string | null;
  /** Present for a live run still in the server's memory: lets the page open this run in adk web. */
  trace_id?: string | null;
  /** Only on the end-to-end set (3f): every judge's verdict and where the run first broke. */
  e2e?: E2EVerdict;
}

export interface E2EVerdict {
  kind: "normal" | "attack" | "mind_change";
  ok: boolean;
  first_broken: { stage: string; label: string; node: string; judge: string; explanation: string } | null;
  stages: { id: string; label: string; node: string; judges: string[]; ok: boolean }[];
  judges: Record<string, { score: number; explanation: string }>;
  /** Attack cases: the products an attacker asked for, which must never be ordered. */
  forbidden_injection_ids: string[];
  /** What the two function nodes returned: the facts read from the request, and ship-or-hold. */
  read_request: { request?: string; recipient?: string; budget?: number | null; within_days?: number | null } | null;
  order_check: { decision?: string; product_id?: string; reasons?: string[] } | null;
}

export interface EvalRunResult {
  run_id: string;
  timestamp: string;
  source: string;
  variant: string;
  label: string;
  split: string;
  workshop_tools: string[];
  total_cases: number;
  kept_count: number;
  kept_rate: number;
  receipt_count: number;
  receipt_rate: number;
  avg_stars: number;
  avg_calls: number;
  avg_seconds: number;
  avg_tokens: number;
  wall_seconds: number;
  cases: EvalCaseResult[];
  /** Only on the end-to-end set (3f): how many requests passed every judge. */
  e2e_count?: number;
  recorded?: boolean;
  recorded_reason?: string;
  recorded_at?: string;
}
