import { describe, expect, it } from "vitest";
import { METHODS } from "../shared/constants";
import { runBreakAttempt } from "./eavesdropping/breakAttempt";
import { runMitm } from "./mitm/mitm";
import { runReplay } from "./replay/replay";
import { runTamper } from "./tampering/tamper";
import type { AttackOutcome } from "./types";

const MESSAGE = "Meet me at 9";
const moves = (o: AttackOutcome) => o.steps.flatMap((s) => (s.move ? [s.move] : []));
const evidence = (o: AttackOutcome) => o.steps.flatMap((s) => s.evidence ?? []);

describe.each(METHODS)("attack traces carry real data: %s", (method) => {
  it("every packet has its real bytes (hex length matches the byte count)", async () => {
    const all = [
      await runMitm(method, false, MESSAGE),
      await runMitm(method, true, MESSAGE),
      ...(await runTamper(method, MESSAGE)),
      ...(await runReplay(method, MESSAGE)),
      await runBreakAttempt(method, "quantum", MESSAGE),
    ];
    for (const outcome of all) {
      expect(moves(outcome).length).toBeGreaterThan(0);
      for (const m of moves(outcome)) {
        expect(m.packet.bytes).toBeGreaterThan(0);
        expect(m.packet.hex).toHaveLength(m.packet.bytes * 2);
      }
    }
  });

  it("MITM: Eve's swapped key really differs, and she really reads the message", async () => {
    const o = await runMitm(method, false, MESSAGE);
    const [alice, , swapped] = o.steps.map((s) => s.move?.packet);
    expect(swapped?.hex).not.toBe(alice?.hex);
    expect(evidence(o).some((e) => e.value === `"${MESSAGE}"`)).toBe(true);
    expect(o.attackSucceeded).toBe(true);
  });

  it("MITM with ML-DSA: the signature check is the last step and it fails", async () => {
    const o = await runMitm(method, true, MESSAGE);
    expect(o.steps[o.steps.length - 1].actor).toBe("Bob");
    expect(evidence(o).some((e) => /no, so Bob stops/.test(e.value))).toBe(true);
    expect(o.steps.some((s) => s.move?.packet.kind === "signature")).toBe(true);
    expect(o.attackSucceeded).toBe(false);
  });

  it("tampering: the packet Alice gets differs from Bob's in exactly one bit, and the real GCM error is shown", async () => {
    for (const o of await runTamper(method, MESSAGE)) {
      const [sent, tampered] = o.steps.map((s) => s.move);
      expect(tampered?.tampered).toBe(true);
      expect(sent?.packet.hex).not.toBe(tampered?.packet.hex);
      expect(evidence(o).some((e) => e.label === "Bits changed" && e.value.startsWith("1 of"))).toBe(true);
      expect(evidence(o).some((e) => e.label === "AES-GCM tag check" && /failed \(\w+\)/.test(e.value))).toBe(true);
    }
  });

  it("replay: the copy is byte for byte the original; only the sequence number stops it", async () => {
    const [baseline, guarded] = await runReplay(method, MESSAGE);
    const [first, , replayed] = baseline.steps.map((s) => s.move?.packet);
    expect(replayed?.hex).toBe(first?.hex);
    expect(baseline.attackSucceeded).toBe(true);
    expect(guarded.attackSucceeded).toBe(false);
    expect(evidence(guarded).some((e) => e.label === "Accepted?" && e.value.startsWith("no"))).toBe(true);
  });
});

describe("break attempt: Eve really decrypts, or really fails", () => {
    it("a quantum attacker recovers the exact message from X25519 packets", async () => {
        const o = await runBreakAttempt("X25519", "quantum", MESSAGE);
        expect(o.attackSucceeded).toBe(true);
        expect(o.recovered).toBe(MESSAGE);
    });

    it.each(["ML-KEM-512", "ML-KEM-768"] as const)("%s stays unreadable even for a quantum attacker", async (method) => {
        const o = await runBreakAttempt(method, "quantum", MESSAGE);
        expect(o.attackSucceeded).toBe(false);
        expect(o.recovered).toBeUndefined();
        expect(evidence(o).some((e) => /failed \(\w+\)/.test(e.value))).toBe(true);
    });

    it.each(METHODS)("%s is unreadable for a classical attacker", async (method) => {
        const o = await runBreakAttempt(method, "classical", MESSAGE);
        expect(o.attackSucceeded).toBe(false);
        expect(o.recovered).toBeUndefined();
    });

    it("does not leak the message into what Eve copied", async () => {
        const o = await runBreakAttempt("X25519", "quantum", MESSAGE);
        const plain = Array.from(new TextEncoder().encode(MESSAGE), (b) => b.toString(16).padStart(2, "0")).join("");
        for (const m of moves(o)) expect(m.packet.hex).not.toContain(plain);
    });
});
