import { LAST_STEP } from "./phases";

export type LiveState = {
  step: number;
  playing: boolean;
};

export type LiveAction =
  | { type: "go"; step: number }
  | { type: "next" }
  | { type: "back" }
  | { type: "togglePlay" }
  | { type: "tick" }
  | { type: "pause" };

export const initialLive: LiveState = { step: 0, playing: false };

export const STEP_MS = 3400;

const clamp = (n: number) => Math.min(Math.max(n, 0), LAST_STEP);

export function liveReducer(s: LiveState, a: LiveAction): LiveState {
  switch (a.type) {
    case "go":
      return { step: clamp(a.step), playing: false };
    case "next":
      return { step: clamp(s.step + 1), playing: false };
    case "back":
      return { step: clamp(s.step - 1), playing: false };
    case "togglePlay":
      if (s.playing) return { ...s, playing: false };
      return { step: s.step === LAST_STEP ? 0 : s.step, playing: true };
    case "tick":
      if (!s.playing) return s;
      return { step: clamp(s.step + 1), playing: s.step + 1 < LAST_STEP };
    case "pause":
      return s.playing ? { ...s, playing: false } : s;
  }
}
