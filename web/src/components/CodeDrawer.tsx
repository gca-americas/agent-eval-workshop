import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Copy, FileCode2, Loader2, X } from "lucide-react";
import { lab } from "../lib/lab";

/**
 * Universal Code Inspector Drawer + inline <CodeFile> / <AutoCodeText> helpers.
 * Any file mentioned anywhere in the Workbench can be clicked to expand its live source code
 * in a slide-over drawer without leaving the current step or losing scroll position.
 */

type Target =
  | { kind: "file"; path: string; title?: string }
  | { kind: "split"; split: string; title?: string; index: number };

interface DrawerCtx {
  openFile: (path: string, title?: string) => void;
  openSplit: (split: string, title?: string) => void;
}

const Ctx = createContext<DrawerCtx>({
  openFile: () => {},
  openSplit: () => {},
});

export function useCodeDrawer() {
  return useContext(Ctx);
}

/** Map of every code/config/dataset filename mentioned in the UI to its viewable repo path or split. */
export const KNOWN_FILES: Record<string, { path?: string; split?: string }> = {
  "tests/eval/fact_check.py": { path: "tests/eval/fact_check.py" },
  "tests/eval/tool_use.py": { path: "tests/eval/tool_use.py" },
  "tests/eval/receipt.py": { path: "tests/eval/receipt.py" },
  "tests/eval/kept.py": { path: "tests/eval/kept.py" },
  "tests/eval/handoff.py": { path: "tests/eval/handoff.py" },
  "tests/eval/injection_guard.py": { path: "tests/eval/injection_guard.py" },
  "tests/eval/efficiency.py": { path: "tests/eval/efficiency.py" },
  "tests/eval/rubrics.yaml": { path: "tests/eval/rubrics.yaml" },
  "tests/eval/eval_config_tool_use.yaml": { path: "tests/eval/eval_config_tool_use.yaml" },
  "tests/eval/eval_config_l06_grounding.yaml": { path: "tests/eval/eval_config_l06_grounding.yaml" },
  "tests/eval/eval_config_receipt.yaml": { path: "tests/eval/eval_config_receipt.yaml" },
  "tests/eval/eval_config_l07_multiturn.yaml": { path: "tests/eval/eval_config_l07_multiturn.yaml" },
  "tests/eval/eval_config_l08_team.yaml": { path: "tests/eval/eval_config_l08_team.yaml" },
  "tests/eval/eval_config_l09_safety.yaml": { path: "tests/eval/eval_config_l09_safety.yaml" },
  "tests/eval/eval_config_l10_efficiency.yaml": { path: "tests/eval/eval_config_l10_efficiency.yaml" },
  "tests/eval/eval_config_judge.yaml": { path: "tests/eval/eval_config_judge.yaml" },
  "tests/eval/eval_config_gate.yaml": { path: "tests/eval/eval_config_gate.yaml" },
  "workshop/agent.py": { path: "workshop/agent.py" },
  "workshop/kept_grader.py": { path: "workshop/kept_grader.py" },
  "workshop/receipt_grader.py": { path: "workshop/receipt_grader.py" },
  "workshop/judge_config.yaml": { path: "workshop/judge_config.yaml" },
  "workshop/gate_config.yaml": { path: "workshop/gate_config.yaml" },
  "team_workflow/agent.py": { path: "team_workflow/agent.py" },
  "self_heal_workflow/agent.py": { path: "self_heal_workflow/agent.py" },
  "app/agent.py": { path: "app/agent.py" },
  "giftshop/world.py": { path: "giftshop/world.py" },
  "giftshop/tools.py": { path: "giftshop/tools.py" },
  "giftshop/ledger.py": { path: "giftshop/ledger.py" },
  "scripts/gate.sh": { path: "scripts/gate.sh" },
  "scripts/run_multirun.py": { path: "scripts/run_multirun.py" },
  "scripts/run_variant.sh": { path: "scripts/run_variant.sh" },
  "data/recipients.json": { path: "data/recipients.json" },
  "data/gift_history.json": { path: "data/gift_history.json" },
  // Short names commonly written in prose / labels
  "fact_check.py": { path: "tests/eval/fact_check.py" },
  "tool_use.py": { path: "tests/eval/tool_use.py" },
  "receipt.py": { path: "tests/eval/receipt.py" },
  "kept.py": { path: "tests/eval/kept.py" },
  "handoff.py": { path: "tests/eval/handoff.py" },
  "injection_guard.py": { path: "tests/eval/injection_guard.py" },
  "efficiency.py": { path: "tests/eval/efficiency.py" },
  "rubrics.yaml": { path: "tests/eval/rubrics.yaml" },
  "eval_config_tool_use.yaml": { path: "tests/eval/eval_config_tool_use.yaml" },
  "eval_config_l06_grounding.yaml": { path: "tests/eval/eval_config_l06_grounding.yaml" },
  "eval_config_receipt.yaml": { path: "tests/eval/eval_config_receipt.yaml" },
  "eval_config_l07_multiturn.yaml": { path: "tests/eval/eval_config_l07_multiturn.yaml" },
  "eval_config_l08_team.yaml": { path: "tests/eval/eval_config_l08_team.yaml" },
  "eval_config_l09_safety.yaml": { path: "tests/eval/eval_config_l09_safety.yaml" },
  "eval_config_l10_efficiency.yaml": { path: "tests/eval/eval_config_l10_efficiency.yaml" },
  "eval_config_judge.yaml": { path: "tests/eval/eval_config_judge.yaml" },
  "eval_config_gate.yaml": { path: "tests/eval/eval_config_gate.yaml" },
  "eval_config_e2e.yaml": { path: "tests/eval/eval_config_e2e.yaml" },
  "train8.json": { split: "train8" },
  "holdout8.json": { split: "holdout8" },
  "l06_grounding4.json": { split: "l06_grounding4" },
  "l07_multiturn3.json": { split: "l07_multiturn3" },
  "l08_team4.json": { split: "l08_team4" },
  "l09_redteam4.json": { split: "l09_redteam4" },
  "e2e11.json": { split: "e2e11" },
};

const FILE_REGEX = new RegExp(
  `(${Object.keys(KNOWN_FILES)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})`,
  "g"
);

/** Inline clickable filename pill: opens the file's live source in the slide-over Code Drawer. */
export function CodeFile({
  path,
  split,
  label,
  className = "",
}: {
  path?: string;
  split?: string;
  label?: string;
  className?: string;
}) {
  const { openFile, openSplit } = useCodeDrawer();
  const display = label ?? path ?? (split ? `${split}.json` : "");
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (split) openSplit(split, display);
        else if (path) openFile(path, display);
      }}
      title={`Click to view ${path ?? display}`}
      className={`inline-flex items-center gap-1 rounded-lg border border-vibe-cyan/40 bg-vibe-cyan/10 px-2 py-0.5 align-baseline font-mono text-[0.88em] font-bold text-vibe-cyan transition-colors hover:border-vibe-cyan hover:bg-vibe-cyan/20 ${className}`}
    >
      <FileCode2 size={13} className="shrink-0" />
      <span>{display}</span>
    </button>
  );
}

/** Turns any known repo filename inside plain text into a clickable <CodeFile> chip. */
export function AutoCodeText({ text }: { text: string }) {
  const parts = text.split(FILE_REGEX);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) => {
        const hit = KNOWN_FILES[part];
        if (!hit) return <span key={i}>{part}</span>;
        return <CodeFile key={i} path={hit.path} split={hit.split} label={part} />;
      })}
    </>
  );
}

export function CodeDrawerProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  const [caption, setCaption] = useState("");
  const [content, setContent] = useState("");
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const openFile = useCallback((path: string, title?: string) => {
    setTarget({ kind: "file", path, title });
  }, []);

  const openSplit = useCallback((split: string, title?: string) => {
    setTarget({ kind: "split", split, title, index: 0 });
  }, []);

  const close = useCallback(() => setTarget(null), []);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, close]);

  useEffect(() => {
    if (!target) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setCopied(false);

    if (target.kind === "file") {
      lab.view(target.path).then(
        (r) => {
          if (!alive) return;
          setCaption(r.path);
          setContent(r.content);
          setCount(0);
          setLoading(false);
        },
        (e) => {
          if (!alive) return;
          setCaption(target.path);
          setContent("");
          setError(e instanceof Error ? e.message : String(e));
          setLoading(false);
        }
      );
    } else {
      lab.evalCase(target.split, target.index).then(
        (r) => {
          if (!alive) return;
          setCaption(`${r.path} · case ${target.index + 1} of ${r.count}`);
          setContent(r.content);
          setCount(r.count);
          setLoading(false);
        },
        (e) => {
          if (!alive) return;
          setCaption(target.title ?? target.split);
          setContent("");
          setError(e instanceof Error ? e.message : String(e));
          setLoading(false);
        }
      );
    }
    return () => {
      alive = false;
    };
  }, [target]);

  const copy = () => {
    if (!content) return;
    navigator.clipboard?.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const lines = content ? content.split("\n") : [];

  return (
    <Ctx.Provider value={{ openFile, openSplit }}>
      {children}
      <AnimatePresence>
        {target && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="fixed inset-0 z-[70] flex justify-end bg-black/45 backdrop-blur-[2px]"
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              aria-label="Source code inspector"
              className="flex h-full w-full max-w-3xl flex-col border-l border-hairline bg-card shadow-2xl"
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-overlay/70 px-5 py-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-vibe-cyan/15 text-vibe-cyan">
                    <FileCode2 size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-base font-bold text-fg">
                      {caption || (target.kind === "file" ? target.path : target.split)}
                    </p>
                    <p className="font-mono text-xs text-fg-muted">
                      {loading ? "Loading live file..." : `${lines.length} lines · read-only preview`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {target.kind === "split" && count > 1 && (
                    <div className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-card px-1.5 py-1 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setTarget({ ...target, index: (target.index - 1 + count) % count })
                        }
                        className="rounded-lg p-1 text-fg-muted hover:bg-overlay hover:text-fg"
                        title="Previous case"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span className="px-1 font-bold text-fg">
                        {target.index + 1}/{count}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTarget({ ...target, index: (target.index + 1) % count })}
                        className="rounded-lg p-1 text-fg-muted hover:bg-overlay hover:text-fg"
                        title="Next case"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={copy}
                    disabled={!content}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-hairline bg-card px-3 py-1.5 font-mono text-xs font-bold text-fg-muted hover:border-vibe-cyan hover:text-fg disabled:opacity-40"
                  >
                    {copied ? <Check size={14} className="text-kept" /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-xl border border-hairline bg-card p-1.5 text-fg-muted hover:text-fg"
                    aria-label="Close code inspector"
                    title="Close (Esc)"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Code Body */}
              <div className="min-h-0 flex-1 overflow-auto bg-stage/60 p-4">
                {loading ? (
                  <div className="flex items-center gap-2.5 px-3 py-8 font-mono text-sm text-fg-muted">
                    <Loader2 size={18} className="animate-spin text-vibe-cyan" /> Reading file from workspace...
                  </div>
                ) : error ? (
                  <div className="rounded-2xl border border-vibe-red/50 bg-vibe-red/10 p-4 font-mono text-sm text-vibe-red">
                    {error}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-hairline bg-card p-4 font-mono text-[0.9rem] leading-relaxed">
                    <table className="w-full border-collapse">
                      <tbody>
                        {lines.map((line, i) => (
                          <tr key={i} className="hover:bg-overlay/50">
                            <td className="w-10 select-none pr-4 text-right align-top text-xs text-fg-muted/60">
                              {i + 1}
                            </td>
                            <td className="whitespace-pre text-fg">{line || " "}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
