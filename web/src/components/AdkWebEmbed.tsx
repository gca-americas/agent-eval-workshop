import { useState } from "react";
import { Check, Copy, ExternalLink, TerminalSquare } from "lucide-react";

/**
 * Interactive embedded `adk web` playground card for Step 2a (Single Agent) & Step 2b (2-Agent Team).
 * Lets learners chat 1-on-1 with the live ADK agent and watch tool calls / handoffs in real time.
 */
export function AdkWebEmbed({
  appName,
  title,
  samplePrompt,
  whatToWatch,
}: {
  appName: string;
  title: string;
  samplePrompt: string;
  whatToWatch: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(samplePrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore clipboard deny */
    }
  };

  return (
    <div className="overflow-hidden rounded-3xl border-2 border-vibe-cyan/45 bg-card shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline bg-vibe-cyan/8 p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <TerminalSquare size={20} className="text-vibe-cyan" />
            <span className="font-mono text-xs font-black uppercase tracking-[0.24em] text-vibe-cyan">
              Interactive `adk web` Studio
            </span>
            <code className="rounded-lg bg-card px-2.5 py-0.5 font-mono text-xs font-bold text-vibe-green">
              CLI: adk web
            </code>
          </div>
          <h3 className="font-display text-2xl">{title}</h3>
          <p className="text-sm font-semibold text-fg-muted">
            Select <code className="rounded bg-overlay px-1.5 py-0.5 font-mono font-bold text-vibe-cyan">{appName}</code>{" "}
            in the top-left dropdown → paste the prompt below → watch {whatToWatch}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-2 rounded-full bg-vibe-cyan px-5 py-2.5 text-sm font-black text-black shadow transition-transform hover:scale-[1.02]"
          >
            <TerminalSquare size={16} />
            {open ? "Hide Inline `adk web`" : "Open `adk web` Right Here"}
          </button>
          <a
            href="/inspector/dev-ui/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card px-4 py-2.5 text-sm font-bold text-fg hover:border-vibe-cyan"
          >
            Full Tab <ExternalLink size={15} />
          </a>
        </div>
      </div>

      {/* 1-Click Copy Prompt Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-overlay px-5 py-3">
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-mono text-xs font-bold uppercase text-fg-muted">Try asking: </span>
          <span className="font-semibold text-fg">“{samplePrompt}”</span>
        </p>
        <button
          onClick={copyPrompt}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 py-1.5 text-xs font-bold text-fg hover:border-vibe-cyan"
        >
          {copied ? <Check size={14} className="text-vibe-green" /> : <Copy size={14} />}
          {copied ? "Copied!" : "Copy Prompt"}
        </button>
      </div>

      {open && (
        <iframe
          src="/inspector/dev-ui/"
          title={`adk web (${appName})`}
          className="h-[560px] w-full border-0 bg-white"
        />
      )}
    </div>
  );
}
