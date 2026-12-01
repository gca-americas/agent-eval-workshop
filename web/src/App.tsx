import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { api } from "./lib/api";
import type { HoleState, WorldOverview } from "./lib/types";
import { ThemeProvider } from "./components/ThemeContext";
import { ROUTE_LEVELS, TopNav } from "./components/TopNav";
import { StorefrontDrawer } from "./components/StorefrontDrawer";
import { InspectorModal } from "./components/InspectorModal";
import { Level01, Level02, Level03, Level04, Level05 } from "./pages/Act12Levels";
import { Level11, Level12, Level13, Level14, Level15, Level16 } from "./pages/Act45Levels";
import { SideQuestsPage } from "./pages/SideQuestsPage";

function LevelShell({
  overview,
  holes,
  onHolesChanged,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
}) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const idx = ROUTE_LEVELS.findIndex((l) => l.slug === slug);
  if (idx === -1) return <Navigate to={`/level/${ROUTE_LEVELS[0].slug}`} replace />;

  const lv = ROUTE_LEVELS[idx];
  const prev = idx > 0 ? ROUTE_LEVELS[idx - 1] : null;
  const next = idx < ROUTE_LEVELS.length - 1 ? ROUTE_LEVELS[idx + 1] : null;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [slug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight" && next) navigate(`/level/${next.slug}`);
      if (e.key === "ArrowLeft" && prev) navigate(`/level/${prev.slug}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, next, prev]);

  const renderLevel = () => {
    switch (slug) {
      case "01_day_one":
        return <Level01 overview={overview} />;
      case "02_the_first_judge":
        return <Level02 onHolesChanged={onHolesChanged} />;
      case "03_the_receipt":
        return <Level03 onHolesChanged={onHolesChanged} />;
      case "04_ask_twice":
        return <Level04 overview={overview} />;
      case "05_the_stylish_friend":
        return <Level05 onHolesChanged={onHolesChanged} />;
      case "11_study_group_and_surprise_guests":
        return <Level11 overview={overview} onHolesChanged={onHolesChanged} />;
      case "12_fix_one_thing":
        return <Level12 overview={overview} holes={holes} onHolesChanged={onHolesChanged} />;
      case "13_let_the_loop_drive":
        return <Level13 overview={overview} />;
      case "14_teaching_to_the_test":
        return <Level14 overview={overview} />;
      case "15_the_door":
        return <Level15 onHolesChanged={onHolesChanged} />;
      case "16_out_in_the_world":
        return <Level16 overview={overview} onHolesChanged={onHolesChanged} />;
      default:
        return <Level01 overview={overview} />;
    }
  };

  return (
    <div className="space-y-10">
      {renderLevel()}

      {/* Big Bottom Navigation */}
      <div className="flex items-center justify-between border-t border-hairline pt-8">
        {prev ? (
          <Link
            to={`/level/${prev.slug}`}
            className="inline-flex items-center gap-2.5 rounded-2xl border border-hairline bg-card px-6 py-3.5 text-base font-extrabold text-fg hover:border-fg-muted"
          >
            <ArrowLeft size={18} /> L{prev.num} · {prev.short}
          </Link>
        ) : (
          <span />
        )}

        <span className="hidden font-mono text-sm font-bold text-fg-muted sm:inline">
          Route {idx + 1} of {ROUTE_LEVELS.length} · ← / → keys
        </span>

        {next ? (
          <Link
            to={`/level/${next.slug}`}
            className="inline-flex items-center gap-2.5 rounded-2xl px-7 py-3.5 text-base font-black text-white shadow-lg transition-transform hover:scale-[1.02]"
            style={{ background: lv.color }}
          >
            Next: L{next.num} · {next.short} <ArrowRight size={18} />
          </Link>
        ) : (
          <Link
            to="/side-quests"
            className="inline-flex items-center gap-2.5 rounded-2xl bg-violet px-7 py-3.5 text-base font-black text-white shadow-lg"
          >
            Explore Side Quests (L6–L10) <ArrowRight size={18} />
          </Link>
        )}
      </div>
    </div>
  );
}

function WorkbenchApp() {
  const [overview, setOverview] = useState<WorldOverview | null>(null);
  const [holes, setHoles] = useState<HoleState[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [storeOpen, setStoreOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [ov, hl] = await Promise.all([api.overview(), api.holes()]);
      setOverview(ov);
      setHoles(hl.holes);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const filledCount = holes.filter((h) => h.state === "filled").length;

  return (
    <div className="hearth-bg flex min-h-screen flex-col bg-stage text-fg">
      <TopNav
        onOpenStore={() => setStoreOpen(true)}
        onOpenInspector={() => setInspectorOpen(true)}
        filledCount={filledCount}
        totalHoles={holes.length || 9}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 md:px-8 md:py-10">
        {error ? (
          <div className="rounded-3xl border-2 border-returned bg-card p-8 text-center">
            <h2 className="font-display text-3xl font-black text-returned">Workbench Backend Offline</h2>
            <p className="mt-2 text-lg text-fg-muted">{error}</p>
          </div>
        ) : !overview ? (
          <div className="flex items-center justify-center gap-3 py-24 text-xl font-bold text-fg-muted">
            <Loader2 size={28} className="animate-spin text-kept" /> Loading Hearth &amp; Ribbon...
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<Navigate to="/level/01_day_one" replace />} />
            <Route
              path="/level/:slug"
              element={<LevelShell overview={overview} holes={holes} onHolesChanged={setHoles} />}
            />
            <Route path="/side-quests" element={<SideQuestsPage overview={overview} />} />
            <Route path="*" element={<Navigate to="/level/01_day_one" replace />} />
          </Routes>
        )}
      </main>

      {overview && (
        <StorefrontDrawer
          open={storeOpen}
          onClose={() => setStoreOpen(false)}
          recipients={overview.recipients}
          categories={overview.categories}
        />
      )}
      <InspectorModal open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <WorkbenchApp />
    </ThemeProvider>
  );
}
