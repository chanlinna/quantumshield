import { describe, expect, it } from "vitest";
import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import type { MethodResult } from "../../shared/types";
import { formatBytes, formatUs, oneLineAnswer } from "./comparison";
import { buildSteps } from "./steps";

async function realResults(message = "Hello Alice!"): Promise<MethodResult[]> {
  return Promise.all(METHODS.map((m) => runExchange(m, message)));
}

describe("oneLineAnswer", () => {
  it("is empty before anything was sent", () => {
    expect(oneLineAnswer([], [], {})).toBeNull();
  });

  it("uses real sizes and says speed is not compared without timings", async () => {
    const results = await realResults();
    const answer = oneLineAnswer(results, [], {});

    const smallest = [...results].sort((a, b) => a.totalBytes - b.totalBytes)[0];
    expect(answer).toContain("All 3 methods worked");
    expect(answer).toContain(`${smallest.method} sends the least data (${formatBytes(smallest.totalBytes)})`);
    expect(answer).toContain("Speed is not compared yet");
  });

  it("names failed methods", async () => {
    const results = (await realResults()).filter((r) => r.method !== "ML-KEM-512");

    expect(oneLineAnswer(results, ["ML-KEM-512"], {})).toContain("ML-KEM-768 and X25519 worked; ML-KEM-512 did not.");
  });

  it("names the fastest method only from benchmark totals", async () => {
    const results = await realResults();
    const answer = oneLineAnswer(results, [], {
      "ML-KEM-512": { timings: {}, totalUs: 30 },
      X25519: { timings: {}, totalUs: 20 },
    });

    expect(answer).toContain(`X25519 had the lowest total time in the benchmark (${formatUs(20)})`);
  });
});

describe("buildSteps", () => {
  it.each(METHODS)("%s: lists every transmitted item once, Bob -> Alice ends with decryption", async (method) => {
    const result = await runExchange(method, "Hi");
    const steps = buildSteps(result);
    const sentLabels = steps.flatMap((s) => s.sent.map((item) => item.label)).sort();

    expect(sentLabels).toEqual(result.transmitted.map((t) => t.label).sort());
    expect(steps[steps.length - 1]).toMatchObject({ who: "Alice", check: { ok: true } });
    expect(steps.filter((s) => s.check).every((s) => s.check?.ok)).toBe(true);
  });
});
