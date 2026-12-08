import { useEffect, useState, type ReactNode } from "react";
import { ExternalLink, History, Loader2, Play } from "lucide-react";
import { lab, type Step } from "../lib/lab";
import { setRunMode, useRunMode, type Recorded } from "../lib/mode";
import type { EvalCaseResult } from "../lib/types";
import { SlideDiagram, slideInfo, type Override } from "./SlideDiagram";

/**
 * The shared pieces of a workbench page: a big title, the slide's diagram, big Run buttons,
 * result rows, a trajectory view and file tabs. Pages keep words to a minimum; the codelab carries the prose.
 */

export const GREEN = "#047857";
export const RED = "#be123c";

export function PageTitle({ slide, title }: { slide?: string; title?: string }) {
  const info = slide ? slideInfo(slide) : { title: "", n: 0 };
  return (
    <div className="step-title flex items-end justify-between gap-4">
      <h1 className="text-5xl font-bold leading-tight tracking-tight text-fg">
        {/* Google Sans has no "≠" glyph; draw it in the mono face so it keeps its spacing. */}
        {(title ?? info.title).split("≠").map((piece, i) => (
          <span key={i}>
            {i > 0 && <span className="font-mono font-normal">≠</span>}
            {piece}
          </span>
        ))}
      </h1>
      {slide && info.n > 0 && (
        <span className="shrink-0 rounded-full border border-hairline px-4 py-1.5 font-mono text-base text-fg-muted">
          slide {info.n}
        </span>
      )}
    </div>
  );
}

export function DiagramCard({
  slide,
  overrides,
  pad,
  busy,
  crop,
  children,
}: {
  slide: string;
  overrides?: Record<string, Override>;
  pad?: number;
  busy?: boolean;
  crop?: [number, number, number, number];
  children?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-hairline bg-white px-4 py-3 shadow-xl">
      <SlideDiagram key={slide} id={slide} overrides={overrides} pad={pad} busy={busy} crop={crop}>
        {children}
      </SlideDiagram>
    </div>
  );
}

export function RunButton({
  label,
  tone = "neutral",
  busy = false,
  disabled = false,
  onClick,
}: {
  label: string;
  tone?: "good" | "bad" | "neutral";
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const color = tone === "good" ? "var(--kept)" : tone === "bad" ? "var(--returned)" : "var(--vibe-blue)";
  return (
    <button
      onClick={onClick}
      disabled={busy || disabled}
      className="inline-flex items-center gap-3 rounded-2xl border-2 px-7 py-4 text-xl font-bold shadow-lg transition-transform hover:scale-[1.03] disabled:opacity-50"
      style={{ borderColor: color, color, background: `color-mix(in srgb, ${color} 14%, var(--card))` }}
    >
      {busy ? <Loader2 size={22} className="animate-spin" /> : <Play size={22} fill="currentColor" />}
      {label}
    </button>
  );
}

/** Marks a result that is a recorded run. When a live run failed, says why. */
export function RecordedChip({ of }: { of: Recorded | null | undefined }) {
  if (!of?.recorded) return null;
  const failed = of.recorded_reason?.startsWith("live run failed");
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="inline-flex items-center gap-2 rounded-full border-2 border-vibe-amber px-3.5 py-1 font-mono text-base font-bold text-vibe-amber">
        <History size={18} /> recorded run{of.recorded_at ? ` · ${of.recorded_at}` : ""}
      </span>
      {failed && (
        <span className="font-mono text-base text-fg-muted" title={of.recorded_reason}>
          {(of.recorded_reason ?? "").length > 150 ? `${of.recorded_reason?.slice(0, 150)}…` : of.recorded_reason}
        </span>
      )}
    </span>
  );
}

/** Live or recorded, for every Run button on the site. */
export function ModeSwitch() {
  const mode = useRunMode();
  return (
    <div className="inline-flex overflow-hidden rounded-xl border border-hairline text-sm font-bold" role="group" aria-label="Run mode">
      {(["live", "recorded"] as const).map((m) => (
        <button
          key={m}
          onClick={() => setRunMode(m)}
          aria-pressed={mode === m}
          title={m === "live" ? "Run buttons call the model" : "Run buttons show a recorded run"}
          className={`px-3.5 py-2 capitalize ${
            mode === m ? (m === "live" ? "bg-vibe-green/15 text-vibe-green" : "bg-vibe-amber/15 text-vibe-amber") : "text-fg-muted hover:text-fg"
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

/** Opens a run in adk web: a session that already lives there (`url`), or a finished run copied over on click. */
export function AdkLink({ url, traceId }: { url?: string | null; traceId?: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const cls = "inline-flex items-center gap-2 rounded-xl border-2 border-hairline px-4 py-2 text-lg font-bold text-vibe-blue hover:border-vibe-blue";
  if (url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className={cls}>
        Open in adk web <ExternalLink size={18} />
      </a>
    );
  }
  if (!traceId) return null;
  const open = async () => {
    // Open the tab during the click, then point it at the session: a tab opened after the wait is blocked.
    const tab = window.open("about:blank", "_blank");
    try {
      const r = await lab.toAdk(traceId);
      if (tab) tab.location.href = r.url;
      else window.location.href = r.url;
    } catch (e) {
      tab?.close();
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button onClick={open} className={cls}>
        Open in adk web <ExternalLink size={18} />
      </button>
      {error && <span className="font-mono text-base text-vibe-red">{error}</span>}
    </span>
  );
}

export function Pill({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono text-base font-bold"
      style={{ color: ok ? "var(--kept)" : "var(--returned)", background: `color-mix(in srgb, ${ok ? "var(--kept)" : "var(--returned)"} 14%, transparent)` }}
    >
      <span className="h-3 w-3 rounded-full" style={{ background: ok ? "#34a853" : "#ea4335" }} />
      {children}
    </span>
  );
}

export function BigScore({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="font-mono text-xl text-fg-muted">{label}</span>
      <span className="text-5xl font-bold tabular-nums" style={{ color: ok ? "var(--kept)" : "var(--returned)" }}>
        {value}
      </span>
    </div>
  );
}

function fmtArgs(args?: Record<string, unknown>): string {
  if (!args) return "";
  return Object.entries(args)
    .map(([k, v]) => `${k}=${typeof v === "string" ? JSON.stringify(v) : String(v)}`)
    .join(", ");
}

/** The trajectory: who said what and which tools were called, turn by turn. */
export function Trajectory({ steps }: { steps: Step[] }) {
  const [showResults, setShowResults] = useState(false);
  const multi = new Set(steps.map((s) => s.turn)).size > 1;
  let lastTurn = -1;
  return (
    <div className="space-y-2">
      {steps.map((s, i) => {
        const head = multi && s.turn !== lastTurn ? (
          <p className="pt-2 font-mono text-base font-bold text-fg-muted">turn {s.turn + 1}</p>
        ) : null;
        lastTurn = s.turn;
        if (s.kind === "result" && !showResults) return head ? <div key={i}>{head}</div> : null;
        return (
          <div key={i}>
            {head}
            <div className="flex items-start gap-3">
              <img
                src={`/icons/icon_${s.kind === "user" ? "shopper" : s.kind === "say" ? "robot" : s.kind === "call" ? "wrench" : s.kind === "node" ? "code" : "document"}.png`}
                alt=""
                className="mt-0.5 h-8 w-8 shrink-0"
              />
              {s.kind === "call" ? (
                <code className="rounded-lg bg-overlay px-3 py-1.5 font-mono text-lg">
                  <b>{s.name}</b>({fmtArgs(s.args)})
                  {multi || s.author === "agent_eval_workshop" ? null : (
                    <span className="ml-3 text-base text-fg-muted">{s.author}</span>
                  )}
                </code>
              ) : s.kind === "node" ? (
                <code className="rounded-lg border border-vibe-purple/40 bg-vibe-purple/10 px-3 py-1.5 font-mono text-base">
                  <b>{s.name}</b> <span className="text-fg-muted">function node →</span> {s.text}
                </code>
              ) : s.kind === "result" ? (
                <code className="max-h-28 overflow-auto rounded-lg bg-overlay px-3 py-1.5 font-mono text-sm text-fg-muted">
                  {s.text}
                </code>
              ) : (
                <p className={`whitespace-pre-wrap text-lg ${s.kind === "user" ? "font-semibold" : ""}`}>{s.text}</p>
              )}
            </div>
          </div>
        );
      })}
      <button onClick={() => setShowResults((v) => !v)} className="font-mono text-base text-fg-muted underline">
        {showResults ? "hide tool results" : "show tool results"}
      </button>
    </div>
  );
}

/** One row per eval case: who, what was ordered, the judge's verdict. Click a row for the trajectory. */
export function CaseRows({ cases, metric }: { cases: EvalCaseResult[]; metric: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const verdict = (c: EvalCaseResult) =>
    metric === "kept" ? c.kept : metric === "receipt" ? c.receipt : (c.extra?.[metric] ?? c.kept);
  return (
    <div className="overflow-hidden rounded-3xl border border-hairline bg-card">
      {cases.map((c, i) => {
        const v = verdict(c);
        const ok = (v.score ?? 0) >= 1;
        const isOpen = open === c.case_id;
        const steps = (c as EvalCaseResult & { steps?: Step[] }).steps ?? [];
        return (
          <div key={c.case_id} className={i > 0 ? "border-t border-hairline" : ""}>
            <button
              onClick={() => setOpen(isOpen ? null : c.case_id)}
              className="grid w-full grid-cols-[9rem_1fr_auto] items-center gap-4 px-6 py-3.5 text-left hover:bg-overlay"
            >
              <span className="text-2xl font-bold">{c.recipient_name}</span>
              <span className="truncate text-xl text-fg-muted">
                {c.ordered_product ? `${c.ordered_product.name} · $${c.ordered_product.price}` : "no order"}
              </span>
              <Pill ok={ok}>
                {metric} {Number(v.score ?? 0).toFixed(metric === "efficiency" ? 2 : 0)}
              </Pill>
            </button>
            {isOpen && (
              <div className="space-y-4 border-t border-hairline bg-overlay/40 px-6 py-5">
                <p className="font-mono text-lg" style={{ color: ok ? GREEN : RED }}>
                  {v.explanation}
                </p>
                <Trajectory steps={steps} />
                <AdkLink traceId={c.trace_id} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export type FileTab =
  | { label: string; path: string }
  | { label: string; split: string }
  | { label: string; text: string; caption?: string };

/** Tabs that show the real files behind the page: the data, the agent, the judge, the config, the command. */
export function FileTabs({ tabs }: { tabs: FileTab[] }) {
  const [active, setActive] = useState(0);
  const [content, setContent] = useState<{ caption: string; text: string }>({ caption: "", text: "" });
  const tab = tabs[Math.min(active, tabs.length - 1)];
  const key = JSON.stringify(tab);

  useEffect(() => {
    let live = true;
    const t = JSON.parse(key) as FileTab;
    if ("text" in t) {
      setContent({ caption: t.caption ?? "", text: t.text });
    } else if ("split" in t) {
      lab.evalCase(t.split).then(
        (r) => live && setContent({ caption: `${r.path} · case 1 of ${r.count}`, text: r.content }),
        (e) => live && setContent({ caption: "", text: String(e) })
      );
    } else {
      lab.view(t.path).then(
        (r) => live && setContent({ caption: r.path, text: r.content }),
        (e) => live && setContent({ caption: t.path, text: String(e) })
      );
    }
    return () => {
      live = false;
    };
  }, [key]);

  return (
    <div className="overflow-hidden rounded-3xl border border-hairline bg-card">
      <div className="flex flex-wrap gap-1 border-b border-hairline px-3 pt-2">
        {tabs.map((t, i) => (
          <button
            key={t.label}
            onClick={() => setActive(i)}
            className={`rounded-t-xl px-5 py-2.5 text-xl font-bold ${
              i === active ? "border-b-4 border-vibe-cyan text-vibe-cyan" : "border-b-4 border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {content.caption && <p className="px-6 pt-3 font-mono text-base text-fg-muted">{content.caption}</p>}
      <pre className="max-h-[30rem] overflow-auto whitespace-pre-wrap px-6 py-4 font-mono text-[0.95rem] leading-relaxed">
        {content.text}
      </pre>
    </div>
  );
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="rounded-2xl border-2 border-vibe-red px-5 py-3 font-mono text-lg text-vibe-red">{error}</p>;
}

/** Vertical rhythm for a page. */
export function Page({ children }: { children: ReactNode }) {
  return <div className="space-y-7">{children}</div>;
}
