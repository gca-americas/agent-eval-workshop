import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Code2, Loader2, RotateCcw, Save, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import type { HoleState } from "../lib/types";

const METRICS: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: "15px",
  lineHeight: "1.65",
  tabSize: 4,
  letterSpacing: "normal",
  fontVariantLigatures: "none",
};

const KEYWORDS =
  /\b(def|class|if|elif|else|for|in|return|import|from|as|and|or|not|is|None|True|False|thresholds|metrics_to_run|custom_metrics|prompt_template)\b/g;

function highlightLine(line: string): string {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const hash = line.indexOf("#");
  let code = line;
  let comment = "";
  if (hash >= 0 && (line.slice(0, hash).match(/"/g)?.length ?? 0) % 2 === 0) {
    code = line.slice(0, hash);
    comment = line.slice(hash);
  }
  const parts = code.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g);
  const html = parts
    .map((p, i) => {
      if (i % 2 === 1) return `<span class="tok-str">${esc(p)}</span>`;
      return esc(p)
        .replace(KEYWORDS, (m) => `<span class="tok-kw">${m}</span>`)
        .replace(/\b([A-Za-z_]\w*)(?=\()/g, `<span class="tok-fn">$1</span>`);
    })
    .join("");
  return html + (comment ? `<span class="tok-cm">${esc(comment)}</span>` : "");
}

export function CodeHoleCard({
  path,
  holeNames,
  title,
  summary,
  defaultCollapsed = false,
  accent = "var(--sky)",
  onChanged,
}: {
  path: string;
  holeNames: string[];
  title?: string;
  summary?: string;
  defaultCollapsed?: boolean;
  accent?: string;
  onChanged?: (holes: HoleState[]) => void;
}) {
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  const [content, setContent] = useState("");
  const [holes, setHoles] = useState<HoleState[]>([]);
  const [validation, setValidation] = useState<{ valid: boolean; message: string; import_error?: string } | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "unsaved" | "invalid">("saved");
  const [busyHole, setBusyHole] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const d = await api.readFile(path);
    setContent(d.content);
    setValidation(d.validation);
    setHoles(d.holes);
    setSaveState(d.validation.valid ? "saved" : "invalid");
  }, [path]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const save = async (next: string) => {
    setSaveState("saving");
    const d = await api.writeFile(path, next);
    setValidation(d.validation);
    setHoles(d.holes);
    setSaveState(d.validation.valid ? "saved" : "invalid");
    onChanged?.(d.holes);
  };

  const onChange = (v: string) => {
    setContent(v);
    setSaveState("unsaved");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(v), 650);
  };

  const fillAll = async () => {
    setBusyHole(true);
    try {
      const r = await api.fillHoles(holeNames);
      await load();
      onChanged?.(r.holes);
    } finally {
      setBusyHole(false);
    }
  };

  const resetFile = async () => {
    setBusyHole(true);
    try {
      const d = await api.resetFile(path);
      setContent(d.content);
      setValidation(d.validation);
      setHoles(d.holes);
      setSaveState("saved");
      onChanged?.(d.holes);
    } finally {
      setBusyHole(false);
    }
  };

  const targetHoles = holes.filter((h) => holeNames.includes(h.name));
  const openHoles = targetHoles.filter((h) => h.state === "open");
  const allFilled = targetHoles.length > 0 && openHoles.length === 0;
  const lines = useMemo(() => content.split("\n"), [content]);

  const syncScroll = () => {
    if (preRef.current && taRef.current) {
      preRef.current.scrollTop = taRef.current.scrollTop;
      preRef.current.scrollLeft = taRef.current.scrollLeft;
    }
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-hairline bg-card shadow-xl">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-card-soft px-5 py-3.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {holeNames.length > 0 && <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-sm font-extrabold"
              style={{
                background: allFilled
                  ? "color-mix(in srgb, var(--kept) 20%, transparent)"
                  : `color-mix(in srgb, ${accent} 20%, transparent)`,
                color: allFilled ? "var(--kept)" : accent,
              }}
            >
              {allFilled ? <Check size={14} strokeWidth={3} /> : <Sparkles size={14} />}
              {allFilled ? "Done ✓" : "Your turn: one edit"}
            </span>}
            <span className="text-xl font-bold text-fg">{title || path}</span>
          </div>
          {summary && <p className="text-lg text-fg-muted">{summary}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {holeNames.length > 0 && !allFilled && (
            <button
              onClick={fillAll}
              disabled={busyHole}
              className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-sm font-extrabold text-white shadow transition-transform hover:scale-[1.02] disabled:opacity-60"
              style={{ background: accent }}
            >
              {busyHole ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              Fill it in for me
            </button>
          )}
          <button
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-hairline bg-card px-3.5 py-2 text-sm font-bold text-fg hover:bg-card-hover"
          >
            <Code2 size={15} />
            {expanded ? "Hide Code" : "Peek / Edit Code (Optional)"}
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {expanded && (
            <>
              <button
                onClick={resetFile}
                disabled={busyHole}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-hairline bg-card px-3 py-2 text-xs font-bold text-fg-muted hover:text-fg"
                title="Restore starter version"
              >
                <RotateCcw size={14} /> Reset
              </button>
              <button
                onClick={() => save(content)}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-hairline bg-card px-3 py-2 text-xs font-bold text-fg-muted hover:text-fg"
              >
                <Save size={14} /> {saveState === "saving" ? "Saving..." : "Save"}
              </button>
            </>
          )}
        </div>
      </div>

      {expanded && (
        <>
          {/* Big 15px Code Editor */}
          <div className="relative max-h-[430px] overflow-auto bg-stage/60">
            <pre
              ref={preRef}
              aria-hidden
              className="pointer-events-none m-0 whitespace-pre px-5 py-4 text-fg"
              style={{ ...METRICS, minHeight: `calc(${Math.max(lines.length, 10)} * 1.65em + 32px)` }}
            >
              {lines.map((line, i) => {
                const isTodo = /TODO:\s*HOLE_/.test(line);
                return (
                  <div
                    key={i}
                    className="-mx-5 px-5"
                    style={{
                      height: "1.65em",
                      ...(isTodo
                        ? {
                            background: `color-mix(in srgb, ${accent} 18%, transparent)`,
                            boxShadow: `inset 4px 0 0 ${accent}`,
                          }
                        : {}),
                    }}
                    dangerouslySetInnerHTML={{ __html: highlightLine(line) || " " }}
                  />
                );
              })}
            </pre>
            <textarea
              ref={taRef}
              value={content}
              onChange={(e) => onChange(e.target.value)}
              onScroll={syncScroll}
              spellCheck={false}
              wrap="off"
              className="absolute inset-0 m-0 h-full w-full resize-none overflow-hidden whitespace-pre border-0 bg-transparent px-5 py-4 caret-[var(--fg)] outline-none"
              style={{ ...METRICS, color: "transparent", WebkitTextFillColor: "transparent" }}
            />
          </div>

          {/* Footer Status */}
          <div className="flex items-center justify-between border-t border-hairline bg-card-soft px-5 py-2.5 font-mono text-sm">
            <span
              className="flex items-center gap-2 font-semibold"
              style={{ color: validation?.valid === false || validation?.import_error ? "var(--returned)" : "var(--kept)" }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: validation?.valid === false || validation?.import_error ? "var(--returned)" : "var(--kept)" }}
              />
              {validation?.import_error
                ? `Saved, import error: ${validation.import_error}`
                : validation?.message || "Ready"}
            </span>
            <span className="text-fg-muted">{path}</span>
          </div>
        </>
      )}
    </div>
  );
}
