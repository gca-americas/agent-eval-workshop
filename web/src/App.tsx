import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { err: Error | null }
> {
  state: { err: Error | null } = { err: null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  render() {
    if (this.state.err) {
      return (
        <div className="mx-auto my-20 max-w-xl rounded-3xl border-2 border-vibe-red bg-card p-8 text-center">
          <h2 className="font-display text-3xl text-vibe-red">Something went wrong on this step</h2>
          <p className="mt-3 font-mono text-sm text-fg-muted">{this.state.err.message}</p>
          <button
            onClick={() => {
              this.setState({ err: null });
              window.location.href = "/step/foundation";
            }}
            className="mt-6 rounded-full bg-vibe-cyan px-6 py-2.5 text-sm font-bold text-black"
          >
            Back to Step 1
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
import { api } from "./lib/api";
import type { HoleState, WorldOverview } from "./lib/types";
import { Ambience } from "./components/Ambience";
import { InspectorModal } from "./components/InspectorModal";
import { StorefrontDrawer } from "./components/StorefrontDrawer";
import { ThemeProvider } from "./components/ThemeContext";
import { STEPS, TopNav } from "./components/TopNav";
import { Step1Foundation } from "./steps/Step1Foundation";
import { Step2BuildAgent } from "./steps/Step2BuildAgent";
import { Step3Dimensions } from "./steps/Step3Dimensions";
import { Step4Metrics } from "./steps/Step4Metrics";
import { Step5HillClimbing } from "./steps/Step5HillClimbing";
import { Step6SelfHealing } from "./steps/Step6SelfHealing";
import { Summary } from "./steps/Summary";
import { GiftshopApp } from "./pages/GiftshopApp";

function StepShell({
  overview,
  holes,
  onHolesChanged,
  onOpenStore,
  onOpenInspector,
}: {
  overview: WorldOverview;
  holes: HoleState[];
  onHolesChanged: (h: HoleState[]) => void;
  onOpenStore: () => void;
  onOpenInspector: () => void;
}) {
  const { slug, part } = useParams();
  const navigate = useNavigate();
  const index = STEPS.findIndex((s) => s.slug === slug);

  if (index === -1) return <Navigate to={`/step/${STEPS[0].slug}`} replace />;

  const step = STEPS[index];
  const prev = index > 0 ? STEPS[index - 1] : undefined;
  const next = index < STEPS.length - 1 ? STEPS[index + 1] : undefined;
  const PART_ALIASES: Record<string, string> = {
    tool: "a",
    tools: "a",
    response: "b",
    grounding: "b",
    trajectory: "c",
    "multi-turn": "d",
    multiturn: "d",
    handoff: "e",
    orchestration: "e",
    "end-to-end": "f",
    e2e: "f",
  };
  const normalizedPart = part ? (PART_ALIASES[part] ?? part) : undefined;
  const activePart = step.parts
    ? step.parts.some((p) => p.id === normalizedPart)
      ? normalizedPart!
      : step.parts[0].id
    : "a";

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [slug, activePart]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight" && next) navigate(`/step/${next.slug}`);
      if (e.key === "ArrowLeft" && prev) navigate(`/step/${prev.slug}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, next, prev]);

  const renderContent = () => {
    switch (step.slug) {
      case "foundation":
        return <Step1Foundation />;
      case "build":
        return (
          <Step2BuildAgent
            part={activePart}
            overview={overview}
            holes={holes}
            onHolesChanged={onHolesChanged}
          />
        );
      case "dimensions":
        return (
          <Step3Dimensions
            part={activePart}
            overview={overview}
            onHolesChanged={onHolesChanged}
          />
        );
      case "metrics":
        return (
          <Step4Metrics
            part={activePart}
            overview={overview}
            onHolesChanged={onHolesChanged}
          />
        );
      case "hill-climb":
        return (
          <Step5HillClimbing
            part={activePart}
            overview={overview}
            holes={holes}
            onHolesChanged={onHolesChanged}
          />
        );
      case "self-heal":
        return (
          <Step6SelfHealing
            part={activePart}
            overview={overview}
            onHolesChanged={onHolesChanged}
          />
        );
      case "summary":
        return <Summary />;
      default:
        return <Step1Foundation />;
    }
  };

  const partIdx = step.parts ? step.parts.findIndex((p) => p.id === activePart) : -1;
  const nextPart = step.parts && partIdx >= 0 && partIdx < step.parts.length - 1 ? step.parts[partIdx + 1] : null;
  const prevPart = step.parts && partIdx > 0 ? step.parts[partIdx - 1] : null;

  return (
    <>
      <TopNav
        activeSlug={step.slug}
        onOpenStore={onOpenStore}
        onOpenInspector={onOpenInspector}
      />

      <main className="flex flex-1 flex-col">
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8 md:py-10">
          {renderContent()}
        </div>

        {/* Exact VibeStudio bottom pill navigation */}
        <div className="flex items-center justify-center gap-4 px-6 pb-10 pt-2">
          {prevPart ? (
            <Link
              to={`/step/${step.slug}/${prevPart.id}`}
              className="rounded-full border border-hairline bg-card/50 px-6 py-3 text-sm font-semibold text-fg-muted transition-colors hover:text-fg"
            >
              ← {index + 1}{prevPart.id} · {prevPart.label}
            </Link>
          ) : prev ? (
            <Link
              to={`/step/${prev.slug}`}
              className="rounded-full border border-hairline bg-card/50 px-6 py-3 text-sm font-semibold text-fg-muted transition-colors hover:text-fg"
            >
              ← Back
            </Link>
          ) : (
            <span className="px-6 py-3 text-sm opacity-0">← Back</span>
          )}

          <span className="min-w-28 text-center font-mono text-xs text-fg-muted">
            Step {index + 1} of {STEPS.length}
          </span>

          {nextPart ? (
            <Link
              to={`/step/${step.slug}/${nextPart.id}`}
              className="group flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold uppercase tracking-widest text-white shadow-lg"
              style={{ background: step.color }}
            >
              {index + 1}{nextPart.id} · {nextPart.label}
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </Link>
          ) : next ? (
            <Link
              to={`/step/${next.slug}`}
              className="group flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold uppercase tracking-widest text-white shadow-lg"
              style={{ background: step.color }}
            >
              {step.nextLabel ?? "Next"}
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </Link>
          ) : (
            <Link
              to={`/step/${STEPS[0].slug}`}
              className="rounded-full border border-hairline bg-card/50 px-7 py-3 text-sm font-semibold transition-colors hover:text-fg"
            >
              Back to start
            </Link>
          )}
        </div>
      </main>
    </>
  );
}

function WorkbenchRoot() {
  const location = useLocation();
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

  return (
    <div className="stage-vignette relative min-h-screen bg-stage text-fg">
      <Ambience />
      <div className="relative z-10 flex min-h-screen flex-col">
        {error ? (
          <div className="mx-auto my-24 max-w-xl rounded-3xl border border-vibe-red/50 bg-card p-8 text-center">
            <h2 className="font-display text-3xl text-vibe-red">Backend Offline</h2>
            <p className="mt-2 text-lg text-fg-muted">{error}</p>
          </div>
        ) : !overview ? (
          <div className="flex flex-1 items-center justify-center gap-3 text-xl font-semibold text-fg-muted">
            <Loader2 size={28} className="animate-spin text-vibe-cyan" /> Loading EvalStudio...
          </div>
        ) : (
          <Routes location={location}>
            <Route path="/" element={<Navigate to="/step/foundation" replace />} />
            <Route path="/shop" element={<GiftshopApp overview={overview} />} />
            <Route
              path="/step/:slug"
              element={
                <StepShell
                  overview={overview}
                  holes={holes}
                  onHolesChanged={setHoles}
                  onOpenStore={() => setStoreOpen(true)}
                  onOpenInspector={() => setInspectorOpen(true)}
                />
              }
            />
            <Route
              path="/step/:slug/:part"
              element={
                <StepShell
                  overview={overview}
                  holes={holes}
                  onHolesChanged={onHolesChangedSafe(setHoles)}
                  onOpenStore={() => setStoreOpen(true)}
                  onOpenInspector={() => setInspectorOpen(true)}
                />
              }
            />
            <Route path="*" element={<Navigate to="/step/foundation" replace />} />
          </Routes>
        )}
      </div>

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

function onHolesChangedSafe(setter: React.Dispatch<React.SetStateAction<HoleState[]>>) {
  return (h: HoleState[]) => setter(h);
}

export default function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <WorkbenchRoot />
      </ErrorBoundary>
    </ThemeProvider>
  );
}
