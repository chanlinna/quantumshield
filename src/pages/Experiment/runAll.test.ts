import { describe, expect, it, vi } from "vitest";
import { METHODS } from "../../shared/constants";
import type { MethodName } from "../../shared/types";
import { runExchange } from "../../crypto/exchange";
import { runAll, type MethodState } from "./runAll";

vi.mock("../../crypto/exchange", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../crypto/exchange")>();
  return { ...actual, runExchange: vi.fn(actual.runExchange) };
});

function collectUpdates() {
  const last = new Map<MethodName, MethodState>();
  const all: [MethodName, MethodState][] = [];
  return {
    last,
    all,
    onUpdate: (method: MethodName, state: MethodState) => {
      last.set(method, state);
      all.push([method, state]);
    },
  };
}

describe("runAll (the Send function)", () => {
  it("runs all three methods and returns their results in order", async () => {
    const updates = collectUpdates();

    const results = await runAll("Hello Alice!", updates.onUpdate);

    expect(results.map((r) => r.method)).toEqual([...METHODS]);
    for (const method of METHODS) {
      expect(updates.last.get(method)?.status).toBe("done");
      expect(updates.last.get(method)?.result?.decryptedMessage).toBe("Hello Alice!");
    }
  });

  it("marks each method running before it finishes", async () => {
    const updates = collectUpdates();

    await runAll("Hi", updates.onUpdate);

    for (const method of METHODS) {
      const statuses = updates.all.filter(([m]) => m === method).map(([, s]) => s.status);
      expect(statuses).toEqual(["running", "done"]);
    }
  });

  it("accepts an empty message for all three methods", async () => {
    const updates = collectUpdates();

    const results = await runAll("", updates.onUpdate);

    expect(results).toHaveLength(3);
    for (const result of results) {
      expect(result.correct).toEqual({ secretsMatch: true, tagValid: true, plaintextMatches: true });
      expect(result.decryptedMessage).toBe("");
    }
  });

  it("a failing ML-KEM-512 does not stop ML-KEM-768 or X25519", async () => {
    const actual = await vi.importActual<typeof import("../../crypto/exchange")>("../../crypto/exchange");
    vi.mocked(runExchange).mockImplementation(async (method, message) => {
      if (method === "ML-KEM-512") throw new Error("ML-KEM-512 exploded");
      return actual.runExchange(method, message);
    });
    const updates = collectUpdates();

    const results = await runAll("Hello", updates.onUpdate);

    expect(updates.last.get("ML-KEM-512")).toEqual({ status: "error", error: "ML-KEM-512 exploded" });
    expect(updates.last.get("ML-KEM-768")?.status).toBe("done");
    expect(updates.last.get("X25519")?.status).toBe("done");
    expect(results.map((r) => r.method)).toEqual(["ML-KEM-768", "X25519"]);

    vi.mocked(runExchange).mockReset();
  });

  it("returns no results when every method fails", async () => {
    vi.mocked(runExchange).mockImplementation(async () => {
      throw new Error("nope");
    });
    const updates = collectUpdates();

    const results = await runAll("Hello", updates.onUpdate);

    expect(results).toEqual([]);
    for (const method of METHODS) expect(updates.last.get(method)?.status).toBe("error");

    vi.mocked(runExchange).mockReset();
  });
});