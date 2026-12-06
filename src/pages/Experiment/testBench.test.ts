import { describe, expect, it } from "vitest";
import { runExchange } from "../../crypto/exchange";
import { METHODS } from "../../shared/constants";
import { NO_EVE, runEveAttack, type EveSetup } from "./eveAttack";
import {
  attackShort,
  correctnessAnswer,
  correctnessShort,
  limitationsAnswer,
  limitationsShort,
  listNames,
  overheadAnswer,
  performanceAnswer,
  performanceShort,
  securityAnswer,
  securityShort,
  testUsesEve,
} from "./testBench";

const MESSAGE = "Hello Alice!";
const results = await Promise.all(METHODS.map((m) => runExchange(m, MESSAGE)));
const setup = (change: Partial<EveSetup>): EveSetup => ({ ...NO_EVE, ...change });

describe("answers from a real exchange", () => {
  it("correctness: all three deliver the message", () => {
    expect(correctnessShort(results)).toBe("3 / 3 delivered");
    expect(correctnessAnswer(results, [], MESSAGE)).toBe("Yes. All 3 delivered “Hello Alice!” exactly.");
    expect(correctnessAnswer(results, [], "")).toBe("Yes. All 3 delivered the empty message exactly.");
    expect(correctnessAnswer(results.slice(0, 2), ["X25519"], MESSAGE)).toBe(
      "ML-KEM-512 and ML-KEM-768 delivered the message; X25519 did not.",
    );
  });

  it("overhead: ML-KEM-768 bytes vs X25519 bytes, from totalBytes", () => {
    const kem = results[1].totalBytes;
    const classic = results[2].totalBytes;
    expect(overheadAnswer(results)).toBe(
      `ML-KEM-768 sends ${Math.round(kem / classic)}× more bytes: ${kem.toLocaleString("en-US")} B vs ${classic} B.`,
    );
  });

  it("performance: compares the two totals and needs both", () => {
    const t = (totalUs: number) => ({ timings: {}, totalUs });
    expect(performanceAnswer({ "ML-KEM-768": t(4080), X25519: t(5980) })).toBe(
      "ML-KEM-768 is faster than X25519: 4.08 ms vs 5.98 ms.",
    );
    expect(performanceAnswer({ "ML-KEM-768": t(1750), X25519: t(1050) })).toBe(
      "X25519 is faster than ML-KEM-768: 1.05 ms vs 1.75 ms.",
    );
    expect(performanceShort({ "ML-KEM-768": t(4080), X25519: t(5980) })).toBe("0.68× of X25519");
    expect(performanceAnswer({ X25519: t(1050) })).toBeNull();
  });
});

describe("answers from Role 3's real attacks", () => {
  it("eavesdropping: nothing is readable today; only X25519 with a quantum computer", async () => {
    const s = setup({ mode: "listen" });
    const eve = (await runEveAttack(s, MESSAGE))!;
    expect(securityShort(eve, s)).toBe("X25519 broken");
    expect(attackShort(eve, s)).toBe("X25519 broken");
    expect(securityAnswer(eve, s)).toBe(
      "Today, no one can. With a quantum computer, Eve reads X25519, but not ML-KEM-512 and ML-KEM-768.",
    );
  });

  it("tampering: every target is caught by every method", async () => {
    for (const target of ["ciphertext", "tag", "nonce", "kx"] as const) {
      const s = setup({ mode: "tamper", target });
      const eve = (await runEveAttack(s, MESSAGE))!;
      expect(securityShort(eve, s)).toBe("3 / 3 caught");
      expect(securityAnswer(eve, s)).toMatch(/^No\. Eve changed the .+, and every method caught it\.$/);
    }
  });

  it("man-in-the-middle: fooled without a signature, blocked with one", async () => {
    const open = (await runEveAttack(setup({ mode: "mitm", signed: false }), MESSAGE))!;
    expect(limitationsShort(open)).toBe("Fooled 3 / 3");
    expect(attackShort(open, setup({ mode: "mitm", signed: false }))).toBe("Fooled 3 / 3");
    expect(limitationsAnswer(open)).toBe("Yes. All three accept Eve's key, so she reads everything.");
    const signed = (await runEveAttack(setup({ mode: "mitm", signed: true }), MESSAGE))!;
    expect(limitationsShort(signed)).toBe("Blocked");
    expect(limitationsAnswer(signed)).toBe("No. With an ML-DSA signature on Alice's key, all three reject Eve's key.");
  });

  it("replay: accepted without a sequence number, blocked with one", async () => {
    const open = (await runEveAttack(setup({ mode: "replay", sequence: false }), MESSAGE))!;
    expect(limitationsShort(open)).toBe("Accepted 3 / 3");
    const guarded = (await runEveAttack(setup({ mode: "replay", sequence: true }), MESSAGE))!;
    expect(limitationsShort(guarded)).toBe("Blocked");
    expect(limitationsAnswer(guarded)).toBe("No. With a sequence number, all three reject the old copy.");
  });

  it("runs nothing when Eve is off", async () => {
    expect(await runEveAttack(NO_EVE, MESSAGE)).toBeNull();
  });
});

describe("which tests need Eve", () => {
  it("Attack Simulation needs any Eve mode; Limitations needs MITM or Replay", () => {
    expect(testUsesEve(0, NO_EVE)).toBe(true);
    expect(testUsesEve(3, NO_EVE)).toBe(false);
    for (const mode of ["listen", "tamper", "mitm", "replay"] as const) expect(testUsesEve(3, setup({ mode }))).toBe(true);
    expect(testUsesEve(4, setup({ mode: "tamper" }))).toBe(false);
    expect(testUsesEve(4, setup({ mode: "replay" }))).toBe(true);
  });

  it("lists names in plain English", () => {
    expect(listNames(["A"])).toBe("A");
    expect(listNames(["A", "B", "C"])).toBe("A, B and C");
  });
});
