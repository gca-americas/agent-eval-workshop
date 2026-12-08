import { useSyncExternalStore } from "react";

/**
 * Live or recorded. In recorded mode every Run button shows a saved run and the model is not called.
 * Requests carry the mode in a header; the server also falls back to the recorded run on its own
 * when a live run fails.
 */
export type RunMode = "live" | "recorded";

const KEY = "hr-run-mode";
const listeners = new Set<() => void>();

function read(): RunMode {
  try {
    return localStorage.getItem(KEY) === "recorded" ? "recorded" : "live";
  } catch {
    return "live";
  }
}

let mode: RunMode = read();
let chosen = (() => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
})();

export function getRunMode(): RunMode {
  return mode;
}

/** `byUser` false: a default the page picked (setup problem), which a later choice by the user overrides. */
export function setRunMode(next: RunMode, byUser = true): void {
  if (!byUser && chosen) return;
  mode = next;
  if (byUser) {
    chosen = true;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode: the choice lasts until reload */
    }
  }
  listeners.forEach((l) => l());
}

export function useRunMode(): RunMode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getRunMode
  );
}

export function modeHeaders(): Record<string, string> {
  return mode === "recorded" ? { "X-Run-Mode": "recorded" } : {};
}

/** What a response carries when it is a recorded run. */
export interface Recorded {
  recorded?: boolean;
  recorded_reason?: string;
  recorded_at?: string;
}
