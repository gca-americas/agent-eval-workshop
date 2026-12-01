import type { ClimbStageStats } from "../lib/types";

const STAGES = [
  { key: "day_one", short: "Day One", lever: "Blind" },
  { key: "cycle1_profile", short: "Cycle 1", lever: "+ Context" },
  { key: "cycle2_details_and_filters", short: "Cycle 2", lever: "+ Tools" },
  { key: "cycle3_gift_history", short: "Cycle 3", lever: "+ Memory" },
];

export function ClimbChart({
  train,
  holdout,
  showHoldout = true,
  highlightStage,
}: {
  train: Record<string, ClimbStageStats>;
  holdout?: Record<string, ClimbStageStats>;
  showHoldout?: boolean;
  highlightStage?: string;
}) {
  const W = 720;
  const H = 290;
  const PAD_L = 56;
  const PAD_R = 44;
  const PAD_T = 30;
  const PAD_B = 64;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const xOf = (i: number) => PAD_L + (innerW * i) / (STAGES.length - 1);
  const yOf = (val: number) => PAD_T + innerH * (1 - val / 8);

  const trainPts = STAGES.map((s, i) => ({
    ...s,
    x: xOf(i),
    val: train[s.key]?.mean_kept ?? 0,
    runs: train[s.key]?.kept_per_run ?? [],
  }));

  const holdoutPts = holdout
    ? STAGES.map((s, i) => ({
        ...s,
        x: xOf(i),
        val: holdout[s.key]?.mean_kept ?? 0,
        runs: holdout[s.key]?.kept_per_run ?? [],
      }))
    : [];

  const pathD = (pts: Array<{ x: number; val: number }>) =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${yOf(p.val)}`).join(" ");

  return (
    <div className="rounded-3xl border border-hairline bg-card p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-extrabold">Measured 3-Run Climb (Gifts Kept / 8)</h3>
        <div className="flex items-center gap-5 text-sm font-bold">
          <span className="inline-flex items-center gap-2 text-kept">
            <span className="h-3.5 w-3.5 rounded-full bg-kept" /> Study Group (train8)
          </span>
          {showHoldout && holdout && (
            <span className="inline-flex items-center gap-2 text-violet">
              <span className="h-3.5 w-3.5 rounded-full bg-violet" /> Surprise Guests (holdout8)
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible">
        {/* Horizontal grid */}
        {[0, 2, 4, 6, 8].map((tick) => {
          const y = yOf(tick);
          return (
            <g key={tick}>
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={y}
                y2={y}
                stroke="var(--hairline)"
                strokeDasharray={tick === 8 ? undefined : "5 5"}
              />
              <text x={PAD_L - 14} y={y + 5} textAnchor="end" fill="var(--fg-muted)" fontSize="14" fontWeight="700">
                {tick}/8
              </text>
            </g>
          );
        })}

        {/* Holdout line */}
        {showHoldout && holdoutPts.length > 0 && (
          <>
            <path d={pathD(holdoutPts)} fill="none" stroke="var(--violet)" strokeWidth="4" strokeDasharray="8 6" opacity="0.85" />
            {holdoutPts.map((p) => (
              <g key={`h-${p.key}`}>
                <circle cx={p.x} cy={yOf(p.val)} r={7} fill="var(--card)" stroke="var(--violet)" strokeWidth="3.5" />
                <text x={p.x} y={yOf(p.val) + 24} textAnchor="middle" fill="var(--violet)" fontSize="13" fontWeight="800">
                  {p.val.toFixed(1)}
                </text>
              </g>
            ))}
          </>
        )}

        {/* Train line */}
        <path d={pathD(trainPts)} fill="none" stroke="var(--kept)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />

        {trainPts.map((p) => {
          const active = highlightStage === p.key;
          return (
            <g key={p.key}>
              {active && (
                <circle cx={p.x} cy={yOf(p.val)} r={18} fill="var(--kept)" opacity="0.2" />
              )}
              <circle
                cx={p.x}
                cy={yOf(p.val)}
                r={active ? 10 : 8}
                fill="var(--kept)"
                stroke="var(--card)"
                strokeWidth="3"
              />
              <text
                x={p.x}
                y={yOf(p.val) - 16}
                textAnchor="middle"
                fill="var(--fg)"
                fontSize="16"
                fontWeight="900"
              >
                {p.val.toFixed(1)}
              </text>
              <text x={p.x} y={H - 30} textAnchor="middle" fill="var(--fg)" fontSize="15" fontWeight="800">
                {p.short}
              </text>
              <text x={p.x} y={H - 10} textAnchor="middle" fill="var(--sky)" fontSize="13" fontWeight="700">
                {p.lever}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
