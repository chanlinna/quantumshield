import { describe, expect, it } from "vitest";
import { LAST_STEP } from "./phases";
import { initialLive, liveReducer, type LiveAction, type LiveState } from "./liveReducer";

const run = (s: LiveState, ...actions: LiveAction[]) => actions.reduce(liveReducer, s);
const at = (step: number, playing = false): LiveState => ({ step, playing, finished: false });

describe("liveReducer (Back / Play / Next / Skip)", () => {
  it("starts on step 1 and does not play by itself", () => {
    expect(initialLive).toEqual({ step: 0, playing: false, finished: false });
    expect(run(initialLive, { type: "tick" })).toEqual(initialLive);
  });

  it("Next and Back move one step and stop playing", () => {
    expect(run(at(2, true), { type: "next" })).toEqual(at(3));
    expect(run(at(2, true), { type: "back" })).toEqual(at(1));
    expect(run(at(0), { type: "back" })).toEqual(at(0));
  });

  it("Next on the last step shows the results", () => {
    expect(run(at(LAST_STEP), { type: "next" }).finished).toBe(true);
  });

  it("Play advances on each tick and stops on the last step", () => {
    let s = run(initialLive, { type: "togglePlay" });
    expect(s.playing).toBe(true);
    for (let i = 0; i < LAST_STEP; i++) s = run(s, { type: "tick" });
    expect(s).toEqual(at(LAST_STEP));
    expect(run(s, { type: "tick" })).toEqual(s);
  });

  it("Play on the last step replays from step 1", () => {
    expect(run(at(LAST_STEP), { type: "togglePlay" })).toEqual(at(0, true));
  });

  it("Pause stops playing (also used when the viewer opens the raw bytes)", () => {
    expect(run(at(2, true), { type: "togglePlay" })).toEqual(at(2));
    expect(run(at(2, true), { type: "pause" })).toEqual(at(2));
  });

  it("Skip finishes; Watch again goes back to step 1", () => {
    const done = run(at(3, true), { type: "skip" });
    expect(done).toMatchObject({ finished: true, playing: false });
    expect(run(done, { type: "go", step: 0 })).toEqual(at(0));
  });
});
