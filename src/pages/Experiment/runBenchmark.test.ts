import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_MESSAGE_BYTES, runExperiments } from "../../benchmark/runExperiments";
import type { MethodResult } from "../../shared/types";
import { extractTimings, runBenchmark, withTimings } from "./runBenchmark";

vi.mock("../../benchmark/runExperiments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../benchmark/runExperiments")>();
  return { ...actual, runExperiments: vi.fn(actual.runExperiments) };
});

afterEach(() => vi.mocked(runExperiments).mockReset());

const t = (median: number) => ({ median, min: median - 1, max: median + 1 });

function fakeResult(method: MethodResult["method"], timings: Record<string, unknown>, totalUs: number): MethodResult {
  return {
    method,
    correct: { secretsMatch: true, tagValid: true, plaintextMatches: true },
    transmitted: [],
    timings: timings as MethodResult["timings"],
    totalUs,
    totalBytes: 0,
  };
}

describe("runBenchmark", () => {
  it("reports 'waiting' when the runner is still the TODO placeholder", async () => {
    // runExperiments is implemented now (Role 1, #8); simulate the old placeholder.
    vi.mocked(runExperiments).mockRejectedValue(new Error("TODO"));
    expect(await runBenchmark()).toEqual({ status: "waiting" });
  });

  it("returns per-method timings from the runner", async () => {
    vi.mocked(runExperiments).mockResolvedValue([
      fakeResult("ML-KEM-512", { keygen: t(10), encaps: t(12) }, 50),
      fakeResult("ML-KEM-768", { keygen: t(20) }, 80),
      fakeResult("X25519", { keygen: t(30), kex: t(40) }, 90),
    ]);

    const outcome = await runBenchmark();

    expect(outcome.status).toBe("done");
    if (outcome.status !== "done") return;
    expect(outcome.problems).toEqual([]);
    expect(outcome.byMethod["X25519"]).toEqual({ timings: { keygen: t(30), kex: t(40) }, totalUs: 90 });
  });

  it("passes the message size and progress callback to the runner and reports the size", async () => {
    vi.mocked(runExperiments).mockResolvedValue([fakeResult("X25519", { kex: t(5) }, 9)]);
    const onProgress = vi.fn();

    const outcome = await runBenchmark({ messageBytes: 42, onProgress });

    expect(runExperiments).toHaveBeenCalledWith({ messageBytes: 42, onProgress });
    expect(outcome).toMatchObject({ status: "done", messageBytes: 42 });
  });

  it("passes a 0-byte size through (an empty Send), not the default", async () => {
    vi.mocked(runExperiments).mockResolvedValue([fakeResult("X25519", { kex: t(5) }, 9)]);

    const outcome = await runBenchmark({ messageBytes: 0 });

    expect(runExperiments).toHaveBeenCalledWith({ messageBytes: 0, onProgress: undefined });
    expect(outcome).toMatchObject({ status: "done", messageBytes: 0 });
  });

  it("uses the runner's default message size when none is given", async () => {
    vi.mocked(runExperiments).mockResolvedValue([fakeResult("X25519", { kex: t(5) }, 9)]);

    const outcome = await runBenchmark();

    expect(runExperiments).toHaveBeenCalledWith({ messageBytes: DEFAULT_MESSAGE_BYTES, onProgress: undefined });
    expect(outcome).toMatchObject({ status: "done", messageBytes: DEFAULT_MESSAGE_BYTES });
  });

  it("reports an error, not 'waiting', for any other runner failure", async () => {
    vi.mocked(runExperiments).mockRejectedValue(new Error("harness crashed"));

    expect(await runBenchmark()).toEqual({ status: "error", message: "harness crashed" });
  });

  it("reports an error when no method has usable timings", async () => {
    vi.mocked(runExperiments).mockResolvedValue([]);

    const outcome = await runBenchmark();

    expect(outcome.status).toBe("error");
  });
});

describe("extractTimings", () => {
  it("keeps good methods and reports missing ones", () => {
    const { byMethod, problems } = extractTimings([fakeResult("X25519", { kex: t(5) }, 9)]);

    expect(Object.keys(byMethod)).toEqual(["X25519"]);
    expect(problems).toEqual(["ML-KEM-512: no benchmark result.", "ML-KEM-768: no benchmark result."]);
  });

  it("drops malformed timings and says so", () => {
    const { byMethod, problems } = extractTimings([
      fakeResult("X25519", { kex: t(5), hkdf: { median: "fast" }, decrypt: { median: -1, min: 0, max: 1 } }, 9),
    ]);

    expect(byMethod["X25519"]?.timings).toEqual({ kex: t(5) });
    expect(problems).toContain("X25519: ignored malformed timings for hkdf, decrypt.");
  });

  it("treats a missing or zero total as unknown, never as 0 µs", () => {
    const { byMethod } = extractTimings([fakeResult("X25519", { kex: t(5) }, 0)]);

    expect(byMethod["X25519"]?.totalUs).toBeNull();
  });

  it("rejects output that is not a list", () => {
    expect(extractTimings({}).problems).toEqual(["The benchmark did not return a list of results."]);
  });
});

describe("withTimings", () => {
  const send = { ...fakeResult("X25519", {}, 0), totalBytes: 88 };

  it("adds timings without changing correctness or sizes", () => {
    const merged = withTimings(send, { X25519: { timings: { kex: t(5) }, totalUs: 9 } });

    expect(merged.timings).toEqual({ kex: t(5) });
    expect(merged.totalUs).toBe(9);
    expect(merged.correct).toEqual(send.correct);
    expect(merged.totalBytes).toBe(88);
  });

  it("leaves the result unchanged when that method has no timings", () => {
    expect(withTimings(send, {})).toBe(send);
  });
});
