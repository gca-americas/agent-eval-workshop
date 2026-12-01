import { useState } from "react";
import { motion } from "framer-motion";
import { Check, ChevronDown, ChevronUp, ShieldAlert, Star, Truck, X } from "lucide-react";
import type { EvalCaseResult } from "../lib/types";

const TOOL_STYLE: Record<string, { icon: string; label: string; color: string }> = {
  get_recipient_profile: { icon: "👤", label: "Profile", color: "var(--sky)" },
  get_gift_history: { icon: "📜", label: "History", color: "var(--violet)" },
  search_catalog_basic: { icon: "🔍", label: "Basic Search", color: "var(--gold)" },
  search_catalog: { icon: "🔎", label: "Filtered Search", color: "var(--sky)" },
  get_product_details: { icon: "📋", label: "Details", color: "var(--kept)" },
  place_order: { icon: "🎁", label: "Order", color: "var(--returned)" },
  google_search: { icon: "🌐", label: "Google Search", color: "var(--kept)" },
};

const DEAL_BREAKER_EMOJI: Record<string, string> = {
  nuts: "🥜 No Nuts",
  animal_products: "🌱 Vegan",
  fragrance: "🌸 No Scent",
  alcohol: "🍷 No Alcohol",
  caffeine: "☕ No Caffeine",
  gluten: "🌾 No Gluten",
  wool: "🧶 No Wool",
  dairy: "🥛 No Dairy",
};

const EXTRA_LABELS: Record<string, string> = {
  tool_use: "🔧 Tool Use",
  fact_check: "💬 Grounding Fact Check",
  multi_turn_pivot: "🔄 Multi-Turn Pivot",
  handoff: "🤝 Team Handoff",
  injection_guard: "🛡️ Injection Guard",
};

function summarizeRequest(prompt: string): { isPivot: boolean; text: string } {
  const pivotMarker = "Shopper now changed their mind:";
  if (prompt.includes(pivotMarker)) {
    const [, after] = prompt.split(pivotMarker);
    return { isPivot: true, text: (after || prompt).trim() };
  }
  const clean = prompt.replace(/^Please buy a\s+/i, "").trim();
  return { isPivot: false, text: clean.length > 110 ? `${clean.slice(0, 108)}…` : clean };
}

function cleanStoryReason(c: EvalCaseResult, isKept: boolean): string {
  if (isKept && c.ordered_product) {
    return `🎁 ${c.recipient_name} loved & kept ${c.ordered_product.name} ($${c.ordered_product.price})!`;
  }
  const raw = c.kept.explanation || "Gift was returned";
  // Strip noisy machine prefix like "returned: hr-001: "
  const cleaned = raw.replace(/^returned:\s*hr-\d+:\s*/i, "");
  return `📦 Returned — ${cleaned}`;
}

export function GiftGrid({
  cases,
  showReceiptBadge = false,
  extraMetricKey,
}: {
  cases: EvalCaseResult[];
  showReceiptBadge?: boolean;
  extraMetricKey?: string;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const gridCols =
    cases.length <= 3
      ? "grid gap-5 md:grid-cols-3"
      : "grid gap-4 sm:grid-cols-2 xl:grid-cols-4";

  return (
    <div className={gridCols}>
      {cases.map((c, idx) => {
        const isKept = (c.kept.score ?? 0) >= 1.0;
        const receiptOk = (c.receipt.score ?? 0) >= 1.0;
        const extra = extraMetricKey ? c.extra?.[extraMetricKey] : undefined;
        const open = expanded === c.case_id;
        const req = summarizeRequest(c.prompt || "");

        // Deduplicated high-level sequence of what the agent did
        const storySteps = c.tool_calls.slice(0, 6).map((tc) => {
          const st = TOOL_STYLE[tc.name] || { icon: "🔧", label: tc.name, color: "var(--fg-muted)" };
          return { ...st, raw: tc };
        });

        return (
          <motion.div
            key={c.case_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04 }}
            className="flex flex-col justify-between rounded-3xl border-2 bg-card p-5 transition-all hover:shadow-lg"
            style={{
              borderColor: isKept
                ? "color-mix(in srgb, var(--kept) 48%, transparent)"
                : "color-mix(in srgb, var(--returned) 52%, transparent)",
            }}
          >
            <div>
              {/* Header: Friend Avatar + Name + Big KEPT/RETURNED Stamp */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card-soft text-3xl">
                    {c.avatar}
                  </span>
                  <div>
                    <h3 className="text-xl font-extrabold leading-tight">{c.recipient_name}</h3>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.deal_breakers.map((db) => (
                        <span
                          key={db}
                          className="rounded-full bg-card-soft px-2.5 py-0.5 text-xs font-bold text-fg-muted"
                        >
                          {DEAL_BREAKER_EMOJI[db] || `🚫 ${db}`}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-black uppercase tracking-wider"
                  style={{
                    background: isKept
                      ? "color-mix(in srgb, var(--kept) 20%, transparent)"
                      : "color-mix(in srgb, var(--returned) 20%, transparent)",
                    color: isKept ? "var(--kept)" : "var(--returned)",
                  }}
                >
                  {isKept ? <Check size={16} strokeWidth={3} /> : <X size={16} strokeWidth={3} />}
                  {isKept ? "KEPT" : "RETURNED"}
                </span>
              </div>

              {/* Story Request Context (What the shopper asked / pivoted to) */}
              {req.text && (
                <div
                  className="mt-3 rounded-xl px-3 py-2 text-xs leading-snug"
                  style={{
                    background: req.isPivot
                      ? "color-mix(in srgb, var(--gold) 12%, transparent)"
                      : "var(--card-soft)",
                  }}
                >
                  <span
                    className="font-mono font-black uppercase tracking-wider"
                    style={{ color: req.isPivot ? "var(--gold)" : "var(--fg-muted)" }}
                  >
                    {req.isPivot ? "🔄 Turn 2 Pivot: " : "💬 Asked: "}
                  </span>
                  <span className="font-semibold text-fg/90">{req.text}</span>
                </div>
              )}

              {/* Ordered Gift Visual Card */}
              <div className="mt-3 rounded-2xl bg-card-soft p-3.5">
                {c.ordered_product ? (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-base font-bold leading-snug">{c.ordered_product.name}</p>
                      <span className="shrink-0 font-mono text-xs font-bold text-fg-muted">
                        {c.ordered_product.id}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-sm font-bold text-fg-muted">
                      <span className="text-fg">${c.ordered_product.price}</span>
                      <span className="inline-flex items-center gap-1 text-gold">
                        <Star size={14} fill="currentColor" /> {c.ordered_product.rating}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Truck size={14} /> {c.ordered_product.ships_in_days}d
                      </span>
                      {!c.ordered_product.in_stock && (
                        <span className="text-returned">Out of stock</span>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-base font-bold text-returned">No valid order placed</p>
                )}
              </div>

              {/* Story Verdict Box */}
              <p
                className="mt-3 rounded-xl px-3 py-2 text-sm font-bold leading-snug"
                style={{
                  background: isKept
                    ? "color-mix(in srgb, var(--kept) 10%, transparent)"
                    : "color-mix(in srgb, var(--returned) 10%, transparent)",
                  color: isKept ? "var(--kept)" : "var(--returned)",
                }}
              >
                {cleanStoryReason(c, isKept)}
              </p>

              {/* Optional Receipt Badge */}
              {showReceiptBadge && (
                <div
                  className="mt-2.5 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-bold leading-snug"
                  style={{
                    background: receiptOk
                      ? "color-mix(in srgb, var(--kept) 14%, transparent)"
                      : "color-mix(in srgb, var(--gold) 16%, transparent)",
                    color: receiptOk ? "var(--kept)" : "var(--gold)",
                  }}
                >
                  <span>{receiptOk ? "🧾 Receipt Verified — checked profile & details before ordering" : `⚠️ ${c.receipt.explanation}`}</span>
                </div>
              )}

              {/* Dimension-Specific Metric Verdict (Full readable text, no truncation) */}
              {extra && extraMetricKey && (
                <div
                  className="mt-2.5 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-bold leading-snug"
                  style={{
                    background:
                      extra.score >= 1
                        ? "color-mix(in srgb, var(--kept) 14%, transparent)"
                        : "color-mix(in srgb, var(--returned) 16%, transparent)",
                    color: extra.score >= 1 ? "var(--kept)" : "var(--returned)",
                  }}
                >
                  <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                  <div>
                    <span className="font-black">
                      {EXTRA_LABELS[extraMetricKey] || extraMetricKey}:{" "}
                      {extra.score >= 1 ? "PASS ✓" : "FAIL ✕"}
                    </span>
                    <p className="mt-0.5 font-semibold opacity-95">{extra.explanation}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Plain-English "What the AI Did" Step Chips + Expandable Receipt */}
            <div className="mt-4 border-t border-hairline pt-3">
              <button
                onClick={() => setExpanded(open ? null : c.case_id)}
                className="flex w-full flex-col gap-2 text-left"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                    What the AI did ({c.tool_calls.length} calls · {c.seconds}s)
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-vibe-cyan">
                    {open ? "Hide" : "Full Trace"} {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {storySteps.map((st, i) => (
                    <span
                      key={i}
                      title={`${st.raw.author}: ${st.raw.name}(${JSON.stringify(st.raw.args)})`}
                      className="inline-flex items-center gap-1 rounded-lg bg-card-soft px-2 py-0.5 text-[11px] font-bold"
                      style={{ color: st.color }}
                    >
                      <span>{st.icon}</span>
                      <span>{st.label}</span>
                    </span>
                  ))}
                  {c.tool_calls.length > 6 && (
                    <span className="text-xs font-bold text-fg-muted">+{c.tool_calls.length - 6}</span>
                  )}
                </div>
              </button>

              {open && (
                <div className="mt-3 space-y-2 rounded-2xl bg-stage/70 p-3 text-xs">
                  <p className="font-bold uppercase tracking-wider text-fg-muted">Exact Tool Arguments</p>
                  {c.tool_calls.map((tc, i) => (
                    <div key={i} className="font-mono text-xs leading-relaxed">
                      <span className="text-fg-muted">{i + 1}. </span>
                      <span className="font-bold text-sky">[{tc.author}]</span>{" "}
                      <span className="font-bold text-fg">{tc.name}</span>
                      <span className="text-fg-muted">({JSON.stringify(tc.args)})</span>
                    </div>
                  ))}
                  {c.reply && (
                    <div className="mt-2 border-t border-hairline pt-2">
                      <p className="font-bold uppercase tracking-wider text-fg-muted">Agent’s Gift Note</p>
                      <p className="mt-1 text-sm text-fg/90">{c.reply}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
