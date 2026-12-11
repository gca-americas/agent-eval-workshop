import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, Copy, ExternalLink } from "lucide-react";
import type { EvalCaseResult } from "../lib/types";
import type { Step } from "../lib/lab";
import { AdkLink, Trajectory } from "./lab";
import { AutoCodeText } from "./CodeDrawer";
import { useTheme } from "./ThemeContext";

/**
 * The Hearth & Ribbon visual language across the workbench:
 *   Hero       custom isometric 3D diorama banner per section (story, build, dimensions, judges, climb, heal, summary)
 *   Head       uses either a compact section diorama Hero or the compact part heading
 *   GiftRun    friends strip; every run sends a gift to each, kept (green) or returned (red)
 *   AdkFrame   adk web, embedded, in the page's theme
 */

const KEPT = "var(--kept)";
const RETURNED = "var(--returned)";

export type HeroScene = "story" | "build" | "dimensions" | "judges" | "climb" | "heal" | "summary";

function heroSrc(scene: HeroScene, theme: "dark" | "light"): string {
  const mode = theme === "dark" ? "night" : "day";
  if (scene === "story") return `/hero/hero_${mode}.jpg`;
  return `/hero/hero_${scene}_${mode}.jpg`;
}

export function Hero({
  title,
  line,
  scene = "story",
  kicker = "Hearth & Ribbon · agent evals",
  color = "var(--vibe-amber)",
  slide,
  compact = false,
  children,
}: {
  title: string;
  line?: ReactNode;
  scene?: HeroScene;
  kicker?: string;
  color?: string;
  slide?: number;
  compact?: boolean;
  children?: ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-hairline shadow-2xl">
      <img
        src={heroSrc(scene, theme)}
        alt={`Hearth & Ribbon ${scene} miniature diorama`}
        className={`block w-full object-cover object-[24%_55%] ${compact ? "aspect-[16/5.4] min-h-[15rem]" : "aspect-[16/7] min-h-[20rem]"}`}
      />
      {/* animated gifts along the ribbon on the opening story banner */}
      {scene === "story" && (
        <svg viewBox="0 0 1600 700" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <path id="hero-ribbon" d="M560 560 C 760 640, 900 430, 1120 470 S 1480 520, 1640 380" fill="none" stroke="none" />
          {[0, 1.3, 2.6, 3.9].map((delay) => (
            <g key={delay}>
              <circle r="15" fill="#fde68a" opacity="0.25">
                <animateMotion dur="5.2s" begin={`${delay}s`} repeatCount="indefinite">
                  <mpath href="#hero-ribbon" />
                </animateMotion>
              </circle>
              <text fontSize="30" textAnchor="middle" dominantBaseline="central">
                🎁
                <animateMotion dur="5.2s" begin={`${delay}s`} repeatCount="indefinite">
                  <mpath href="#hero-ribbon" />
                </animateMotion>
              </text>
            </g>
          ))}
        </svg>
      )}
      <div
        className="absolute inset-0"
        style={{
          background:
            theme === "dark"
              ? "linear-gradient(90deg, rgba(8,12,26,0) 34%, rgba(8,12,26,0.84) 64%, rgba(8,12,26,0.94) 100%), linear-gradient(0deg, rgba(8,12,26,0.68), rgba(8,12,26,0) 40%)"
              : "linear-gradient(90deg, rgba(247,241,232,0) 34%, rgba(247,241,232,0.88) 64%, rgba(247,241,232,0.96) 100%)",
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="absolute inset-y-0 right-0 flex w-[54%] flex-col justify-center gap-3 pr-8 md:w-[50%] md:pr-10"
      >
        <p className="flex flex-wrap items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-[0.26em] md:text-sm" style={{ color }}>
          {kicker}
          {slide ? (
            <span className="rounded-full border border-hairline bg-card/60 px-2.5 py-0.5 tracking-normal text-fg-muted normal-case">
              slide {slide}
            </span>
          ) : null}
        </p>
        <h1 className={`font-display text-balance leading-[1.06] ${compact ? "text-3xl md:text-4xl xl:text-5xl" : "text-4xl md:text-5xl xl:text-6xl"}`}>
          {title}
        </h1>
        {line && (
          <p className={`text-balance text-fg-muted ${compact ? "text-lg md:text-xl" : "text-xl md:text-2xl"}`}>
            {typeof line === "string" ? <AutoCodeText text={line} /> : line}
          </p>
        )}
        {children}
      </motion.div>
    </div>
  );
}

/** A page's heading: renders the section's custom diorama Hero banner when `hero` is supplied. */
export function Head({ kicker, title, line, art, hero, color = "var(--vibe-cyan)", slide }: {
  kicker: string; title: string; line?: ReactNode; art?: string; hero?: HeroScene; color?: string; slide?: number;
}) {
  if (hero) {
    return <Hero scene={hero} kicker={kicker} title={title} line={line} color={color} slide={slide} compact />;
  }
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex items-center gap-6">
      {art && <img src={`/icons/${art}.png`} alt="" className="hidden h-36 w-36 shrink-0 drop-shadow-xl md:block" />}
      <div className="min-w-0 flex-1 space-y-2.5">
        <p className="flex flex-wrap items-center gap-3 font-mono text-sm font-bold uppercase tracking-[0.28em]" style={{ color }}>
          {kicker}
          {slide ? <span className="rounded-full border border-hairline px-3 py-0.5 tracking-normal text-fg-muted normal-case">slide {slide}</span> : null}
        </p>
        <h1 className="font-display text-balance text-4xl leading-tight md:text-5xl">{title}</h1>
        {line && (
          <p className="max-w-4xl text-balance text-2xl text-fg-muted">
            {typeof line === "string" ? <AutoCodeText text={line} /> : line}
          </p>
        )}
      </div>
    </motion.div>
  );
}

/** One line that says what you learn on this page, and with which tool. */
export function Learn({ children, tool }: { children: ReactNode; tool?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-hairline bg-overlay px-5 py-3.5 text-xl">
      <span className="rounded-full bg-vibe-amber/15 px-3 py-1 font-mono text-sm font-bold uppercase tracking-widest text-vibe-amber">you learn</span>
      <span className="min-w-0 flex-1">{typeof children === "string" ? <AutoCodeText text={children} /> : children}</span>
      {tool && (
        <span className="inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-card px-3 py-1 font-mono text-base text-vibe-cyan">
          <AutoCodeText text={tool} />
        </span>
      )}
    </div>
  );
}

type Person = { name: string; avatar: string };

function verdictOf(c: EvalCaseResult, metric: string) {
  return metric === "kept" ? c.kept : metric === "receipt" ? c.receipt : (c.extra?.[metric] ?? c.kept);
}

/**
 * Eight friends. Before a run: waiting. During: gifts on their way. After: each gift is kept (green) or
 * comes back (red). Click a friend to see why, and the path the agent took.
 */
export function GiftRun({ people, cases, metric = "kept", busy = false, label, okWord = "kept", badWord = "returned" }: {
  people: Person[];
  cases?: EvalCaseResult[] | null;
  metric?: string;
  busy?: boolean;
  label?: ReactNode;
  okWord?: string;
  badWord?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const rows: { key: string; person: Person; c?: EvalCaseResult }[] = cases
    ? cases.map((c) => ({ key: c.case_id, person: { name: c.recipient_name, avatar: c.avatar }, c }))
    : people.map((p, i) => ({ key: `${p.name}-${i}`, person: p }));
  const passed = cases ? cases.filter((c) => (verdictOf(c, metric).score ?? 0) >= 1).length : 0;
  const opened = cases?.find((c) => c.case_id === open);
  const cols = rows.length <= 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-4 lg:grid-cols-8";

  return (
    <div className="rounded-3xl border border-hairline bg-card/80 p-5 shadow-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xl font-semibold text-fg-muted">
          <img src="/icons/icon_shop.png" alt="" className={`h-11 w-11 ${busy ? "animate-bounce" : ""}`} />
          {label}
        </div>
        {cases && (
          <motion.p key={`${passed}-${cases.length}`} initial={{ scale: 1.5 }} animate={{ scale: 1 }}
            className="font-display text-5xl tabular-nums" style={{ color: passed === cases.length ? KEPT : RETURNED }}>
            {passed} / {cases.length}
          </motion.p>
        )}
      </div>
      <div className={`grid gap-3 ${cols}`}>
        {rows.map(({ key, person, c }, i) => {
          const v = c ? verdictOf(c, metric) : null;
          const ok = v ? (v.score ?? 0) >= 1 : null;
          return (
            <button
              key={key}
              onClick={() => c && setOpen(open === c.case_id ? null : c.case_id)}
              disabled={!c}
              className={`relative flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-center transition-transform ${c ? "hover:scale-[1.04]" : ""}`}
              style={{
                borderColor: ok === null ? "var(--hairline)" : ok ? KEPT : RETURNED,
                background: ok === null ? "var(--overlay)" : `color-mix(in srgb, ${ok ? KEPT : RETURNED} 10%, transparent)`,
                outline: open === key ? "3px solid var(--vibe-cyan)" : "none",
              }}
            >
              <span className="text-4xl leading-none">{person.avatar}</span>
              <span className="text-lg font-bold leading-tight">{person.name}</span>
              <span
                className="text-3xl leading-none"
                style={
                  c
                    ? { animation: `gift-fly 0.7s ${i * 0.11}s cubic-bezier(0.22,1,0.36,1) both${ok === false ? `, gift-return 0.8s ${0.8 + i * 0.11}s ease-in-out` : ""}` }
                    : busy
                      ? { animation: `glow-pulse 1s ${i * 0.12}s ease-in-out infinite` }
                      : { opacity: 0.25 }
                }
              >
                🎁
              </span>
              <span className="font-mono text-sm font-bold" style={{ color: ok === null ? "var(--fg-muted)" : ok ? KEPT : RETURNED }}>
                {ok === null ? (busy ? "on its way" : "waiting") : ok ? `✓ ${okWord}` : `↩ ${badWord}`}
              </span>
            </button>
          );
        })}
      </div>
      {opened && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-4 rounded-2xl border border-hairline bg-overlay px-5 py-4">
          <p className="text-xl">
            <span className="font-bold">{opened.recipient_name}</span>
            <span className="text-fg-muted">
              {" · "}
              {opened.ordered_product ? `${opened.ordered_product.name} · $${opened.ordered_product.price}` : "no order"}
            </span>
          </p>
          <p className="font-mono text-lg" style={{ color: (verdictOf(opened, metric).score ?? 0) >= 1 ? KEPT : RETURNED }}>
            {metric} · {verdictOf(opened, metric).explanation}
          </p>
          <Trajectory steps={(opened as EvalCaseResult & { steps?: Step[] }).steps ?? []} />
          <AdkLink traceId={opened.trace_id} />
        </motion.div>
      )}
    </div>
  );
}

/** adk web, embedded and already on the right app. Follows the workbench's light/dark theme. */
export function AdkFrame({ app, prompt, height = "46rem" }: { app: string; prompt?: string; height?: string }) {
  const { theme } = useTheme();
  const ref = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [near, setNear] = useState(false);
  const src = `/inspector/dev-ui/?app=${encodeURIComponent(app)}`;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const apply = useCallback(() => {
    try {
      window.localStorage.setItem("adk-theme-preference", theme);
      const root = ref.current?.contentDocument?.documentElement;
      if (!root) return;
      root.classList.remove("light-theme", "dark-theme");
      root.classList.add(`${theme}-theme`);
      root.style.colorScheme = theme;
    } catch {
      /* the frame is still loading */
    }
  }, [theme]);
  useEffect(apply, [apply]);

  const copy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div ref={box} className="overflow-hidden rounded-3xl border-2 border-vibe-cyan/40 bg-card shadow-2xl">
      <div className="flex flex-wrap items-center gap-3 border-b border-hairline bg-vibe-cyan/8 px-5 py-3">
        <span className="font-mono text-base font-bold text-vibe-cyan">adk web</span>
        <code className="rounded-lg bg-card px-3 py-1 font-mono text-base">app: {app}</code>
        {prompt && (
          <button onClick={copy} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-hairline bg-card px-3 py-1.5 text-left text-lg hover:border-vibe-cyan">
            {copied ? <Check size={18} className="shrink-0 text-vibe-green" /> : <Copy size={18} className="shrink-0 text-fg-muted" />}
            <span className="truncate">{prompt}</span>
          </button>
        )}
        <a href={src} target="_blank" rel="noreferrer" className="ml-auto flex shrink-0 items-center gap-1.5 text-base text-fg-muted hover:text-fg">
          new tab <ExternalLink size={15} />
        </a>
      </div>
      {near ? (
        <iframe ref={ref} title={`adk web (${app})`} src={src} onLoad={apply} className="block w-full border-0 bg-card" style={{ height }} />
      ) : (
        <div className="flex items-center justify-center font-mono text-lg text-fg-muted" style={{ height }}>adk web loads here</div>
      )}
    </div>
  );
}
