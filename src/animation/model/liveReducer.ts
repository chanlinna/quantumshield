import { LAST_PHASE } from "./phases";

/** start = objects at their starting spots; moving = sliding; done = settled, numbers shown. */
export type AnimStage = "start" | "moving" | "done";

export type LiveState = {
  phase: number;
  stage: AnimStage;
  auto: boolean;
  finished: boolean;
  /** Goes up by one every time a phase starts playing; the component restarts its timers on each new run. */
  run: number;
};

export type LiveAction =
  | { type: "go"; phase: number }
  | { type: "move" }
  | { type: "settle" }
  | { type: "next" }
  | { type: "back" }
  | { type: "toggleAuto" }
  | { type: "autoTick" }
  | { type: "replayAuto" }
  | { type: "skip" };

/** The last phase has finished playing: auto-play stops here and offers a replay. */
export const atEnd = (s: LiveState): boolean => s.phase === LAST_PHASE && s.stage === "done";

export const initialLive: LiveState = { phase: 0, stage: "start", auto: false, finished: false, run: 0 };

/** How long one phase animates, and the pause between phases in Auto-play. */
export const PHASE_MS = 2100;
export const AUTO_GAP_MS = 900;

export function liveReducer(s: LiveState, a: LiveAction): LiveState {
  switch (a.type) {
    case "go":
      return { ...s, phase: Math.min(Math.max(a.phase, 0), LAST_PHASE), stage: "start", finished: false, run: s.run + 1 };
    case "move":
      return s.stage === "start" ? { ...s, stage: "moving" } : s;
    case "settle":
      return { ...s, stage: "done" };
    case "next":
      if (s.stage !== "done" || s.finished) return s;
      return s.phase < LAST_PHASE
        ? { ...s, phase: s.phase + 1, stage: "start", run: s.run + 1 }
        : { ...s, finished: true, auto: false };
    case "back":
      return { ...s, phase: Math.max(0, s.phase - 1), stage: "start", finished: false, run: s.run + 1 };
    case "toggleAuto":
      return { ...s, auto: !s.auto };
    case "autoTick":
      // Auto-play moves to the next phase, but stops on phase 6 instead of finishing.
      if (!s.auto || s.stage !== "done" || s.finished) return s;
      return atEnd(s) ? { ...s, auto: false } : { ...s, phase: s.phase + 1, stage: "start", run: s.run + 1 };
    case "replayAuto":
      return { ...s, phase: 0, stage: "start", auto: true, finished: false, run: s.run + 1 };
    case "skip":
      return { ...s, finished: true, auto: false };
  }
}
