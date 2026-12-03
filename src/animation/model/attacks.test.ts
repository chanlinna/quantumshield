import { describe, expect, it } from "vitest";
import type { MethodName } from "../../shared/types";
import { makeFakeResult } from "../fixtures/fakeResults";
import { LAST_STEP, STEPS, sceneFor, type Scene } from "./phases";
import { addEve, attackEvidence, attackLabel, runAttack, type Attack } from "./attacks";

const MSG = "Hello Alice!";
const METHODS: MethodName[] = ["ML-KEM-768", "X25519"];

/** All 6 steps for one method under a real attack run. */
async function scenes(method: MethodName, attack: Attack): Promise<Scene[]> {
  const r = makeFakeResult(method, MSG);
  const outcome = await runAttack(method, attack, MSG);
  return STEPS.map((_, i) => sceneFor(r, i, MSG, addEve(r, attack, outcome, MSG)));
}

describe("eavesdropping", () => {
  it.each(METHODS)("%s: Eve copies every packet, up to the whole run", async (m) => {
    const s = await scenes(m, { kind: "eavesdropping" });
    expect(s.every((x) => x.eve)).toBe(true);
    expect(s[LAST_STEP].eveCopied).toBe(makeFakeResult(m, MSG).totalBytes);
    s.forEach((x) => x.packets.forEach((p) => expect(p.fx).toBe("copy")));
  });

  it("Eve can't open ML-KEM; X25519 is kept for a quantum computer", async () => {
    expect((await scenes("ML-KEM-768", { kind: "eavesdropping" }))[LAST_STEP].eveBubble?.ok).toBe(true);
    expect((await scenes("X25519", { kind: "eavesdropping" }))[LAST_STEP].eveBubble?.ok).toBe(false);
  });
});

describe("tampering", () => {
  it.each(["ciphertext", "tag", "iv"] as const)("%s: the message packet is hit and Alice rejects it", async (target) => {
    for (const m of METHODS) {
      const s = await scenes(m, { kind: "tampering", target });
      expect(s[LAST_STEP].packets[0].fx).toBe("hit");
      expect(s[LAST_STEP].aliceBubble).toMatchObject({ ok: true });
      expect(s[LAST_STEP].aliceBubble?.text).toMatch(/^✗ Rejected/);
    }
  });

  it("key exchange value: ML-KEM's locked secret is hit and Alice ends with a different secret", async () => {
    const s = await scenes("ML-KEM-768", { kind: "tampering", target: "key-exchange" });
    expect(s[3].packets[0]).toMatchObject({ item: "lock", fx: "hit" });
    expect(s[4].alice.find((h) => h.item === "sec")?.extra).toBe("≠ Bob's");
    expect(s[LAST_STEP].aliceBubble?.text).toMatch(/secrets don't match/);
  });

  it("key exchange value: X25519's public key from Bob is hit", async () => {
    const s = await scenes("X25519", { kind: "tampering", target: "key-exchange" });
    expect(s[1].packets[0]).toMatchObject({ item: "pub", dir: "right", fx: "hit" });
    expect(s[2].alice.find((h) => h.item === "sec")?.extra).toBe("≠ Bob's");
  });

  it("picks the run for the chosen target", async () => {
    const kx = await runAttack("ML-KEM-768", { kind: "tampering", target: "key-exchange" }, MSG);
    const iv = await runAttack("ML-KEM-768", { kind: "tampering", target: "iv" }, MSG);
    expect(kx?.steps[0].move?.packet.kind).toBe("ciphertext");
    expect(iv?.summary).toMatch(/IV/);
  });
});

describe("man-in-the-middle", () => {
  it.each(METHODS)("%s, no defence: Eve swaps every packet and Alice reads it unaware", async (m) => {
    const s = await scenes(m, { kind: "mitm", defended: false });
    s.forEach((x) => x.packets.forEach((p) => expect(p.fx).toBe("mitm")));
    expect(s[LAST_STEP].aliceBubble).toEqual({ text: `Reads “${MSG}”, unaware`, ok: false });
  });

  it.each(METHODS)("%s, ML-DSA: Bob rejects the fake key and nothing else happens", async (m) => {
    const s = await scenes(m, { kind: "mitm", defended: true });
    const signed = s[1].packets.find((p) => p.dir === "left")!;
    expect(signed).toMatchObject({ label: "public key + signature", drop: true });
    expect(signed.bytes).toBe(makeFakeResult(m, MSG).transmitted[0].bytes + 3309);
    expect(s[1].bobBubble?.ok).toBe(true);
    s.slice(2).forEach((x) => {
      expect(x.packets).toEqual([]);
      expect(x.quiet).toBe(true);
      expect(x.aliceBubble).toBeUndefined();
    });
  });
});

describe("replay", () => {
  it.each(METHODS)("%s, no defence: Eve's copy arrives and Alice reads it twice", async (m) => {
    const s = (await scenes(m, { kind: "replay", defended: false }))[LAST_STEP];
    expect(s.packets.map((p) => p.fx)).toEqual(["copy", "replay"]);
    expect(s.packets[1].drop).toBe(false);
    expect(s.aliceBubble?.text).toMatch(/twice ✗/);
  });

  it.each(METHODS)("%s, sequence number: the copy is rejected", async (m) => {
    const s = (await scenes(m, { kind: "replay", defended: true }))[LAST_STEP];
    expect(s.packets[0].label).toBe("message #0");
    expect(s.packets[1]).toMatchObject({ fx: "replay", drop: true });
    expect(s.aliceBubble?.text).toMatch(/once ✓/);
  });

  it("Eve's replayed copy is not counted as copied", async () => {
    const s = await scenes("X25519", { kind: "replay", defended: false });
    expect(s[LAST_STEP].eveCopied).toBe(makeFakeResult("X25519", MSG).totalBytes);
  });
});

describe("labels and evidence", () => {
  it("names the attack and its option", () => {
    expect(attackLabel()).toBe("No attack");
    expect(attackLabel({ kind: "tampering", target: "iv" })).toBe("Tampering · nonce");
    expect(attackLabel({ kind: "mitm", defended: true })).toMatch(/ML-DSA signature on/);
    expect(attackLabel({ kind: "replay", defended: false })).toMatch(/no defence/);
  });

  it("shows what Eve changed and Alice's tag check from the real run", async () => {
    const outcome = await runAttack("ML-KEM-512", { kind: "tampering", target: "ciphertext" }, MSG);
    const labels = attackEvidence(outcome!).map((e) => e.label);
    expect(labels.some((l) => l.startsWith("Byte "))).toBe(true);
    expect(labels).toContain("AES-GCM tag check");
  });
});
