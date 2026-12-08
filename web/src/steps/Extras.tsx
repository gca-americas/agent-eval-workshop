import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { lab, type GoldenResponse, type GoldenSide, type Step } from "../lib/lab";
import { ErrorNote, RecordedChip, RunButton } from "../components/lab";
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
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">Tool calls (amber = differs from other run)</p>
        {calls.length === 0 && <p className="font-mono text-base text-fg-muted">Click the button above to run...</p>}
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
      {side?.reply && (
        <div className="space-y-1">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">Agent reply (compared by ROUGE)</p>
          <p className="line-clamp-3 rounded-xl border border-hairline bg-card px-3 py-2 text-sm italic text-fg-muted">
            “{side.reply}”
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-base">
        <span className="font-semibold">
          <img src="/icons/icon_gift.png" alt="" className="mr-2 inline h-7 w-7" />
          {side ? (side.ordered ? `${side.ordered.name} · $${side.ordered.price}` : "no order") : "—"}
        </span>
        {side?.adk_url && (
          <a
            href={side.adk_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-card px-3 py-1.5 text-sm font-bold text-vibe-blue hover:border-vibe-blue"
            title="Opens this single chat session's event trace in adk web (not a saved .evalset.json file)"
          >
            Inspect trace in adk web <ExternalLink size={14} />
          </a>
        )}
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

  const lesson = !res
    ? null
    : keptOk && (!traj?.passed || !words?.passed)
      ? {
          badge: "FALSE ALARM · WHY GOLDEN-PATH MATCHING IS BRITTLE",
          color: "var(--vibe-amber)",
          text:
            "Look at what just happened: BOTH runs bought Hannah a safe gift (kept = ✓), yet ADK's strict exact-match TrajectoryEvaluator scored FAIL simply because the model phrased a search query or extra check slightly differently (highlighted in amber). Golden-path matching asks 'same as Run 1?', not 'is the answer right?'. That's why Step 3 evaluates domain correctness instead.",
        }
      : !keptOk && traj?.passed
        ? {
            badge: "FALSE PASS · CONSISTENTLY WRONG!",
            color: "var(--returned)",
            text:
              "Both runs made the exact same mistake (ordering the wrong gift), so ADK's TrajectoryEvaluator scored 1.00 PASS while kept.py caught that Hannah returned the gift. Matching Run 1 only proves repeatability — never correctness.",
          }
        : keptOk
          ? {
              badge: "MATCHED THIS TIME — TRY RUNNING AGAIN",
              color: "var(--kept)",
              text:
                "Both runs matched and Hannah kept the gift. Click again to see how easily a tiny search-query variation causes exact-match tool_trajectory_avg_score to fail a perfectly good run.",
            }
          : {
              badge: "BOTH FAILED",
              color: "var(--returned)",
              text: "Your agent returned an unsafe gift on Run 2 AND varied its trajectory. Step 3 shows how to diagnose which capability is missing.",
            };

  return (
    <div className="space-y-6">
      <AgentIdentityBar source="workshop" accent="var(--vibe-amber)" />

      <div className="space-y-5 rounded-3xl border border-hairline bg-card/85 px-6 py-6 shadow-xl">
        <div className="space-y-2">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-vibe-amber">
            How ADK&apos;s built-in golden-path check works
          </p>
          <p className="text-lg text-fg-muted">
            ADK&apos;s default evaluators take <b>Run 1 as the expected golden answer</b>, run the exact same prompt a second time (<b>Run 2</b>), and compare Run 2 against Run 1 with{" "}
            <code className="font-mono text-vibe-cyan">TrajectoryEvaluator</code> + <code className="font-mono text-vibe-cyan">RougeEvaluator</code> (in memory — no <code className="font-mono">.evalset.json</code> file needed).
          </p>
          <p className="rounded-2xl border border-hairline bg-overlay/60 px-4 py-3 text-lg font-semibold text-fg">
            Test prompt: “{res?.request ?? "Please buy a birthday chocolate or sweet treat gift for Hannah. My budget is $30 and it needs to arrive within 4 days."}”
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <RunButton label="Run my agent twice (Run 1 = golden, Run 2 = test)" busy={busy} onClick={run} />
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
            asks="Exact same tool names & args as Run 1? (≥ 1.0)"
            value={traj ? `${traj.score.toFixed(2)} ${traj.passed ? "PASS" : "FAIL"}` : "—"}
            ok={traj ? traj.passed : null}
          />
          <Verdict
            source="ADK built-in · RougeEvaluator"
            name="response_match_score"
            asks="Word overlap (ROUGE-1) with Run 1 reply? (≥ 0.7)"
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

        {lesson && (
          <div
            className="space-y-1.5 rounded-2xl border-2 px-5 py-4"
            style={{
              borderColor: lesson.color,
              background: `color-mix(in srgb, ${lesson.color} 10%, transparent)`,
            }}
          >
            <p className="font-mono text-xs font-extrabold uppercase tracking-widest" style={{ color: lesson.color }}>
              {lesson.badge}
            </p>
            <p className="text-lg font-medium text-fg">{lesson.text}</p>
            {res && (
              <p className="font-mono text-sm text-fg-muted">kept.py verdict: {res.rerun.kept.explanation}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
