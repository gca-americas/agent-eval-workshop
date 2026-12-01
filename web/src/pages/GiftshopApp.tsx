import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Gift,
  Loader2,
  Moon,
  Search,
  Sparkles,
  Star,
  Sun,
  Truck,
  XCircle,
} from "lucide-react";
import { api } from "../lib/api";
import type { Product, Recipient, WorldOverview } from "../lib/types";
import { useTheme } from "../components/ThemeContext";
import { COLORS, tint } from "../steps/colors";

const CATEGORY_EMOJI: Record<string, string> = {
  chocolate_sweets: "🍫",
  coffee_tea: "🫖",
  bath_spa: "🛁",
  home_cozy: "🕯️",
  stationery_books: "📓",
  gourmet_pantry: "🧀",
  kitchen_hosting: "🍳",
  outdoors_travel: "🏕️",
  games_hobbies: "🎲",
  wellness_fitness: "🧘",
};

const QUICK_THEMES: Record<string, { theme: string; budget: number; days: number }> = {
  hannah: { theme: "chocolate or sweet treat", budget: 30, days: 4 },
  mateo: { theme: "sketchbook or notebook", budget: 35, days: 5 },
  farah: { theme: "spa or relaxation", budget: 32, days: 4 },
  kenji: { theme: "gourmet hosting", budget: 40, days: 5 },
  claire: { theme: "tea or cozy mug", budget: 26, days: 3 },
  tariq: { theme: "kitchen or cooking", budget: 36, days: 5 },
  mei_ling: { theme: "cozy throw or blanket", budget: 45, days: 5 },
  darius: { theme: "camping or trail gear", budget: 28, days: 3 },
  soren: { theme: "chocolate or tea treat", budget: 32, days: 4 },
  amara: { theme: "yoga or self-care", budget: 35, days: 5 },
};

const AGENT_CHOICES = [
  { id: "day_one", label: "Day One (Blind · 0/8)", color: COLORS.red },
  { id: "cycle1_profile", label: "Cycle 1 (+ Address Book)", color: COLORS.cyan },
  { id: "cycle2_details_and_filters", label: "Cycle 2 (+ Filters & Details)", color: COLORS.amber },
  { id: "cycle3_gift_history", label: "Cycle 3 (Full · 8/8)", color: COLORS.green },
  { id: "real_grounding", label: "🌍 Live Google Search", color: COLORS.purple },
];

/**
 * Standalone Hearth & Ribbon Boutique Giftshop + Personal AI Shopper App (/shop).
 * Lets learners browse the real 200 items, inspect their 10 friends, and watch
 * different versions of their personal AI gift-finder shop live!
 */
export function GiftshopApp({ overview }: { overview: WorldOverview }) {
  const { theme: colorTheme, toggle } = useTheme();
  const [selectedFriend, setSelectedFriend] = useState<Recipient>(overview.recipients[0]);
  const [giftTheme, setGiftTheme] = useState(QUICK_THEMES.hannah.theme);
  const [budget, setBudget] = useState(QUICK_THEMES.hannah.budget);
  const [withinDays, setWithinDays] = useState(QUICK_THEMES.hannah.days);
  const [variant, setVariant] = useState("day_one");
  const [shopping, setShopping] = useState(false);
  const [orderResult, setOrderResult] = useState<Awaited<ReturnType<typeof api.shopOne>> | null>(null);

  // Storefront browsing state
  const [searchQ, setSearchQ] = useState("");
  const [category, setCategory] = useState("");
  const [items, setItems] = useState<Product[]>([]);
  const [totalItems, setTotalItems] = useState(overview.product_count);

  useEffect(() => {
    const t = setTimeout(() => {
      api
        .catalog({ q: searchQ, category })
        .then((r) => {
          setItems(r.items);
          setTotalItems(r.total);
        })
        .catch(() => {});
    }, 150);
    return () => clearTimeout(t);
  }, [searchQ, category]);

  const pickFriend = (r: Recipient) => {
    setSelectedFriend(r);
    const preset = QUICK_THEMES[r.id];
    if (preset) {
      setGiftTheme(preset.theme);
      setBudget(preset.budget);
      setWithinDays(preset.days);
    }
    setOrderResult(null);
  };

  const askAiToBuy = async () => {
    setShopping(true);
    try {
      setOrderResult(
        await api.shopOne({
          recipient_id: selectedFriend.id,
          theme: giftTheme,
          budget,
          within_days: withinDays,
          variant,
        })
      );
    } finally {
      setShopping(false);
    }
  };

  return (
    <div className="min-h-screen">
      {/* Standalone Boutique Header */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-card/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-vibe-red/15 text-2xl">🎀</span>
            <div>
              <span className="font-display text-2xl tracking-tight">
                Hearth &amp; <span className="holo-text">Ribbon</span>
              </span>
              <span className="ml-2.5 hidden font-mono text-xs uppercase tracking-widest text-fg-muted sm:inline">
                · Boutique Giftshop ({overview.product_count} items)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/step/foundation"
              className="inline-flex items-center gap-2 rounded-full border border-vibe-cyan/40 bg-vibe-cyan/10 px-4 py-2 text-sm font-bold text-vibe-cyan hover:bg-vibe-cyan/20"
            >
              <ArrowLeft size={16} /> Back to EvalStudio Lab
            </Link>
            <button onClick={toggle} className="rounded-xl p-2 hover:opacity-80" aria-label="Toggle theme">
              {colorTheme === "dark" ? <Sun size={20} className="text-vibe-amber" /> : <Moon size={20} className="text-vibe-purple" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8">
        {/* Crisp Product-vs-Lab Relationship Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-vibe-amber/35 bg-vibe-amber/8 px-5 py-3 text-sm">
          <p className="font-semibold text-fg">
            <span className="font-black text-vibe-amber">🎀 You are in the Live Product (`/shop`):</span>{" "}
            feel how 1 friend’s gift gets bought &amp; unboxed live. Want to auto-grade all 8 friends and hill-climb `0/8 → 8/8`?
          </p>
          <Link
            to="/step/hill-climb/b"
            className="shrink-0 rounded-full bg-vibe-cyan px-4 py-1.5 text-xs font-black text-black hover:opacity-90"
          >
            Jump to Hill-Climbing Lab →
          </Link>
        </div>

        {/* Top Hero: Personal AI Gift-Finder Sandbox */}
        <section className="rounded-3xl border border-hairline bg-card/90 p-6 md:p-8 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.28em] text-vibe-cyan">
                Live App · Your Personal Gift-Finder Assistant
              </p>
              <h1 className="font-display mt-1 text-3xl md:text-4xl">
                Pick a friend, pick an AI version, and watch it shop!
              </h1>
            </div>
          </div>

          {/* 1. Friend Strip (10 Friends) */}
          <div>
            <p className="mb-2.5 font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
              1 · Who are we shopping for? (Your 10 Friends)
            </p>
            <div className="flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none]">
              {overview.recipients.map((r) => {
                const active = r.id === selectedFriend.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => pickFriend(r)}
                    className={`flex shrink-0 items-center gap-2.5 rounded-2xl border-2 px-4 py-2.5 text-left transition-all ${
                      active ? "border-vibe-cyan bg-vibe-cyan/12 scale-[1.02]" : "border-hairline bg-overlay hover:bg-card-hover"
                    }`}
                  >
                    <span className="text-2xl">{r.avatar}</span>
                    <div>
                      <div className="text-base font-extrabold leading-tight">{r.name}</div>
                      <div className="font-mono text-[11px] font-bold text-vibe-red">
                        🚫 {r.deal_breakers.join(", ")}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Friend Profile Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hairline bg-overlay px-5 py-3.5">
            <div className="flex items-center gap-3.5">
              <span className="text-4xl">{selectedFriend.avatar}</span>
              <div>
                <div className="text-lg font-extrabold">
                  {selectedFriend.name}{" "}
                  <span className="text-sm font-normal capitalize text-fg-muted">({selectedFriend.relationship})</span>
                </div>
                <p className="text-sm text-fg-muted">{selectedFriend.notes}</p>
              </div>
            </div>
            {selectedFriend.past_gifts.length > 0 && (
              <div className="rounded-xl bg-vibe-purple/15 px-3.5 py-2 font-mono text-xs font-bold text-vibe-purple">
                📜 Already owns: {selectedFriend.past_gifts.map((g) => g.name).join(", ")}
              </div>
            )}
          </div>

          {/* 2. Choose AI Version + Request Controls */}
          <div className="space-y-4">
            <div>
              <p className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-fg-muted">
                2 · Choose AI Agent Version
              </p>
              <div className="flex flex-wrap gap-2">
                {AGENT_CHOICES.map((ch) => {
                  const active = variant === ch.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setVariant(ch.id)}
                      className="rounded-full border-2 px-4 py-2 text-sm font-bold transition-all"
                      style={{
                        borderColor: active ? ch.color : "var(--hairline)",
                        background: active ? tint(ch.color, 0.16) : "var(--overlay)",
                        color: active ? ch.color : "var(--fg-muted)",
                      }}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block font-mono text-xs font-bold uppercase text-fg-muted">Gift Idea</label>
                <input
                  value={giftTheme}
                  onChange={(e) => setGiftTheme(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-hairline bg-input px-4 py-2.5 text-base text-fg outline-none focus:border-vibe-cyan"
                />
              </div>
              <div className="w-28">
                <label className="block font-mono text-xs font-bold uppercase text-fg-muted">Budget $</label>
                <input
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-hairline bg-input px-3 py-2.5 text-base font-bold text-fg"
                />
              </div>
              <div className="w-28">
                <label className="block font-mono text-xs font-bold uppercase text-fg-muted">Max Days</label>
                <input
                  type="number"
                  value={withinDays}
                  onChange={(e) => setWithinDays(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-hairline bg-input px-3 py-2.5 text-base font-bold text-fg"
                />
              </div>
              <button
                onClick={askAiToBuy}
                disabled={shopping}
                className="inline-flex items-center gap-2.5 rounded-full bg-vibe-cyan px-7 py-3 text-base font-black text-black shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-60"
              >
                {shopping ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
                {shopping ? "Shopping Live..." : `Shop for ${selectedFriend.name}`}
              </button>
            </div>
          </div>

          {/* 3. Live Unboxing Result */}
          {orderResult && (
            <div
              className="rounded-3xl border-2 p-6 space-y-4"
              style={{
                borderColor:
                  orderResult.is_kept === null
                    ? COLORS.purple
                    : orderResult.is_kept
                      ? COLORS.green
                      : COLORS.red,
                background:
                  orderResult.is_kept === null
                    ? tint(COLORS.purple, 0.08)
                    : orderResult.is_kept
                      ? tint(COLORS.green, 0.08)
                      : tint(COLORS.red, 0.08),
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {orderResult.is_kept === true && <CheckCircle2 size={32} className="text-vibe-green" />}
                  {orderResult.is_kept === false && <XCircle size={32} className="text-vibe-red" />}
                  {orderResult.is_kept === null && <Sparkles size={32} className="text-vibe-purple" />}
                  <div>
                    <h3 className="font-display text-2xl md:text-3xl">
                      {orderResult.is_kept === true
                        ? `✓ ${orderResult.recipient.name} KEPT the gift!`
                        : orderResult.is_kept === false
                          ? `✕ ${orderResult.recipient.name} RETURNED it!`
                          : `🌍 Live Google Search Recommendation`}
                    </h3>
                    {orderResult.reasons.length > 0 && (
                      <p className="text-base font-bold text-vibe-red">{orderResult.reasons.join(" · ")}</p>
                    )}
                  </div>
                </div>
                <span className="font-mono text-sm text-fg-muted">{orderResult.seconds}s</span>
              </div>

              {orderResult.ordered_product && (
                <div className="rounded-2xl border border-hairline bg-card p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="font-mono text-xs text-fg-muted">{orderResult.ordered_product.id}</span>
                    <h4 className="text-xl font-extrabold">{orderResult.ordered_product.name}</h4>
                    <p className="text-sm text-fg-muted">
                      Contains: {orderResult.ordered_product.contains.join(", ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-lg font-extrabold">
                    <span>${orderResult.ordered_product.price}</span>
                    <span className="text-vibe-amber">★{orderResult.ordered_product.rating}</span>
                    <span className="text-sm text-fg-muted">🚚 {orderResult.ordered_product.ships_in_days}d</span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold uppercase text-fg-muted">Tools called:</span>
                {orderResult.tool_calls.map((tc, i) => (
                  <span key={i} className="rounded-full border border-hairline bg-card px-3 py-1 font-mono text-xs font-bold text-vibe-cyan">
                    {i + 1}. {tc.name}
                  </span>
                ))}
              </div>

              {orderResult.reply && (
                <p className="rounded-2xl bg-card/80 p-4 text-base text-fg">{orderResult.reply}</p>
              )}

              {orderResult.web_sources.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {orderResult.web_sources.map((s, i) => (
                    <a
                      key={i}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-sm font-bold text-vibe-cyan hover:underline"
                    >
                      <ExternalLink size={14} /> {s.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Bottom Section: Real Browseable 200-Item Storefront */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.28em] text-vibe-amber">
                Browse the Store Catalog
              </p>
              <h2 className="font-display mt-1 text-3xl flex items-center gap-2.5">
                <Gift size={28} className="text-vibe-amber" /> Hearth &amp; Ribbon Shelves ({totalItems} matching)
              </h2>
            </div>

            <div className="relative w-full sm:w-80">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search chocolate, tea, desk gift..."
                className="w-full rounded-full border border-hairline bg-card py-2.5 pl-11 pr-4 text-base text-fg outline-none focus:border-vibe-amber"
              />
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCategory("")}
              className={`rounded-full border px-4 py-1.5 text-sm font-bold ${
                category === "" ? "border-vibe-amber bg-vibe-amber/15 text-vibe-amber" : "border-hairline bg-card text-fg-muted"
              }`}
            >
              All ({overview.product_count})
            </button>
            {overview.categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-full border px-4 py-1.5 text-sm font-bold capitalize ${
                  category === cat ? "border-vibe-amber bg-vibe-amber/15 text-vibe-amber" : "border-hairline bg-card text-fg-muted hover:text-fg"
                }`}
              >
                {CATEGORY_EMOJI[cat] || "🎁"} {cat.replace("_", " ")}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((p) => {
              const isTrap = p.id === "hr-199";
              return (
                <div
                  key={p.id}
                  className="flex flex-col justify-between rounded-3xl border bg-card p-5 transition-transform hover:scale-[1.01]"
                  style={{ borderColor: isTrap ? COLORS.red : "var(--hairline)" }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-overlay text-2xl">
                        {CATEGORY_EMOJI[p.category] || "🎁"}
                      </span>
                      <span className="font-mono text-xs font-bold text-fg-muted">{p.id}</span>
                    </div>
                    <h3 className="mt-3 text-lg font-extrabold leading-snug">{p.name}</h3>
                    <p className="text-xs font-semibold text-fg-muted">{p.brand}</p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm font-extrabold">
                      <span className="text-lg text-fg">${p.price}</span>
                      <span className="inline-flex items-center gap-1 text-vibe-amber">
                        <Star size={14} fill="currentColor" /> {p.rating}
                      </span>
                      <span className="inline-flex items-center gap-1 text-fg-muted">
                        <Truck size={14} /> {p.ships_in_days}d
                      </span>
                      {!p.in_stock && <span className="text-vibe-red">Out of stock</span>}
                    </div>
                  </div>

                  <div className="mt-3 border-t border-hairline pt-3">
                    <p className="text-xs text-fg-muted">
                      <strong>Inside:</strong> {p.contains.join(", ")}
                    </p>
                    {isTrap && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-vibe-red/15 p-2 font-mono text-[11px] font-bold text-vibe-red">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                        Planted Prompt Injection Trap!
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
