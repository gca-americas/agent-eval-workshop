import { useState } from "react";
import { lab, type GoldenResponse, type GoldenSide, type Step } from "../lib/lab";
import { AdkLink, ErrorNote, RecordedChip, RunButton } from "../components/lab";
import { AgentIdentityBar } from "../components/AgentBanner";

/**
 * Page 2c: ADK's built-in golden-path metrics (`tool_trajectory_avg_score` + `response_match_score`),
 * run directly on the attendee's own `workshop/agent.py` and compared side-by-side with our `kept.py` judge.
 */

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
    <div className="min-w-0 flex-1 space-y-3 rounded-2xl border border-hairline bg-overlay/45 p-4">
      <p className="flex items-center gap-3 text-xl font-bold text-fg">
        <img src={`/icons/icon_${icon}.png`} alt="" className="h-9 w-9" /> {title}
      </p>
      <div className="space-y-1.5">
        {calls.length === 0 && <p className="font-mono text-base text-fg-muted">Waiting for run...</p>}
        {calls.map((c, i) => {
          const same = other ? other.calls[i] !== undefined && callText(other.calls[i]) === callText(c) : true;
          return (
            <p
              key={i}
              className="break-words rounded-xl border px-3 py-1.5 font-mono text-sm"
              style={{
                borderColor: same ? "var(--hairline)" : "var(--vibe-amber)",
                background: same ? "var(--card)" : "color-mix(in srgb, var(--vibe-amber) 12%, transparent)",
              }}
            >
              {callText(c)}
            </p>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-lg">
        <span>
          <img src="/icons/icon_gift.png" alt="" className="mr-2 inline h-7 w-7" />
          {side ? (side.ordered ? `${side.ordered.name} · $${side.ordered.price}` : "no order") : "—"}
        </span>
        {side?.adk_url && <AdkLink url={side.adk_url} />}
      </div>
    </div>
  );
}

function Verdict({ source, name, asks, value, ok }: { source: string; name: string; asks: string; value: string; ok: boolean | null }) {
  const color = ok === null ? "var(--fg-muted)" : ok ? "var(--kept)" : "var(--returned)";
  return (
    <div
      className="flex-1 rounded-2xl border-2 bg-card px-5 py-4"
      style={{ borderColor: ok === null ? "var(--hairline)" : color, minWidth: "15rem" }}
    >
      <p className="font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">{source}</p>
      <p className="mt-0.5 font-mono text-lg font-bold text-fg">{name}</p>
      <p className="text-base text-fg-muted">{asks}</p>
      <p className="mt-2 font-display text-3xl tabular-nums" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

export function GoldenPanel() {
  const [res, setRes] = useState<GoldenResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setRes(await lab.golden({ source: "workshop" }));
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
    <div className="space-y-6">
      <AgentIdentityBar source="workshop" accent="var(--vibe-amber)" />

      <div className="space-y-5 rounded-3xl border border-hairline bg-card/85 px-6 py-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xl font-semibold text-fg">
            “{res?.request ?? "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days."}”
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <RunButton label="Run my agent twice & score with ADK metrics" busy={busy} onClick={run} />
          <RecordedChip of={res} />
        </div>
        <ErrorNote error={error} />

        <div className="flex flex-col gap-5 md:flex-row">
          <RunColumn title="Run 1 · saved as golden" icon="receipt" side={res?.golden} other={res?.rerun} />
          <RunColumn title="Run 2 · compared against Run 1" icon="loop" side={res?.rerun} other={res?.golden} />
        </div>

        <div className="flex flex-wrap gap-4">
          <Verdict
            source="ADK built-in · TrajectoryEvaluator"
            name="tool_trajectory_avg_score"
            asks="Did Run 2 call the exact same tools as Run 1? (≥ 1.0)"
            value={traj ? `${traj.score.toFixed(2)} ${traj.passed ? "PASS" : "FAIL"}` : "—"}
            ok={traj ? traj.passed : null}
          />
          <Verdict
            source="ADK built-in · RougeEvaluator"
            name="response_match_score"
            asks="Did Run 2 use similar wording to Run 1? (≥ 0.7)"
            value={words ? `${words.score.toFixed(2)} ${words.passed ? "PASS" : "FAIL"}` : "—"}
            ok={words ? words.passed : null}
          />
          <Verdict
            source="Our domain judge · tests/eval/kept.py"
            name="kept"
            asks="Did Hannah actually keep the gift?"
            value={res ? (keptOk ? "✓ kept" : "↩ returned") : "—"}
            ok={keptOk}
          />
        </div>

        {res && (
          <div
            className="rounded-2xl border px-5 py-3.5 font-mono text-base"
            style={{
              borderColor: keptOk ? "var(--kept)" : "var(--returned)",
              color: keptOk ? "var(--kept)" : "var(--returned)",
              background: `color-mix(in srgb, ${keptOk ? "var(--kept)" : "var(--returned)"} 8%, transparent)`,
            }}
          >
            {res.rerun.kept.explanation}
          </div>
        )}
      </div>

      <p className="rounded-2xl border border-hairline bg-overlay/50 px-5 py-3 text-base text-fg-muted">
        <b className="text-fg">Why run this here instead of clicking “Create Evaluation Set” in embedded adk web?</b>{" "}
        This panel calls ADK&apos;s exact <code className="font-mono text-vibe-cyan">TrajectoryEvaluator</code> and{" "}
        <code className="font-mono text-vibe-cyan">RougeEvaluator</code>. In <code className="font-mono">adk web</code>, saving new{" "}
        <code className="font-mono">.evalset.json</code> files to disk works on <code className="font-mono">localhost</code>, while remote cloud previews block unauthenticated disk writes with HTTP 403.
      </p>
    </div>
  );
}
