import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Code2, Wrench } from "lucide-react";
import { lab, type AgentInfo } from "../lib/lab";

export interface AgentSwitcher {
  mode: "mine" | "broken";
  onChange: (mode: "mine" | "broken") => void;
  mineLabel: string;
  brokenLabel: string;
  brokenWhy: string;
}

/**
 * Shown at the top of every eval page so the reader always knows WHICH agent is being evaluated,
 * which file it comes from, which tools are currently active, and can inspect its prompt/code in one click.
 */
export function AgentIdentityBar({
  source,
  variant = "",
  refreshKey,
  switcher,
  accent = "var(--vibe-cyan)",
  extra,
}: {
  source: "workshop" | "team_workflow" | "self_heal_workflow" | "variant";
  variant?: string;
  refreshKey?: string | number;
  switcher?: AgentSwitcher;
  accent?: string;
  extra?: ReactNode;
}) {
  const [info, setInfo] = useState<AgentInfo | null>(null);
  const [open, setOpen] = useState(false);
  const [fileCode, setFileCode] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setFileCode(null);
    lab.agentInfo(source, variant).then(
      (d) => alive && setInfo(d),
      () => alive && setInfo(null)
    );
    return () => {
      alive = false;
    };
  }, [source, variant, refreshKey]);

  useEffect(() => {
    if (!open || !info || fileCode !== null) return;
    let alive = true;
    lab.view(info.file).then(
      (r) => alive && setFileCode(r.content),
      () => alive && setFileCode(info.instruction)
    );
    return () => {
      alive = false;
    };
  }, [open, info, fileCode]);

  const isBroken = switcher?.mode === "broken";
  const borderColor = isBroken ? "var(--vibe-amber)" : accent;

  return (
    <section
      className="overflow-hidden rounded-3xl border-2 bg-card/85 shadow-lg"
      style={{ borderColor: `color-mix(in srgb, ${borderColor} 55%, transparent)` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <img
            src={`/icons/icon_${info?.kind === "workflow" ? "code" : "robot"}.png`}
            alt=""
            className="h-11 w-11 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-widest"
                style={{
                  color: borderColor,
                  background: `color-mix(in srgb, ${borderColor} 16%, transparent)`,
                }}
              >
                {isBroken ? "test fixture · broken agent" : "evaluating"}
              </span>
              <span className="text-xl font-bold text-fg">
                {info?.label ?? (source === "workshop" ? "2a · Single Agent" : source === "team_workflow" ? "2b · Team Workflow (4 nodes)" : variant)}
              </span>
              {info?.file && (
                <code className="rounded-lg bg-overlay px-2.5 py-0.5 font-mono text-sm text-vibe-cyan">{info.file}</code>
              )}
              {info?.fixes?.ledger && (
                <span className="rounded-full bg-vibe-green/15 px-2.5 py-0.5 font-mono text-xs font-bold text-vibe-green">
                  + live ledger
                </span>
              )}
            </div>
            {info && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Wrench size={14} className="mr-0.5 text-fg-muted" />
                {info.tools.map((t) => (
                  <code key={t} className="rounded-md border border-hairline bg-overlay px-2 py-0.5 font-mono text-xs text-fg-muted">
                    {t}
                  </code>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {switcher && (
            <div
              className="inline-flex rounded-2xl border border-hairline bg-overlay p-1 text-sm font-bold"
              role="group"
              aria-label="Choose agent to evaluate"
            >
              <button
                onClick={() => switcher.onChange("mine")}
                aria-pressed={switcher.mode === "mine"}
                className={`rounded-xl px-3.5 py-1.5 transition-colors ${
                  switcher.mode === "mine" ? "bg-vibe-cyan/20 text-vibe-cyan" : "text-fg-muted hover:text-fg"
                }`}
              >
                {switcher.mineLabel}
              </button>
              <button
                onClick={() => switcher.onChange("broken")}
                aria-pressed={switcher.mode === "broken"}
                className={`rounded-xl px-3.5 py-1.5 transition-colors ${
                  switcher.mode === "broken" ? "bg-vibe-amber/20 text-vibe-amber" : "text-fg-muted hover:text-fg"
                }`}
              >
                {switcher.brokenLabel}
              </button>
            </div>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-overlay px-3.5 py-2 font-mono text-sm font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg"
          >
            <Code2 size={16} />
            {open ? "Hide code" : "Inspect code"}
            {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>

      {isBroken && switcher && (
        <div className="border-t border-vibe-amber/30 bg-vibe-amber/10 px-5 py-2.5 text-base text-fg">
          <b className="text-vibe-amber">Why switch to this broken agent:</b> {switcher.brokenWhy}
        </div>
      )}

      {extra && <div className="border-t border-hairline px-5 py-3">{extra}</div>}

      {open && info && (
        <div className="space-y-3 border-t border-hairline bg-overlay/50 px-5 py-4">
          <p className="text-base text-fg-muted">{info.note}</p>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="overflow-hidden rounded-2xl border border-hairline bg-card">
              <p className="border-b border-hairline px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
                Instruction / prompt
              </p>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-sm leading-relaxed">
                {info.instruction}
              </pre>
            </div>
            <div className="overflow-hidden rounded-2xl border border-hairline bg-card">
              <p className="border-b border-hairline px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
                Source · {info.file}
              </p>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-xs leading-relaxed">
                {fileCode ?? "Loading..."}
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
