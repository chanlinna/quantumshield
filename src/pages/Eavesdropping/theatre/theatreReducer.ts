export type Stage = "start" | "moving" | "done";

export type TheatreState = {
    step: number;
    stage: Stage;
    auto: boolean;
    run: number;
};

export type TheatreAction =
    | { type: "go"; step: number }
    | { type: "move" }
    | { type: "settle" }
    | { type: "next" }
    | { type: "back" }
    | { type: "toggleAuto" }
    | { type: "autoTick" }
    | { type: "replay"; auto?: boolean };

export const initialTheatre: TheatreState = { step: 0, stage: "start", auto: false, run: 0 };

export const STEP_MS = 1800;
export const AUTO_GAP_MS = 800;

export const atEnd = (s: TheatreState, count: number): boolean => s.step === count - 1 && s.stage === "done";

export function theatreReducer(s: TheatreState, a: TheatreAction, count: number): TheatreState {
    const last = Math.max(0, count - 1);
    switch (a.type) {
        case "go":
            return { ...s, step: Math.min(Math.max(a.step, 0), last), stage: "start", run: s.run + 1 };
        case "move":
            return s.stage === "start" ? { ...s, stage: "moving" } : s;
        case "settle":
            return { ...s, stage: "done" };
        case "next":
            if (s.stage !== "done" || s.step >= last) return s;
            return { ...s, step: s.step + 1, stage: "start", run: s.run + 1 };
        case "back":
            return { ...s, step: Math.max(0, s.step - 1), stage: "start", run: s.run + 1 };
        case "toggleAuto":
            return { ...s, auto: !s.auto };
        case "autoTick":
            if (!s.auto || s.stage !== "done") return s;
            return s.step >= last ? { ...s, auto: false } : { ...s, step: s.step + 1, stage: "start", run: s.run + 1 };
        case "replay":
            return { step: 0, stage: "start", auto: a.auto ?? false, run: s.run + 1 };
    }
}
