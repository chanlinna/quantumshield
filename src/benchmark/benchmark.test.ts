import { afterEach, describe, expect, it, vi } from "vitest";
import { mlkemKeygen } from "../crypto/mlkem/mlkem";
import {
  benchmark,
  benchmarkAsync,
  benchmarkSamples,
  benchmarkSamplesYielding,
  consumed,
  median,
  summarize,
  yieldToBrowser,
} from "./benchmark";

/** Fake clock: each op call advances time by a chosen number of microseconds. */
function fakeClock() {
  let nowMs = 0;
  vi.spyOn(performance, "now").mockImplementation(() => nowMs);
  return { advanceUs: (us: number) => (nowMs += us / 1000) };
}

afterEach(() => vi.restoreAllMocks());

describe("median / summarize", () => {
  it("odd count takes the middle value", () => {
    expect(median([5, 1, 3])).toBe(3);
  });

  it("even count averages the two middle values", () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it("does not reorder the input", () => {
    const values = [3, 1, 2];
    median(values);
    expect(values).toEqual([3, 1, 2]);
  });

  it("summarize returns median, min and max", () => {
    expect(summarize([10, 30, 20])).toEqual({ median: 20, min: 10, max: 30 });
  });
});

describe("benchmark", () => {
  it("calls op (warmup + runs) × batch times", () => {
    const op = vi.fn();
    benchmark(op, 30, 100, 5);
    expect(op).toHaveBeenCalledTimes((5 + 30) * 100);
  });

  it("reports per-call time in microseconds", () => {
    const clock = fakeClock();
    const timing = benchmark(() => clock.advanceUs(2), 30, 100, 5);

    expect(timing.median).toBeCloseTo(2, 6);
    expect(timing.min).toBeCloseTo(2, 6);
    expect(timing.max).toBeCloseTo(2, 6);
  });

  it("discards warm-up rounds", () => {
    const clock = fakeClock();
    let calls = 0;
    const slowFirstRound = () => clock.advanceUs(++calls <= 10 ? 1000 : 5);

    const samples = benchmarkSamples(slowFirstRound, 3, 10, 1);

    expect(samples).toHaveLength(3);
    samples.forEach((s) => expect(s).toBeCloseTo(5, 6));
  });

  it("median ignores a single slow outlier sample", () => {
    const clock = fakeClock();
    let calls = 0;
    const op = () => clock.advanceUs(++calls <= 10 ? 500 : 5);

    const timing = benchmark(op, 5, 10, 0);

    expect(timing.median).toBeCloseTo(5, 6);
    expect(timing.min).toBeCloseTo(5, 6);
    expect(timing.max).toBeCloseTo(500, 6);
  });

  it("keeps op results so the work cannot be optimised away", () => {
    benchmark(() => "result", 1, 1, 0);
    expect(consumed()).toBe("result");
  });

  it("rejects invalid arguments", () => {
    expect(() => benchmark(() => 0, 0)).toThrow();
    expect(() => benchmark(() => 0, 30, 0)).toThrow();
    expect(() => benchmark(() => 0, 30, 100, -1)).toThrow();
    expect(() => benchmark(() => 0, 1.5)).toThrow();
  });

  it("works on a real operation (ML-KEM-768 keygen)", () => {
    const timing = benchmark(() => mlkemKeygen("ML-KEM-768"), 5, 5, 1);

    expect(timing.min).toBeGreaterThan(0);
    expect(timing.min).toBeLessThanOrEqual(timing.median);
    expect(timing.median).toBeLessThanOrEqual(timing.max);
  });
});

describe("benchmarkAsync", () => {
  it("awaits each call before timing the next", async () => {
    const clock = fakeClock();
    const op = async () => {
      await Promise.resolve();
      clock.advanceUs(7);
    };

    const timing = await benchmarkAsync(op, 10, 10, 2);

    expect(timing.median).toBeCloseTo(7, 6);
  });
});

describe("benchmarkSamplesYielding", () => {
  it("takes the same number of samples and calls as benchmarkSamples", async () => {
    let calls = 0;
    const samples = await benchmarkSamplesYielding(() => calls++, 4, 10, 2);
    expect(samples).toHaveLength(4);
    expect(calls).toBe((4 + 2) * 10);
    expect(samples.every((s) => s >= 0)).toBe(true);
  });

  it("lets other work run between batches", async () => {
    let otherRan = false;
    const done = benchmarkSamplesYielding(() => 0, 3, 1, 0);
    void yieldToBrowser().then(() => (otherRan = true));
    await done;
    expect(otherRan).toBe(true);
  });
});
