import { describe, expect, it } from "vitest";
import { EXPECTED_SIZES, METHODS } from "../shared/constants";
import {
  MESSAGE_SIZES,
  OPERATIONS,
  environment,
  makeMessage,
  runDataset,
  runExperiments,
  stability,
  toCsv,
  totalUsFor,
  type DatasetRow,
} from "./runExperiments";

/** Tiny settings so tests run in seconds; the real dataset uses 30 × 100 with 5 warm-ups. */
const QUICK = { runs: 2, batch: 1, warmup: 0 };

describe("makeMessage", () => {
  it.each(MESSAGE_SIZES)("makes a message of exactly %i bytes", (bytes) => {
    expect(new TextEncoder().encode(makeMessage(bytes)).length).toBe(bytes);
  });
});

describe("runExperiments (the 'Run benchmark' button)", () => {
  it("returns one result per method, with every step timed", async () => {
    const results = await runExperiments({ settings: QUICK });
    expect(results.map((r) => r.method)).toEqual([...METHODS]);
    results.forEach((r) => {
      expect(Object.keys(r.timings)).toEqual([...OPERATIONS[r.method]]);
      Object.values(r.timings).forEach((t) => {
        expect(t.median).toBeGreaterThan(0);
        expect(t.min).toBeLessThanOrEqual(t.median);
        expect(t.median).toBeLessThanOrEqual(t.max);
      });
      expect(r.totalUs).toBeGreaterThan(0);
    });
  });

  it("each result also carries a real, correct exchange", async () => {
    (await runExperiments({ settings: QUICK })).forEach((r) => {
      expect(r.correct).toEqual({ secretsMatch: true, tagValid: true, plaintextMatches: true });
      expect(r.transmitted.length).toBeGreaterThan(0);
    });
  });

  it("reports progress up to done", async () => {
    const seen: number[] = [];
    await runExperiments({ settings: QUICK, onProgress: (p) => seen.push(p.done) });
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBe(METHODS.reduce((a, m) => a + OPERATIONS[m].length, 0));
  });
});

describe("totalUsFor", () => {
  const t = (median: number) => ({ median, min: median, max: median });
  const channel = { hkdf: t(10), encrypt: t(20), decrypt: t(30) };

  it("ML-KEM: keygen + encaps + decaps + HKDF on both sides + encrypt + decrypt", () => {
    const timings = { keygen: t(100), encaps: t(200), decaps: t(300), ...channel };
    expect(totalUsFor("ML-KEM-768", timings)).toBe(100 + 200 + 300 + 2 * 10 + 20 + 30);
  });

  it("X25519: keygen and key agreement on both sides", () => {
    const timings = { keygen: t(100), kex: t(200), ...channel };
    expect(totalUsFor("X25519", timings)).toBe(2 * 100 + 2 * 200 + 2 * 10 + 20 + 30);
  });
});

describe("runDataset (issue #8)", () => {
  it("CSV complete: every method × step × message size has a row", async () => {
    const data = await runDataset({ settings: QUICK });
    const perSize = METHODS.reduce((a, m) => a + OPERATIONS[m].length, 0);
    expect(data.timings).toHaveLength(perSize * MESSAGE_SIZES.length);
    for (const size of MESSAGE_SIZES) {
      for (const method of METHODS) {
        for (const op of OPERATIONS[method]) {
          expect(data.timings.some((r) => r.method === method && r.operation === op && r.messageBytes === size)).toBe(true);
        }
      }
    }
  });

  it("byte sizes match the standards (FIPS 203 / RFC 7748)", async () => {
    const data = await runDataset({ settings: QUICK, sizes: [20] });
    data.sizes.forEach((s) => {
      expect(s.matchesStandard).toBe(true);
      const keysSent = s.method === "X25519" ? 2 : 1;
      expect(s.publicKeyBytes).toBe(EXPECTED_SIZES[s.method].pk * keysSent);
      expect(s.sealedMessageBytes).toBe(12 + 20 + 16);
    });
  });
});

describe("stability ('medians stable')", () => {
  const row = (operation: string, messageBytes: number, median: number): DatasetRow => ({
    method: "ML-KEM-768",
    operation,
    messageBytes,
    median,
    min: median,
    max: median,
  });

  it("compares message-independent steps across message sizes", () => {
    const s = stability([row("keygen", 20, 100), row("keygen", 200, 104), row("keygen", 1000, 102)]);
    expect(s.worst.step).toBe("ML-KEM-768 keygen");
    expect(s.worst.spreadPct).toBeCloseTo(4, 5);
    expect(s.stable).toBe(true);
  });

  it("flags a spread above 10%", () => {
    expect(stability([row("keygen", 20, 100), row("keygen", 200, 125)]).stable).toBe(false);
  });

  it("ignores encrypt/decrypt, which are expected to grow with message size", () => {
    expect(stability([row("encrypt", 20, 10), row("encrypt", 1000, 40)]).spreads).toHaveLength(0);
  });

  it("only key-exchange steps decide 'stable'; HKDF is reported separately", () => {
    const s = stability([row("keygen", 20, 100), row("keygen", 200, 103), row("hkdf", 20, 100), row("hkdf", 200, 120)]);
    expect(s.stable).toBe(true);
    expect(s.worst.step).toBe("ML-KEM-768 keygen");
    expect(s.worstChannel.step).toBe("ML-KEM-768 hkdf");
    expect(s.worstChannel.spreadPct).toBeCloseTo(20, 5);
  });
});

describe("toCsv", () => {
  it("has machine details, the method, and both tables", async () => {
    const data = await runDataset({ settings: QUICK, sizes: [20] });
    const csv = toCsv(data, environment({ machine: "Test CPU, 8 GB" }));
    const lines = csv.trim().split("\n");

    expect(csv).toContain("# machine: Test CPU, 8 GB");
    expect(csv).toContain("# userAgent: ");
    expect(csv).toContain("warm-up rounds discarded");
    expect(lines).toContain("method,operation,message_bytes,median_us,min_us,max_us,runs,batch");
    expect(lines.filter((l) => /^(ML-KEM|X25519)/.test(l))).toHaveLength(data.timings.length + data.sizes.length);
  });

  it("quotes cells that contain commas", () => {
    const csv = toCsv({ settings: QUICK, timings: [], sizes: [] }, { machine: "a, b" });
    expect(csv).toContain("# machine: a, b");
  });
});
