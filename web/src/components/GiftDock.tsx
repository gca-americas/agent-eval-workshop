import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ExternalLink, Gift, Loader2, RefreshCw, Send, Sparkles, X } from "lucide-react";

export interface GiftVillager {
  id: string;
  name: string;
  emoji: string;
  animal: string;
  likes: string[];
}

export interface GiftStatus {
  state: "building" | "live" | "failed";
  service_url: string;
  village_url: string;
  event_code: string;
  sender_name: string;
  project: string;
  elapsed_seconds: number;
  log_tail: string[];
  error: string;
  recipients: GiftVillager[];
}

export interface GiftSendCheck {
  ok: boolean;
  label: string;
  detail: string;
}

export interface GiftSendResult {
  gift: {
    id: string;
    recipient: string;
    sender_name: string;
    gift_name: string;
    emoji: string;
    price?: number | null;
    message?: string;
  };
  greeting: string;
  tree_url: string;
  watch_url: string;
  seconds?: number;
  steps?: string[];
  event_code: string;
  checks: GiftSendCheck[];
}

interface GiftDockCtx {
  status: GiftStatus | null;
  open: boolean;
  setOpen: (v: boolean) => void;
  refresh: (live?: boolean) => Promise<void>;
  lastSent: GiftSendResult | null;
  setLastSent: (r: GiftSendResult | null) => void;
}

const Ctx = createContext<GiftDockCtx | null>(null);

export function useGiftDock(): GiftDockCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useGiftDock must be used inside GiftDockProvider");
  return v;
}

export function GiftDockProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<GiftStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [lastSent, setLastSent] = useState<GiftSendResult | null>(null);

  const refresh = useCallback(async (live = false) => {
    try {
      const r = await fetch(`/api/gift/status${live ? "?live=true" : ""}`, { cache: "no-store" });
      if (r.ok) setStatus((await r.json()) as GiftStatus);
    } catch {
      /* backend temporarily unavailable */
    }
  }, []);

  useEffect(() => {
    refresh(false);
  }, [refresh]);

  // Poll every 4s while GiftStudio is building on Cloud Run.
  useEffect(() => {
    if (status?.state !== "building") return;
    const id = window.setInterval(() => refresh(false), 4000);
    return () => window.clearInterval(id);
  }, [status?.state, refresh]);

  useEffect(() => {
    if (open) refresh(true);
  }, [open, refresh]);

  const value = useMemo(
    () => ({ status, open, setOpen, refresh, lastSent, setLastSent }),
    [status, open, refresh, lastSent],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <GiftDockDrawer />
    </Ctx.Provider>
  );
}

/** Compact top-bar pill button reflecting the 3 GiftStudio states (building | live | failed). */
export function GiftDockButton() {
  const { status, setOpen, lastSent } = useGiftDock();
  const st = status?.state ?? "building";

  const dotClass =
    st === "live"
      ? "bg-vibe-green"
      : st === "building"
        ? "bg-vibe-amber animate-pulse"
        : "bg-vibe-red";

  const label =
    st === "live"
      ? lastSent
        ? "Gift sent!"
        : "Send a gift"
      : st === "building"
        ? "Building…"
        : "Deploy gift app";

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-overlay px-3.5 py-2 text-sm font-semibold text-fg transition-colors hover:bg-card-hover"
      title="Send a holiday gift via your Cloud Run GiftStudio agent"
    >
      <span className={`h-2 w-2 rounded-full ${dotClass}`} />
      <Gift size={15} className="text-vibe-amber" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function GiftDockDrawer() {
  const { status, open, setOpen, refresh, lastSent, setLastSent } = useGiftDock();
  const [selectedId, setSelectedId] = useState("hannah");
  const [note, setNote] = useState("");
  const [eventCode, setEventCode] = useState("annielive");
  const [senderName, setSenderName] = useState("");
  const [sending, setSending] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (!status || initialized.current) return;
    initialized.current = true;
    if (status.event_code) setEventCode(status.event_code);
    if (status.sender_name) setSenderName(status.sender_name);
    if (status.recipients.length && !status.recipients.some((r) => r.id === selectedId)) {
      setSelectedId(status.recipients[0].id);
    }
  }, [status, selectedId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const st = status?.state ?? "building";
  const recipients = status?.recipients ?? [];
  const chosen = recipients.find((r) => r.id === selectedId) ?? recipients[0];

  const handleSend = async () => {
    if (st !== "live" || sending || !chosen) return;
    setSending(true);
    setSendError(null);
    try {
      const res = await fetch("/api/gift/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: chosen.id,
          note: note.trim(),
          sender_name: senderName.trim() || undefined,
          event_code: eventCode.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || `${res.status} ${res.statusText}`);
      setLastSent(data as GiftSendResult);
      setNote("");
    } catch (e) {
      setSendError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const handleDeploy = async () => {
    setDeploying(true);
    setSendError(null);
    try {
      await fetch("/api/gift/deploy", { method: "POST" });
      await refresh(false);
    } catch (e) {
      setSendError((e as Error).message);
    } finally {
      setDeploying(false);
    }
  };

  const treeOverviewUrl = status?.village_url
    ? `${status.village_url}/e/${encodeURIComponent(eventCode.trim() || "annielive")}/tree`
    : "";

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[61] flex w-full max-w-md flex-col border-l border-hairline bg-card text-fg shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-4">
              <div>
                <h2 className="font-display flex items-center gap-2 text-xl font-bold text-fg">
                  <span>🎁 Send a gift</span>
                </h2>
                <p className="mt-0.5 text-xs text-fg-muted">
                  Pick a villager — your Cloud Run AI agent picks from 200 items and drops it under the 3D tree.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close gift drawer"
                className="rounded-xl p-1.5 text-fg-muted transition-colors hover:bg-overlay hover:text-fg"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
              {/* 3-State Cloud Run Status Card */}
              {st === "building" && (
                <div className="space-y-2 rounded-2xl border border-vibe-amber/40 bg-overlay p-3.5">
                  <div className="flex items-center justify-between text-xs font-bold text-vibe-amber">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin" />
                      Deploying GiftStudio to Cloud Run…
                    </span>
                    <span className="font-mono text-fg-muted">{formatElapsed(status?.elapsed_seconds ?? 0)}</span>
                  </div>
                  {status?.log_tail && status.log_tail.length > 0 && (
                    <pre className="max-h-28 overflow-x-auto rounded-xl border border-hairline bg-card p-2.5 font-mono text-[11px] leading-relaxed text-fg-muted">
                      {status.log_tail.join("\n")}
                    </pre>
                  )}
                  <p className="text-xs text-fg-muted">
                    Building in the background (~1–2 min). Send unlocks automatically once your Cloud Run service is live.
                  </p>
                </div>
              )}

              {st === "live" && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-vibe-green/40 bg-overlay px-3.5 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-vibe-green" />
                    <span className="whitespace-nowrap font-bold text-vibe-green">GiftStudio live</span>
                    <span className="truncate font-mono text-fg-muted">
                      {status?.service_url.replace(/^https?:\/\//, "")}
                    </span>
                  </div>
                  {status?.service_url && (
                    <a
                      href={status.service_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-vibe-cyan hover:underline"
                    >
                      Open <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}

              {st === "failed" && (
                <div className="space-y-2.5 rounded-2xl border border-vibe-red/45 bg-overlay p-3.5 text-xs">
                  <div className="font-bold text-vibe-red">● GiftStudio not live yet</div>
                  <p className="text-fg-muted">{status?.error || "Cloud Run deploy did not finish."}</p>
                  {status?.log_tail && status.log_tail.length > 0 && (
                    <pre className="max-h-24 overflow-x-auto rounded-xl border border-hairline bg-card p-2 font-mono text-[11px] text-fg-muted">
                      {status.log_tail.slice(-5).join("\n")}
                    </pre>
                  )}
                  <button
                    type="button"
                    onClick={handleDeploy}
                    disabled={deploying}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-vibe-cyan px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <RefreshCw size={14} className={deploying ? "animate-spin" : ""} />
                    {deploying ? "Starting Cloud Run deploy…" : "Deploy / Retry GiftStudio"}
                  </button>
                </div>
              )}

              {/* 1 · Villager Picker */}
              <div className="space-y-2">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
                  1 · Who is it for?
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recipients.map((r) => {
                    const active = r.id === selectedId;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(r.id);
                          setSendError(null);
                        }}
                        className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                          active
                            ? "border-vibe-amber bg-vibe-amber/20 text-fg shadow-xs"
                            : "border-hairline bg-overlay text-fg-muted hover:text-fg"
                        }`}
                      >
                        {r.emoji} {r.name}
                      </button>
                    );
                  })}
                </div>
                {chosen && (
                  <p className="text-xs text-fg-muted">
                    {chosen.emoji} <strong className="text-fg">{chosen.name}</strong> likes:{" "}
                    {chosen.likes.join(", ")} (your agent checks full profile &amp; gift history).
                  </p>
                )}
              </div>

              {/* 2 · Optional Note */}
              <div className="space-y-1.5">
                <label htmlFor="gift-note" className="block font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
                  2 · Gift idea or holiday note (optional)
                </label>
                <textarea
                  id="gift-note"
                  rows={2}
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. something cozy for snowy evenings"
                  className="w-full rounded-xl border border-hairline bg-overlay px-3 py-2 text-xs text-fg placeholder:text-fg-muted/60 focus:border-vibe-cyan focus:outline-none"
                />
              </div>

              {/* Room + Sender Name */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="gift-room" className="mb-1 block font-mono text-[11px] font-bold uppercase text-fg-muted">
                    Room
                  </label>
                  <input
                    id="gift-room"
                    maxLength={40}
                    value={eventCode}
                    onChange={(e) => setEventCode(e.target.value)}
                    className="w-full rounded-xl border border-hairline bg-overlay px-3 py-1.5 font-mono text-xs text-fg focus:border-vibe-cyan focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gift-from" className="mb-1 block font-mono text-[11px] font-bold uppercase text-fg-muted">
                    From
                  </label>
                  <input
                    id="gift-from"
                    maxLength={40}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-xl border border-hairline bg-overlay px-3 py-1.5 text-xs text-fg focus:border-vibe-cyan focus:outline-none"
                  />
                </div>
              </div>

              {/* Primary Send Button (Option B: disabled unless Live) */}
              <button
                type="button"
                onClick={handleSend}
                disabled={st !== "live" || sending || !chosen}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-vibe-green px-4 py-3 text-sm font-bold text-white shadow-md transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:bg-overlay disabled:text-fg-muted disabled:shadow-none"
              >
                {sending ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Cloud Run agent picking from 200 items…
                  </>
                ) : st === "building" ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Waiting for Cloud Run build…
                  </>
                ) : st !== "live" ? (
                  <>Deploy GiftStudio first</>
                ) : (
                  <>
                    <Send size={15} />
                    Pick &amp; Send Gift to {chosen?.name}
                  </>
                )}
              </button>

              {sendError && (
                <div className="rounded-xl border border-vibe-red/50 bg-vibe-red/10 px-3 py-2 text-xs text-vibe-red">
                  {sendError}
                </div>
              )}

              {/* Sent Result + 4-Row Read-Back Verification */}
              {lastSent && (
                <div className="space-y-3 rounded-2xl border border-vibe-green/45 bg-overlay p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-vibe-green">
                      <Sparkles size={14} />
                      JUST SENT{lastSent.seconds ? ` (${lastSent.seconds}s)` : ""}
                    </span>
                    <span className="font-mono text-fg-muted">#{lastSent.event_code}</span>
                  </div>

                  <div className="rounded-xl border border-hairline bg-card p-3">
                    <div className="text-sm font-bold text-fg">
                      {lastSent.gift.emoji || "🎁"} {lastSent.gift.gift_name}
                      {lastSent.gift.price != null && (
                        <span className="ml-1.5 font-mono text-xs font-normal text-fg-muted">
                          (${lastSent.gift.price})
                        </span>
                      )}
                    </div>
                    {lastSent.greeting && (
                      <p className="mt-1 text-xs italic text-fg-muted">“{lastSent.greeting}”</p>
                    )}
                  </div>

                  <ul className="space-y-1.5 border-t border-hairline pt-2.5 font-mono text-[11px]">
                    {lastSent.checks.map((c, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check
                          size={13}
                          className={`mt-0.5 shrink-0 ${c.ok ? "text-vibe-green" : "text-vibe-amber"}`}
                        />
                        <span className={c.ok ? "text-fg" : "text-fg-muted"}>
                          {c.label}
                          {c.detail ? <span className="text-fg-muted"> · {c.detail}</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <a
                    href={lastSent.tree_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-vibe-amber px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
                  >
                    🎄 Watch it on the 3D Tree <ExternalLink size={13} />
                  </a>
                </div>
              )}

              {!lastSent && treeOverviewUrl && (
                <a
                  href={treeOverviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-hairline bg-overlay px-3 py-2 text-xs font-semibold text-fg-muted transition-colors hover:text-fg"
                >
                  🎄 Open Ribbon Village 3D Tree <ExternalLink size={12} />
                </a>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
