import { motion } from "framer-motion";
import { CheckCircle2, Clock, Receipt, Sparkles, Star, Wrench, XCircle } from "lucide-react";
import type { EvalRunResult } from "../lib/types";

export function Scoreboard({
  run,
  title = "Gifts Kept",
  showReceipt = false,
  showStars = false,
}: {
  run: EvalRunResult;
  title?: string;
  showReceipt?: boolean;
  showStars?: boolean;
}) {
  const allGood = run.kept_count === run.total_cases && run.total_cases > 0;
  const pct = run.total_cases > 0 ? Math.round((run.kept_count / run.total_cases) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl border border-hairline bg-card p-6 md:p-8 shadow-xl"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Giant Primary Score */}
        <div className="flex items-center gap-6">
          <div
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl text-5xl font-black"
            style={{
              background: allGood
                ? "color-mix(in srgb, var(--kept) 18%, transparent)"
                : "color-mix(in srgb, var(--returned) 18%, transparent)",
              color: allGood ? "var(--kept)" : "var(--returned)",
            }}
          >
            {allGood ? "🎁" : "📦"}
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.22em] text-fg-muted">{title}</p>
            <div className="mt-1 flex items-baseline gap-3">
              <span
                className="font-display text-6xl md:text-7xl font-black tabular-nums leading-none"
                style={{ color: allGood ? "var(--kept)" : run.kept_count > 0 ? "var(--gold)" : "var(--returned)" }}
              >
                {run.kept_count}
              </span>
              <span className="text-3xl md:text-4xl font-bold text-fg-muted">/ {run.total_cases}</span>
              <span className="ml-2 rounded-full bg-card-soft px-3.5 py-1 text-lg font-extrabold text-fg">
                {pct}%
              </span>
            </div>
            <p className="mt-2 font-mono text-sm text-fg-muted">
              {run.label} · {run.split} · {run.wall_seconds}s wall
            </p>
          </div>
        </div>

        {/* Visual Gift Box Dots + Secondary Gauges */}
        <div className="flex flex-col gap-4 lg:items-end">
          <div className="flex flex-wrap gap-2">
            {run.cases.map((c) => {
              const ok = (c.kept.score ?? 0) >= 1;
              return (
                <div
                  key={c.case_id}
                  title={`${c.recipient_name}: ${c.kept.explanation}`}
                  className="flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-base font-bold transition-transform hover:scale-105"
                  style={{
                    borderColor: ok
                      ? "color-mix(in srgb, var(--kept) 55%, transparent)"
                      : "color-mix(in srgb, var(--returned) 55%, transparent)",
                    background: ok
                      ? "color-mix(in srgb, var(--kept) 14%, transparent)"
                      : "color-mix(in srgb, var(--returned) 14%, transparent)",
                    color: ok ? "var(--kept)" : "var(--returned)",
                  }}
                >
                  <span className="text-xl">{c.avatar}</span>
                  {ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 text-base font-semibold">
            {showReceipt && (
              <span
                className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-card-soft px-4 py-2"
                style={{ color: run.receipt_count === run.total_cases ? "var(--kept)" : "var(--gold)" }}
              >
                <Receipt size={18} /> Receipt: {run.receipt_count}/{run.total_cases}
              </span>
            )}
            {showStars && (
              <span className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-card-soft px-4 py-2 text-gold">
                <Star size={18} fill="currentColor" /> Avg ★{run.avg_stars.toFixed(2)}
              </span>
            )}
            <span className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-card-soft px-4 py-2 text-sky">
              <Wrench size={18} /> {run.avg_calls} calls
            </span>
            <span className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-card-soft px-4 py-2 text-fg-muted">
              <Clock size={18} /> {run.avg_seconds}s/case
            </span>
            {run.avg_tokens > 0 && (
              <span className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-card-soft px-4 py-2 text-violet">
                <Sparkles size={18} /> {run.avg_tokens.toLocaleString()} tok
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
