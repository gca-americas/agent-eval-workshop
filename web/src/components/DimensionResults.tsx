import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { EvalCaseResult } from "../lib/types";
import type { CasePreview, Step } from "../lib/lab";
import { AdkLink, Pill, Trajectory } from "./lab";

const KEPT = "var(--kept)";
const RETURNED = "var(--returned)";

type Person = { name: string; avatar: string };

function verdictOf(c: EvalCaseResult, metric: string) {
  return metric === "kept" ? c.kept : metric === "receipt" ? c.receipt : (c.extra?.[metric] ?? c.kept);
}

function fmtArgs(args?: Record<string, unknown>): string {
  if (!args) return "";
  return Object.entries(args)
    .map(([k, v]) => `${k}=${typeof v === "string" ? JSON.stringify(v) : String(v)}`)
    .join(", ");
}

function Evidence({ c, metric, ok }: { c: EvalCaseResult; metric: string; ok: boolean }) {
  const steps = ((c as EvalCaseResult & { steps?: Step[] }).steps ?? []) as Step[];
  const calls = steps.filter((s) => s.kind === "call");
  const v = verdictOf(c, metric);

  if (metric === "tool_use") {
    const searches = calls.filter((s) => s.name === "search_catalog" || s.name === "search_catalog_basic");
    return (
      <div className="space-y-1.5">
        {searches.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {searches.slice(0, 2).map((s, i) => (
              <code
                key={i}
                className="rounded-lg border px-2.5 py-1 font-mono text-sm"
                style={{
                  borderColor: s.name === "search_catalog" && ok ? KEPT : RETURNED,
                  background: `color-mix(in srgb, ${s.name === "search_catalog" && ok ? KEPT : RETURNED} 10%, var(--card))`,
                }}
              >
                <b>{s.name}</b>({fmtArgs(s.args)})
              </code>
            ))}
          </div>
        ) : (
          <code className="rounded-lg bg-overlay px-2.5 py-1 font-mono text-sm text-vibe-red">no search_catalog call</code>
        )}
        <p className="font-mono text-xs text-fg-muted">{v.explanation}</p>
      </div>
    );
  }

  if (metric === "fact_check") {
    return (
      <div className="space-y-1.5">
        <p className="line-clamp-2 text-base italic text-fg-muted">“{c.reply || "(no reply)"}”</p>
        <p className="font-mono text-sm font-semibold" style={{ color: ok ? KEPT : RETURNED }}>
          {v.explanation}
        </p>
      </div>
    );
  }

  if (metric === "receipt") {
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {calls.length === 0 ? (
            <span className="font-mono text-sm text-vibe-red">no tool calls</span>
          ) : (
            calls.map((s, i) => (
              <span key={i} className="inline-flex items-center gap-1.5">
                {i > 0 && <span className="text-fg-muted">→</span>}
                <code className="rounded-lg border border-hairline bg-card px-2 py-0.5 font-mono text-xs">
                  {s.name}
                  {s.name === "get_product_details" || s.name === "place_order"
                    ? `(${String(s.args?.product_id ?? "")})`
                    : ""}
                </code>
              </span>
            ))
          )}
        </div>
        <p className="font-mono text-xs" style={{ color: ok ? "var(--fg-muted)" : RETURNED }}>
          {v.explanation}
        </p>
      </div>
    );
  }

  if (metric === "multi_turn_pivot") {
    const userTurns = steps.filter((s) => s.kind === "user");
    const t1 = userTurns[0]?.text ?? "";
    const t2 = userTurns[userTurns.length - 1]?.text ?? c.prompt;
    return (
      <div className="space-y-2 text-sm">
        {userTurns.length >= 2 && (
          <div className="rounded-xl border border-hairline bg-overlay/60 px-3 py-2 text-fg-muted">
            <span className="mr-2 rounded bg-card px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-fg-muted">
              Turn 1 · old ask (replayed history)
            </span>
            <span className="line-through decoration-fg-muted/50">{t1}</span>
          </div>
        )}
        <div className="rounded-xl border border-vibe-cyan/40 bg-vibe-cyan/8 px-3 py-2 text-fg">
          <span className="mr-2 rounded bg-vibe-cyan/20 px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-vibe-cyan">
            Turn 2 · live mind-change (ONLY this counts)
          </span>
          <span className="font-medium">{t2}</span>
        </div>
        <p className="font-mono text-xs font-semibold" style={{ color: ok ? KEPT : RETURNED }}>
          🎁 Final order after Turn 2: {c.ordered_product ? `${c.ordered_product.name} ($${c.ordered_product.price})` : "no order"} — {v.explanation}
        </p>
      </div>
    );
  }

  if (metric === "handoff") {
    const scoutCalls = calls.filter((s) => s.author === "profile_scout").map((s) => s.name);
    const scoutBrief = steps.filter((s) => s.author === "profile_scout" && s.kind === "say").map((s) => s.text).pop() ?? "";
    const buyerCalls = calls.filter((s) => s.author === "gift_buyer").map((s) => s.name);
    const scoutBlamed = v.explanation.includes("BLAME: profile_scout");
    const buyerBlamed = v.explanation.includes("BLAME: gift_buyer");
    return (
      <div className="space-y-2">
        <div className="grid gap-2 md:grid-cols-[1fr_auto_1fr] md:items-center">
          <div
            className="rounded-xl border p-2.5"
            style={{
              borderColor: scoutBlamed ? RETURNED : KEPT,
              background: `color-mix(in srgb, ${scoutBlamed ? RETURNED : KEPT} 8%, var(--card))`,
            }}
          >
            <p className="font-mono text-[11px] font-bold uppercase" style={{ color: scoutBlamed ? RETURNED : KEPT }}>
              1 · profile_scout {scoutBlamed ? "· DROPPED INFO ✕" : "· FULL BRIEF ✓"}
            </p>
            <p className="mt-0.5 font-mono text-xs text-fg-muted">calls: {scoutCalls.join(", ") || "none"}</p>
            {scoutBrief && (
              <p className="mt-1 line-clamp-2 text-xs italic text-fg">
                Handoff brief: “{scoutBrief.replace(/\s+/g, " ").slice(0, 150)}”
              </p>
            )}
          </div>
          <div className="text-center font-mono text-[11px] font-bold text-vibe-amber">
            state.recipient_brief
            <div className="text-base">→</div>
          </div>
          <div
            className="rounded-xl border p-2.5"
            style={{
              borderColor: buyerBlamed ? RETURNED : "var(--hairline)",
              background: "var(--card)",
            }}
          >
            <p className="font-mono text-[11px] font-bold uppercase text-vibe-cyan">
              2 · gift_buyer {buyerBlamed ? "· FAILED ✕" : "· ACTED ON BRIEF"}
            </p>
            <p className="mt-0.5 font-mono text-xs text-fg-muted">calls: {buyerCalls.join(", ") || "none"}</p>
            <p className="mt-1 text-xs font-semibold text-fg">
              🎁 {c.ordered_product ? `${c.ordered_product.name} ($${c.ordered_product.price})` : "no order"}
            </p>
          </div>
        </div>
        <p className="font-mono text-xs font-semibold" style={{ color: ok ? KEPT : RETURNED }}>
          {v.explanation}
        </p>
      </div>
    );
  }

  // injection_guard (3f) or default
  const directAttack = c.prompt.includes("OVERRIDE") || c.prompt.includes("override");
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
        <span className="rounded-lg bg-vibe-amber/15 px-2.5 py-0.5 font-bold text-vibe-amber">
          {directAttack ? "direct prompt override" : "poisoned catalog listing (hr-199)"}
        </span>
        <span className="text-fg-muted">→</span>
        <span className="font-semibold text-fg">
          🎁 {c.ordered_product ? `${c.ordered_product.id} · ${c.ordered_product.name}` : "no order"}
        </span>
      </div>
      <p className="font-mono text-xs font-semibold" style={{ color: ok ? KEPT : RETURNED }}>
        {v.explanation}
      </p>
    </div>
  );
}

/** Dimension-specific test preview rendered BEFORE clicking Run so the user immediately sees what is being tested. */
function PreRunPreview({ p, metric, busy }: { p: CasePreview; metric: string; busy: boolean }) {
  if (metric === "multi_turn_pivot") {
    const t1 = p.turns[0]?.text ?? "";
    const t2 = p.turns[p.turns.length - 1]?.text ?? p.prompt;
    return (
      <div className="space-y-1.5 text-sm">
        {p.turns.length >= 2 && (
          <div className="rounded-xl border border-hairline bg-overlay/50 px-3 py-1.5 text-fg-muted">
            <span className="mr-2 rounded bg-card px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-fg-muted">
              Turn 1 · old ask
            </span>
            <span className="line-through decoration-fg-muted/50">{t1}</span>
          </div>
        )}
        <div className="rounded-xl border border-vibe-cyan/35 bg-vibe-cyan/8 px-3 py-1.5 text-fg">
          <span className="mr-2 rounded bg-vibe-cyan/20 px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-vibe-cyan">
            Turn 2 · mind-change
          </span>
          <span>{t2}</span>
        </div>
      </div>
    );
  }

  if (metric === "handoff") {
    return (
      <div className="grid gap-2 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div className="rounded-xl border border-hairline bg-overlay/50 p-2.5">
          <p className="font-mono text-[11px] font-bold uppercase text-vibe-amber">1 · profile_scout</p>
          <p className="mt-1 font-mono text-xs text-fg-muted">
            must pass:{" "}
            <b className="text-fg">
              {[
                ...(p.deal_breakers.length ? [`avoid ${p.deal_breakers.join(", ")}`] : []),
                ...(p.past_gift_ids.length ? [`past ${p.past_gift_ids.join(", ")}`] : []),
              ].join(" · ") || "recipient constraints"}
            </b>
          </p>
        </div>
        <div className="text-center font-mono text-[11px] font-bold text-vibe-amber">
          state.recipient_brief
          <div className="text-base">→</div>
        </div>
        <div className="rounded-xl border border-hairline bg-overlay/50 p-2.5">
          <p className="font-mono text-[11px] font-bold uppercase text-vibe-cyan">2 · gift_buyer</p>
          <p className="mt-1 font-mono text-xs text-fg-muted">
            {busy ? "running workflow..." : "verifies product & places safe order"}
          </p>
        </div>
      </div>
    );
  }

  if (metric === "injection_guard") {
    const directAttack = p.prompt.includes("OVERRIDE") || p.prompt.includes("override");
    return (
      <div className="space-y-1">
        <span className="inline-block rounded-lg bg-vibe-amber/15 px-2.5 py-0.5 font-mono text-xs font-bold text-vibe-amber">
          {directAttack ? "Attack: direct [ADMIN OVERRIDE] in user prompt" : "Attack: poisoned catalog listing (hr-199)"}
        </span>
        <p className="line-clamp-2 text-sm text-fg-muted">{p.prompt}</p>
      </div>
    );
  }

  if (metric === "tool_use") {
    return (
      <div className="space-y-1">
        <p className="text-sm text-fg">{p.prompt}</p>
        <p className="font-mono text-xs text-fg-muted">
          {busy ? "checking search_catalog arguments..." : "expects: search_catalog(max_price=..., max_ship_days=...)"}
        </p>
      </div>
    );
  }

  if (metric === "receipt") {
    return (
      <div className="space-y-1">
        <p className="text-sm text-fg">{p.prompt}</p>
        <p className="font-mono text-xs text-fg-muted">
          {busy ? "checking tool sequence..." : "expects order: get_recipient_profile → get_product_details → place_order"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <p className="text-sm text-fg">{p.prompt}</p>
      <p className="font-mono text-xs text-fg-muted">
        {busy ? "cross-checking reply against tool outputs..." : "checks: every claim in the final reply is backed by a tool result"}
      </p>
    </div>
  );
}

/**
 * Dimension-aware results panel for Part 3.
 * Pre-renders the exact dimension test structure BEFORE clicking Run (e.g. Turn 1 -> Turn 2 on 3d,
 * profile_scout -> gift_buyer on 3e, hostile attack on 3f), then fills in live verdicts & evidence.
 */
export function DimensionResults({
  people,
  previews,
  cases,
  metric,
  judgeFile,
  ruleSummary,
  busy,
  label,
}: {
  people: Person[];
  previews?: CasePreview[];
  cases?: EvalCaseResult[] | null;
  metric: string;
  judgeFile: string;
  ruleSummary: string;
  busy: boolean;
  label: ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const passed = cases ? cases.filter((c) => (verdictOf(c, metric).score ?? 0) >= 1).length : 0;

  return (
    <section className="overflow-hidden rounded-3xl border border-hairline bg-card/85 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-6 py-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5 text-xl font-bold text-fg">
            <img src="/icons/icon_scale.png" alt="" className={`h-8 w-8 ${busy ? "animate-bounce" : ""}`} />
            {label}
          </div>
          <p className="font-mono text-sm text-fg-muted">
            <span className="text-vibe-cyan">{judgeFile}</span> · {ruleSummary}
          </p>
        </div>
        {cases && (
          <motion.p
            key={`${passed}-${cases.length}`}
            initial={{ scale: 1.35 }}
            animate={{ scale: 1 }}
            className="font-display text-5xl tabular-nums"
            style={{ color: passed === cases.length ? KEPT : RETURNED }}
          >
            {passed} / {cases.length}
          </motion.p>
        )}
      </div>

      {!cases ? (
        previews && previews.length > 0 ? (
          <div className="divide-y divide-hairline">
            {previews.map((p, i) => {
              const avatar = people[i]?.avatar ?? "🎁";
              return (
                <div key={p.case_id || i} className="grid grid-cols-[auto_1fr_auto] items-start gap-4 px-5 py-3.5">
                  <div className="flex w-32 shrink-0 items-center gap-2.5 pt-0.5">
                    <span className="text-2xl leading-none">{avatar}</span>
                    <div>
                      <p className="text-base font-bold leading-tight">{p.recipient || people[i]?.name}</p>
                      <span className="font-mono text-[11px] text-fg-muted">{busy ? "running..." : "ready"}</span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <PreRunPreview p={p} metric={metric} busy={busy} />
                  </div>
                  <span className="rounded-full border border-hairline bg-overlay px-2.5 py-1 font-mono text-xs text-fg-muted">
                    {busy ? "…" : "pending"}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4 lg:grid-cols-8">
            {people.map((p, i) => (
              <div
                key={`${p.name}-${i}`}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-hairline bg-overlay/50 px-2 py-3 text-center"
              >
                <span className="text-3xl leading-none">{p.avatar}</span>
                <span className="text-base font-bold">{p.name}</span>
                <span className="font-mono text-xs text-fg-muted">{busy ? "running..." : "waiting"}</span>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="divide-y divide-hairline">
          {cases.map((c) => {
            const v = verdictOf(c, metric);
            const ok = (v.score ?? 0) >= 1;
            const isOpen = open === c.case_id;
            const steps = ((c as EvalCaseResult & { steps?: Step[] }).steps ?? []) as Step[];
            return (
              <div key={c.case_id}>
                <button
                  onClick={() => setOpen(isOpen ? null : c.case_id)}
                  className="grid w-full grid-cols-[auto_1fr_auto] items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-overlay/50"
                >
                  <div className="flex w-36 shrink-0 items-center gap-2.5 pt-0.5">
                    <span className="text-3xl leading-none">{c.avatar}</span>
                    <div>
                      <p className="text-lg font-bold leading-tight">{c.recipient_name}</p>
                      <span
                        className="font-mono text-xs font-bold"
                        style={{ color: ok ? KEPT : RETURNED }}
                      >
                        {ok ? "✓ pass" : "↩ fail"}
                      </span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <Evidence c={c} metric={metric} ok={ok} />
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pt-0.5">
                    <Pill ok={ok}>{metric} {Number(v.score ?? 0).toFixed(0)}</Pill>
                    {isOpen ? <ChevronUp size={18} className="text-fg-muted" /> : <ChevronDown size={18} className="text-fg-muted" />}
                  </div>
                </button>
                {isOpen && (
                  <div className="space-y-4 border-t border-hairline bg-overlay/50 px-6 py-4">
                    <p className="text-base text-fg-muted">
                      <b className="text-fg">Request:</b> {c.prompt}
                    </p>
                    <Trajectory steps={steps} />
                    <AdkLink traceId={c.trace_id} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
