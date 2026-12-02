import { describe, expect, it } from "vitest";
import { LAST_PHASE } from "./phases";
import { atEnd, initialLive, liveReducer, type LiveAction, type LiveState } from "./liveReducer";

const run = (s: LiveState, ...actions: LiveAction[]) => actions.reduce(liveReducer, s);
const settled = (phase: number): LiveState => ({ ...initialLive, phase, stage: "done" });

describe("liveReducer (the Next / Back / Auto-play / Skip buttons)", () => {
  it("starts at phase 1, not playing", () => {
    expect(initialLive).toMatchObject({ phase: 0, stage: "start", auto: false, finished: false });
  });

  it("every Next, Back and Replay starts a new run (so the timers restart)", () => {
    const afterNext = run(settled(0), { type: "next" });
    const afterBack = run(afterNext, { type: "back" });
    const afterGo = run(afterBack, { type: "go", phase: 0 });
    expect(afterNext.run).toBe(settled(0).run + 1);
    expect(afterBack.run).toBe(afterNext.run + 1);
    expect(afterGo.run).toBe(afterBack.run + 1);
  });

  it("moving and settling do not start a new run", () => {
    expect(run(initialLive, { type: "move" }, { type: "settle" }).run).toBe(initialLive.run);
  });

  it("a phase animates start → moving → done", () => {
    const s = run(initialLive, { type: "move" }, { type: "settle" });
    expect(s.stage).toBe("done");
  });

  it("Next is ignored while the phase is still animating", () => {
    expect(run(initialLive, { type: "next" }).phase).toBe(0);
    expect(run(initialLive, { type: "move" }, { type: "next" }).phase).toBe(0);
  });

  it("Next goes to the following phase once settled", () => {
    const s = run(settled(0), { type: "next" });
    expect(s.phase).toBe(1);
    expect(s.stage).toBe("start");
  });

  it("Next on the last phase finishes and stops Auto-play", () => {
    const s = run({ ...settled(LAST_PHASE), auto: true }, { type: "next" });
    expect(s.finished).toBe(true);
    expect(s.auto).toBe(false);
  });

  it("can step through all 6 phases with Next", () => {
    let s = initialLive;
    const seen: number[] = [];
    while (!s.finished) {
      seen.push(s.phase);
      s = run(s, { type: "move" }, { type: "settle" }, { type: "next" });
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("Back goes to the previous phase and replays it", () => {
    const s = run(settled(3), { type: "back" });
    expect(s.phase).toBe(2);
    expect(s.stage).toBe("start");
  });

  it("Back stops at phase 1", () => {
    expect(run(initialLive, { type: "back" }).phase).toBe(0);
  });

  it("Auto-play toggles on and off", () => {
    const on = run(initialLive, { type: "toggleAuto" });
    expect(on.auto).toBe(true);
    expect(run(on, { type: "toggleAuto" }).auto).toBe(false);
  });

  it("Auto-play moves to the next phase once a phase has settled", () => {
    const s = run({ ...settled(2), auto: true }, { type: "autoTick" });
    expect(s).toMatchObject({ phase: 3, stage: "start", auto: true });
  });

  it("Auto-play does nothing while a phase is still animating or when off", () => {
    expect(run({ ...initialLive, auto: true }, { type: "autoTick" }).phase).toBe(0);
    expect(run(settled(2), { type: "autoTick" }).phase).toBe(2);
  });

  it("Auto-play stops on phase 6 instead of finishing", () => {
    const s = run({ ...settled(LAST_PHASE), auto: true }, { type: "autoTick" });
    expect(s).toMatchObject({ phase: LAST_PHASE, stage: "done", auto: false, finished: false });
    expect(atEnd(s)).toBe(true);
  });

  it("Auto-play runs 1 → 6 and stops there", () => {
    let s: LiveState = { ...initialLive, auto: true };
    const seen: number[] = [];
    for (let i = 0; i < 20 && s.auto; i++) {
      if (!seen.includes(s.phase)) seen.push(s.phase);
      s = run(s, { type: "move" }, { type: "settle" }, { type: "autoTick" });
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
    expect(s).toMatchObject({ phase: LAST_PHASE, auto: false, finished: false });
  });

  it("Replay auto-play restarts from phase 1 with auto-play on", () => {
    const s = run({ ...settled(LAST_PHASE) }, { type: "replayAuto" });
    expect(s).toMatchObject({ phase: 0, stage: "start", auto: true, finished: false });
  });

  it("Skip finishes from any phase", () => {
    const s = run({ ...settled(2), auto: true }, { type: "skip" });
    expect(s.finished).toBe(true);
    expect(s.auto).toBe(false);
  });

  it("Replay (go to phase 1) restarts after finishing", () => {
    const s = run({ ...settled(LAST_PHASE), finished: true }, { type: "go", phase: 0 });
    expect(s).toMatchObject({ phase: 0, stage: "start", finished: false });
  });

  it("go clamps out-of-range phases", () => {
    expect(run(initialLive, { type: "go", phase: 99 }).phase).toBe(LAST_PHASE);
    expect(run(initialLive, { type: "go", phase: -3 }).phase).toBe(0);
  });
});
