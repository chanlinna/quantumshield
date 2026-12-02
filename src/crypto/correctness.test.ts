import { afterEach, describe, expect, it, vi } from "vitest";
import { METHODS } from "../shared/constants";
import {
  RUNS_PER_METHOD,
  runCorrectnessExperiment,
  type CorrectnessProgress,
} from "./correctness";
import { runExchangeWithTamperCheck } from "./exchange";
import { decrypt } from "./channel/channel";

vi.mock("./channel/channel", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./channel/channel")>();
  return { ...actual, decrypt: vi.fn(actual.decrypt) };
});

afterEach(() => vi.mocked(decrypt).mockReset());

describe("runCorrectnessExperiment (real crypto)", () => {
  it("runs 100 checked exchanges per method and counts the real outcomes", async () => {
    const progress: CorrectnessProgress[] = [];

    const summary = await runCorrectnessExperiment("Hello Alice!", (p) => progress.push(p));

    expect(summary.map((s) => s.method)).toEqual([...METHODS]);
    for (const s of summary) {
      expect(s.runs).toBe(RUNS_PER_METHOD);
      expect(s.secretsMatched).toBe(100);
      expect(s.tagsValid).toBe(100);
      expect(s.plaintextMatched).toBe(100);
      expect(s.tamperRejected).toBe(100);
      expect(s.tamperAccepted).toBe(0);
      expect(s.errors).toBe(0);
      expect(s.firstError).toBeUndefined();
    }

    expect(progress).toHaveLength(METHODS.length * RUNS_PER_METHOD);
    expect(progress[0]).toEqual({ method: "ML-KEM-512", completed: 1, total: 100 });
    expect(progress[progress.length - 1]).toEqual({ method: "X25519", completed: 100, total: 100 });
  }, 60_000);

  it("works with an empty message", async () => {
    const summary = await runCorrectnessExperiment("");

    for (const s of summary) {
      expect(s.plaintextMatched).toBe(100);
      expect(s.tamperRejected).toBe(100);
    }
  }, 60_000);

  it("returns only counts, no keys or secrets", async () => {
    const summary = await runCorrectnessExperiment("Hello");

    expect(Object.keys(summary[0]).sort()).toEqual(
      ["errors", "method", "plaintextMatched", "runs", "secretsMatched", "tagsValid", "tamperAccepted", "tamperRejected"].sort(),
    );
  }, 60_000);
});

describe("tamper status comes from the real decrypt() outcome", () => {
  it("reports rejected: false when decrypt accepts the modified tag", async () => {
    vi.mocked(decrypt).mockImplementation(async () => "Hello");

    const { tamper } = await runExchangeWithTamperCheck("X25519", "Hello");

    expect(tamper.attempted).toBe(true);
    expect(tamper.rejected).toBe(false);
    expect(tamper.error).toBeUndefined();
  });

  it("counts every run as tamperAccepted when decrypt accepts anything", async () => {
    vi.mocked(decrypt).mockImplementation(async () => "Hello");

    const summary = await runCorrectnessExperiment("Hello");

    for (const s of summary) {
      expect(s.tamperAccepted).toBe(100);
      expect(s.tamperRejected).toBe(0);
    }
  }, 60_000);

  it("does not count a non-authentication error as a rejection", async () => {
    vi.mocked(decrypt).mockImplementation(async () => {
      throw new Error("something else broke");
    });

    const { tamper } = await runExchangeWithTamperCheck("X25519", "Hello");

    expect(tamper.rejected).toBe(false);
    expect(tamper.error).toBe("something else broke");
  });
});

describe("one failing method does not stop the others", () => {
  it("records ML-KEM-512 errors while ML-KEM-768 and X25519 still complete", async () => {
    const actual = await vi.importActual<typeof import("./channel/channel")>("./channel/channel");
    let calls = 0;

    vi.mocked(decrypt).mockImplementation(async (key, sealed) => {
      calls += 1;
      if (calls <= 300) throw new Error("boom");
      return actual.decrypt(key, sealed);
    });

    const [first, second, third] = await runCorrectnessExperiment("Hello");

    expect(first.method).toBe("ML-KEM-512");
    expect(first.runs).toBe(100);
    expect(first.errors).toBe(100);
    expect(first.firstError).toBe("boom");

    for (const s of [second, third]) {
      expect(s.errors).toBe(0);
      expect(s.tagsValid).toBe(100);
      expect(s.tamperRejected).toBe(100);
    }
  }, 60_000);
});