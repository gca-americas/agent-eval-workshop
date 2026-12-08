import { useEffect, useState } from "react";
import { lab, type GoldenResponse, type GoldenSide, type Step } from "../lib/lab";
import { AdkLink, ErrorNote, GREEN, RED, RecordedChip, RunButton } from "../components/lab";

/**
 * Two hands-on pieces that sit under the dataset runs:
 *   TryBox       type a request (or an attack), pick an agent version, see this dimension's judge score it
 *   GoldenPanel  adk web's built-in metrics: one run saved as the golden path, a second run compared with it
 */

export type AgentChoice = { variant: string; label: string };

function AgentPills({ agents, value, onChange }: { agents: AgentChoice[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      {agents.map((a) => (
        <button
          key={a.variant}
          onClick={() => onChange(a.variant)}
          aria-pressed={a.variant === value}
          className={`rounded-2xl border-2 px-5 py-3 text-xl font-bold ${
            a.variant === value ? "border-vibe-blue bg-vibe-blue/10 text-vibe-blue" : "border-hairline text-fg-muted hover:text-fg"
          }`}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

/* ───────── the golden path ───────── */

const INK = "#1f1f1f";
const MUTED = "#5d5d5f";

function callText(s: Step): string {
  const args = Object.entries(s.args ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${typeof v === "string" ? JSON.stringify(v) : String(v)}`)
    .join(", ");
  return `${s.name}(${args})`;
}

function RunColumn({ title, icon, side, other }: { title: string; icon: string; side?: GoldenSide; other?: GoldenSide }) {
  const calls = side?.calls ?? [];
  return (
    <div className="min-w-0 flex-1 space-y-3">
      <p className="flex items-center gap-3 text-2xl font-bold" style={{ color: INK }}>
        <img src={`/icons/icon_${icon}.png`} alt="" className="h-10 w-10" /> {title}
      </p>
      <div className="space-y-1.5">
        {calls.length === 0 && <p className="font-mono text-lg" style={{ color: MUTED }}>tool calls ?</p>}
        {calls.map((c, i) => {
          const same = other ? other.calls[i] !== undefined && callText(other.calls[i]) === callText(c) : true;
          return (
            <p
              key={i}
              className="break-words rounded-xl border px-3 py-1.5 font-mono text-[0.95rem]"
              style={{ color: INK, borderColor: same ? "#d9d9de" : "#f59e0b", background: same ? "#fafafa" : "#fffbeb" }}
            >
              {callText(c)}
            </p>
          );
        })}
      </div>
      <p className="text-xl" style={{ color: INK }}>
        <img src="/icons/icon_gift.png" alt="" className="mr-2 inline h-8 w-8" />
        {side ? (side.ordered ? `${side.ordered.name} · $${side.ordered.price}` : "no order") : "?"}
      </p>
    </div>
  );
}

function Verdict({ source, name, asks, value, ok }: { source: string; name: string; asks: string; value: string; ok: boolean | null }) {
  const color = ok === null ? MUTED : ok ? GREEN : RED;
  return (
    <div className="flex-1 rounded-2xl border-2 px-5 py-4" style={{ borderColor: ok === null ? "#d9d9de" : color, minWidth: "15rem" }}>
      <p className="font-mono text-sm uppercase tracking-wider" style={{ color: MUTED }}>
        {source}
      </p>
      <p className="font-mono text-lg font-bold" style={{ color: INK }}>
        {name}
      </p>
      <p className="text-xl" style={{ color: MUTED }}>
        {asks}
      </p>
      <p className="mt-1 text-4xl font-bold tabular-nums" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

const GOLDEN_AGENTS: AgentChoice[] = [
  { variant: "day_one", label: "day-one" },
  { variant: "cycle3_gift_history", label: "cycle-3" },
];

export function GoldenPanel() {
  const [variant, setVariant] = useState(GOLDEN_AGENTS[0].variant);
  const [res, setRes] = useState<GoldenResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setRes(null), [variant]);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.golden(variant));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const metric = (name: string) => res?.metrics.find((m) => m.name === name);
  const traj = metric("tool_trajectory_avg_score");
  const words = metric("response_match_score");
  const keptOk = res ? res.rerun.kept.score >= 1 : null;

  return (
    <>
      <div className="space-y-6 rounded-3xl border border-hairline bg-white px-7 py-6 shadow-sm">
        <p className="text-xl font-semibold" style={{ color: INK }}>
          {res?.request ?? "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days."}
        </p>
        <div className="flex flex-col gap-8 md:flex-row">
          <RunColumn title="Run 1 · saved as golden" icon="receipt" side={res?.golden} other={res?.rerun} />
          <RunColumn title="Run 2 · compared with it" icon="loop" side={res?.rerun} other={res?.golden} />
        </div>
        <div className="flex flex-wrap gap-4">
          <Verdict
            source="adk web · built in" name="tool_trajectory_avg_score" asks="same tool calls?"
            value={traj ? `${traj.score.toFixed(2)} ${traj.passed ? "PASS" : "FAIL"}` : "?"} ok={traj ? traj.passed : null}
          />
          <Verdict
            source="adk web · built in" name="response_match_score" asks="same words?"
            value={words ? `${words.score.toFixed(2)} ${words.passed ? "PASS" : "FAIL"}` : "?"} ok={words ? words.passed : null}
          />
          <Verdict
            source="our judge · kept.py" name="kept" asks="right gift?"
            value={res ? (keptOk ? "kept" : "returned") : "?"} ok={keptOk}
          />
        </div>
        {res && (
          <p className="font-mono text-lg" style={{ color: keptOk ? GREEN : RED }}>
            {res.rerun.kept.explanation}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <AgentPills agents={GOLDEN_AGENTS} value={variant} onChange={setVariant} />
        <RunButton label="Run it twice" busy={busy} onClick={run} />
        <RecordedChip of={res} />
      </div>
      <ErrorNote error={error} />
      {res?.golden.adk_url && (
        <div className="flex flex-wrap items-center gap-4 text-xl">
          <span className="font-mono text-fg-muted">run 1</span> <AdkLink url={res.golden.adk_url} />
          <span className="font-mono text-fg-muted">run 2</span> <AdkLink url={res.rerun.adk_url} />
        </div>
      )}
    </>
  );
}
