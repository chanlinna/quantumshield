import { describe, expect, it } from "vitest";
import { LAST_STEP } from "./phases";
import { initialLive, liveReducer, type LiveAction, type LiveState } from "./liveReducer";

const run = (s: LiveState, ...actions: LiveAction[]) => actions.reduce(liveReducer, s);
const at = (step: number, playing = false): LiveState => ({ step, playing });

describe("liveReducer (Back / Play / Next)", () => {
  it("starts on step 1 and does not play by itself", () => {
    expect(initialLive).toEqual(at(0));
    expect(run(initialLive, { type: "tick" })).toEqual(initialLive);
  });

  it("Next and Back move one step, stop playing and stay within 1–6", () => {
    expect(run(at(2, true), { type: "next" })).toEqual(at(3));
    expect(run(at(2, true), { type: "back" })).toEqual(at(1));
    expect(run(at(0), { type: "back" })).toEqual(at(0));
    expect(run(at(LAST_STEP), { type: "next" })).toEqual(at(LAST_STEP));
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

  it("Pause stops playing (also used when the viewer opens the raw bytes or closes the pop-up)", () => {
    expect(run(at(2, true), { type: "togglePlay" })).toEqual(at(2));
    expect(run(at(2, true), { type: "pause" })).toEqual(at(2));
  });

  it("opening again goes back to step 1, paused", () => {
    expect(run(at(4, true), { type: "go", step: 0 })).toEqual(at(0));
  });
});
