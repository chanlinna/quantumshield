import { describe, expect, it } from "vitest";
import { atEnd, initialTheatre, theatreReducer, type TheatreState } from "./theatreReducer";

const N = 4;
const step = (s: TheatreState, a: Parameters<typeof theatreReducer>[1]) => theatreReducer(s, a, N);

describe("theatre reducer", () => {
    it("plays start, then moving, then done", () => {
        let s = step(initialTheatre, { type: "move" });
        expect(s.stage).toBe("moving");
        s = step(s, { type: "settle" });
        expect(s.stage).toBe("done");
    });

    it("Next only works once the step has settled, and starts a new run", () => {
        expect(step(initialTheatre, { type: "next" })).toBe(initialTheatre);
        const done = step(initialTheatre, { type: "settle" });
        const next = step(done, { type: "next" });
        expect(next.step).toBe(1);
        expect(next.stage).toBe("start");
        expect(next.run).toBe(done.run + 1);
    });

    it("never goes past the last step or before the first", () => {
        let s: TheatreState = { ...initialTheatre, step: N - 1, stage: "done" };
        expect(step(s, { type: "next" })).toBe(s);
        s = step(s, { type: "go", step: 99 });
        expect(s.step).toBe(N - 1);
        expect(step(initialTheatre, { type: "back" }).step).toBe(0);
    });

    it("auto-play advances and stops at the end", () => {
        let s: TheatreState = { ...initialTheatre, auto: true, stage: "done" };
        s = step(s, { type: "autoTick" });
        expect(s.step).toBe(1);
        s = { ...s, step: N - 1, stage: "done" };
        expect(atEnd(s, N)).toBe(true);
        expect(step(s, { type: "autoTick" }).auto).toBe(false);
    });

    it("replay restarts from step 1", () => {
        const s = step({ ...initialTheatre, step: 3, stage: "done" }, { type: "replay", auto: true });
        expect(s).toMatchObject({ step: 0, stage: "start", auto: true });
    });
});
