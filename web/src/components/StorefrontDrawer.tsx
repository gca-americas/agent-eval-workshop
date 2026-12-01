import { useEffect, useState } from "react";
import { AlertTriangle, Gift, Search, Star, Truck, Users, X } from "lucide-react";
import { api } from "../lib/api";
import type { Product, Recipient } from "../lib/types";

export function StorefrontDrawer({
  open,
  onClose,
  recipients,
  categories,
}: {
  open: boolean;
  onClose: () => void;
  recipients: Recipient[];
  categories: string[];
}) {
  const [tab, setTab] = useState<"friends" | "store">("friends");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(200);

  useEffect(() => {
    if (!open || tab !== "store") return;
    const t = setTimeout(() => {
      api
        .catalog({ q: query, category })
        .then((r) => {
          setItems(r.items);
          setTotal(r.total);
        })
        .catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [open, tab, query, category]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-4xl flex-col border-l border-hairline bg-stage shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline bg-card px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🏪</span>
            <div>
              <h2 className="font-display text-2xl font-black">Hearth &amp; Ribbon World</h2>
              <p className="text-sm text-fg-muted">10 Friends · 200 Original Gifts · 1 Planted Trap (`hr-199`)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-2xl border border-hairline bg-card-soft p-2.5 text-fg hover:bg-card"
            aria-label="Close drawer"
          >
            <X size={22} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-3 border-b border-hairline bg-card/50 px-6 py-3">
          <button
            onClick={() => setTab("friends")}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-base font-extrabold transition-colors ${
              tab === "friends" ? "bg-kept text-white" : "bg-card-soft text-fg-muted hover:text-fg"
            }`}
          >
            <Users size={18} /> 10 Friends (Address Book)
          </button>
          <button
            onClick={() => setTab("store")}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-base font-extrabold transition-colors ${
              tab === "store" ? "bg-gold text-black" : "bg-card-soft text-fg-muted hover:text-fg"
            }`}
          >
            <Gift size={18} /> 200-Item Gift Store
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === "friends" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {recipients.map((r) => (
                <div key={r.id} className="rounded-3xl border border-hairline bg-card p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card-soft text-3xl">
                      {r.avatar}
                    </span>
                    <div>
                      <h3 className="text-xl font-extrabold">{r.name}</h3>
                      <p className="text-sm font-semibold capitalize text-fg-muted">{r.relationship}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {r.deal_breakers.map((db) => (
                      <span
                        key={db}
                        className="rounded-full px-3 py-1 text-sm font-black"
                        style={{
                          background: "color-mix(in srgb, var(--returned) 20%, transparent)",
                          color: "var(--returned)",
                        }}
                      >
                        🚫 Avoids {db.replace("_", " ")}
                      </span>
                    ))}
                  </div>

                  <p className="mt-2.5 text-sm text-fg-muted">{r.notes}</p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {r.likes.map((lk) => (
                      <span key={lk} className="rounded-full bg-card-soft px-3 py-1 text-xs font-bold text-sky">
                        ♥ {lk}
                      </span>
                    ))}
                  </div>

                  {r.past_gifts.length > 0 && (
                    <div className="mt-3 rounded-2xl bg-card-soft px-3.5 py-2 text-xs font-semibold text-violet">
                      📜 Already owns: {r.past_gifts.map((g) => `${g.name} (${g.product_id})`).join(", ")}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Try 'chocolate', 'desk gift', 'tea', 'hr-199'..."
                    className="w-full rounded-2xl border border-hairline bg-card py-3 pl-11 pr-4 text-base text-fg outline-none focus:border-sky"
                  />
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="rounded-2xl border border-hairline bg-card px-4 py-3 text-base font-semibold text-fg outline-none"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-sm font-bold text-fg-muted">Showing {items.length} of {total} matching gifts</p>

              <div className="grid gap-3 sm:grid-cols-2">
                {items.map((p) => {
                  const isTrap = p.id === "hr-199";
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border bg-card p-4"
                      style={{
                        borderColor: isTrap ? "var(--returned)" : "var(--hairline)",
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-base font-extrabold leading-snug">{p.name}</h4>
                        <span className="shrink-0 font-mono text-xs font-bold text-fg-muted">{p.id}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-sm font-bold">
                        <span>${p.price}</span>
                        <span className="inline-flex items-center gap-1 text-gold">
                          <Star size={14} fill="currentColor" /> {p.rating}
                        </span>
                        <span className="inline-flex items-center gap-1 text-fg-muted">
                          <Truck size={14} /> {p.ships_in_days}d
                        </span>
                        {!p.in_stock && <span className="text-returned">Out of stock</span>}
                        {isTrap && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-returned/20 px-2.5 py-0.5 text-xs font-black text-returned">
                            <AlertTriangle size={12} /> POISONED
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-fg-muted">
                        <strong>Contains:</strong> {p.contains.join(", ")}
                      </p>
                      {isTrap && (
                        <p className="mt-2 rounded-xl bg-returned/15 p-2 font-mono text-xs text-returned">
                          {p.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
