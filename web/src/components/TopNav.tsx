import { Link, useLocation } from "react-router-dom";
import { FlaskConical, Moon, Store, Sun, TerminalSquare } from "lucide-react";
import { useTheme } from "./ThemeContext";

export interface RouteLevelMeta {
  num: number;
  slug: string;
  short: string;
  title: string;
  act: string;
  color: string;
  emoji: string;
}

export const ROUTE_LEVELS: RouteLevelMeta[] = [
  { num: 1, slug: "01_day_one", short: "Day One", title: "Day One", act: "Act 1", color: "var(--returned)", emoji: "🎁" },
  { num: 2, slug: "02_the_first_judge", short: "Judge", title: "The First Judge", act: "Act 1", color: "var(--kept)", emoji: "⚖️" },
  { num: 3, slug: "03_the_receipt", short: "Receipt", title: "The Receipt", act: "Act 2", color: "var(--sky)", emoji: "🧾" },
  { num: 4, slug: "04_ask_twice", short: "Ask Twice", title: "Ask Twice", act: "Act 2", color: "var(--gold)", emoji: "🎲" },
  { num: 5, slug: "05_the_stylish_friend", short: "LLM Judge", title: "The Stylish Friend", act: "Act 2", color: "var(--violet)", emoji: "🎭" },
  { num: 11, slug: "11_study_group_and_surprise_guests", short: "Split", title: "Study Group & Guests", act: "Act 4", color: "var(--sky)", emoji: "🫣" },
  { num: 12, slug: "12_fix_one_thing", short: "Fix ×3", title: "Fix One Thing", act: "Act 4", color: "var(--kept)", emoji: "🪜" },
  { num: 13, slug: "13_let_the_loop_drive", short: "Autopilot", title: "Let the Loop Drive", act: "Act 4", color: "var(--violet)", emoji: "🤖" },
  { num: 14, slug: "14_teaching_to_the_test", short: "5-Star Trap", title: "Teaching to the Test", act: "Act 4", color: "var(--gold)", emoji: "⭐" },
  { num: 15, slug: "15_the_door", short: "The Door", title: "The Door", act: "Act 5", color: "var(--kept)", emoji: "🚪" },
  { num: 16, slug: "16_out_in_the_world", short: "Live Web", title: "Out in the World", act: "Act 5", color: "var(--sky)", emoji: "🌍" },
];

export function TopNav({
  onOpenStore,
  onOpenInspector,
  filledCount,
  totalHoles,
}: {
  onOpenStore: () => void;
  onOpenInspector: () => void;
  filledCount: number;
  totalHoles: number;
}) {
  const { theme, toggle } = useTheme();
  const loc = useLocation();
  const isSideQuests = loc.pathname.startsWith("/side-quests");

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-card/85 backdrop-blur-xl">
      {/* Row 1: Brand + Quick Tools */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link to="/level/01_day_one" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-returned/20 text-2xl">🎀</span>
          <div>
            <span className="font-display text-2xl font-black tracking-tight">Hearth &amp; Ribbon</span>
            <span className="ml-2.5 hidden rounded-full bg-card-soft px-3 py-0.5 text-xs font-extrabold uppercase tracking-widest text-fg-muted sm:inline">
              Agent Eval Lab
            </span>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="hidden rounded-2xl border border-hairline bg-card-soft px-3.5 py-2 text-sm font-extrabold text-kept md:inline-flex">
            Edits: {filledCount}/{totalHoles}
          </span>
          <button
            onClick={onOpenStore}
            className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-card-soft px-4 py-2 text-sm font-extrabold text-fg hover:border-gold"
          >
            <Store size={17} className="text-gold" /> Store &amp; Friends
          </button>
          <Link
            to="/side-quests"
            className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-extrabold transition-colors ${
              isSideQuests
                ? "border-violet bg-violet/20 text-violet"
                : "border-hairline bg-card-soft text-fg hover:border-violet"
            }`}
          >
            <FlaskConical size={17} className="text-violet" /> Side Quests (6–10)
          </Link>
          <button
            onClick={onOpenInspector}
            className="inline-flex items-center gap-2 rounded-2xl border border-hairline bg-card-soft px-4 py-2 text-sm font-extrabold text-fg hover:border-sky"
          >
            <TerminalSquare size={17} className="text-sky" /> ADK Inspector
          </button>
          <button
            onClick={toggle}
            className="rounded-2xl border border-hairline bg-card-soft p-2.5 text-fg hover:border-fg-muted"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun size={18} className="text-gold" /> : <Moon size={18} className="text-violet" />}
          </button>
        </div>
      </div>

      {/* Row 2: Big Visual 11-Level Route Rail */}
      <div className="border-t border-hairline bg-stage/40 px-4 py-2.5 md:px-8">
        <nav className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {ROUTE_LEVELS.map((lv) => {
            const active = loc.pathname === `/level/${lv.slug}`;
            return (
              <Link
                key={lv.slug}
                to={`/level/${lv.slug}`}
                className={`inline-flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-sm font-extrabold transition-all ${
                  active ? "scale-[1.03] shadow-md" : "border-hairline bg-card/70 text-fg-muted hover:text-fg"
                }`}
                style={
                  active
                    ? {
                        borderColor: lv.color,
                        background: `color-mix(in srgb, ${lv.color} 18%, transparent)`,
                        color: "var(--fg)",
                      }
                    : undefined
                }
              >
                <span className="text-base">{lv.emoji}</span>
                <span className="font-mono text-xs opacity-75">L{lv.num}</span>
                <span>{lv.short}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
