import { ExternalLink, TerminalSquare, X } from "lucide-react";

export function InspectorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-hairline bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-hairline bg-card-soft px-6 py-3.5">
          <div className="flex items-center gap-3">
            <TerminalSquare size={22} className="text-sky" />
            <div>
              <h2 className="text-xl font-extrabold">ADK Live Inspector (`adk web`)</h2>
              <p className="text-sm text-fg-muted">
                Pick <code className="font-mono font-bold text-kept">workshop</code> in the dropdown to chat directly with your edited agent.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/inspector/dev-ui/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-hairline bg-card px-4 py-2 text-sm font-bold text-fg hover:border-sky"
            >
              Open Full Tab <ExternalLink size={16} />
            </a>
            <button
              onClick={onClose}
              className="rounded-2xl border border-hairline bg-card p-2 text-fg hover:bg-card-soft"
              aria-label="Close inspector"
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <iframe
          src="/inspector/dev-ui/"
          title="ADK Inspector"
          className="h-full w-full flex-1 border-0 bg-white"
        />
      </div>
    </div>
  );
}
