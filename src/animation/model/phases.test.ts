import { describe, expect, it } from "vitest";
import { runExchange } from "../../crypto/exchange";
import { EXPECTED_SIZES } from "../../shared/constants";
import type { MethodResult } from "../../shared/types";
import { makeFakeResult } from "../fixtures/fakeResults";
import {
  LAST_STEP,
  STEPS,
  STEP_COUNT,
  delivered,
  hexPreview,
  packetWidth,
  rawValue,
  sceneFor,
  shortMessage,
  wireKind,
  type Scene,
} from "./phases";

const MSG = "Transfer approved: 2,500 USD"; // 28 bytes → 12 + 28 + 16 = 56 B sealed
const SEALED = 12 + 28 + 16;
const all = (r: MethodResult): Scene[] => STEPS.map((_, i) => sceneFor(r, i, MSG));
const items = (s: Scene, side: "bob" | "alice") => s[side].map((h) => h.item);

describe("steps", () => {
  it("has the 6 steps from the design, in order", () => {
    expect(STEP_COUNT).toBe(6);
    expect(STEPS).toEqual(["Make keys", "Share public key", "Create secret", "Send locked secret", "Same secret", "Send message"]);
  });
});

describe("wireKind recognises the labels runExchange writes", () => {
  it.each([
    ["Alice public key", "publicKey"],
    ["Bob public key", "publicKey"],
    ["ML-KEM ciphertext", "ciphertext"],
    ["AES-GCM IV", "message"],
    ["AES-GCM ciphertext + tag", "message"],
    ["something else", null],
  ])("%s → %s", (label, kind) => {
    expect(wireKind(label)).toBe(kind);
  });
});

describe("ML-KEM lane", () => {
  const s = all(makeFakeResult("ML-KEM-768", MSG));

  it("sends the public key left, the locked secret right, then the message right", () => {
    expect(s.map((x) => x.packets.map((p) => `${p.item}:${p.dir}:${p.bytes}`))).toEqual([
      [],
      ["pub:left:1184"],
      [],
      ["lock:right:1088"],
      [],
      [`mail:right:${SEALED}`],
    ]);
  });

  it("only Alice makes keys; Bob gets the secret at step 3, Alice at step 5", () => {
    expect(items(s[0], "alice")).toEqual(["priv", "pub"]);
    expect(items(s[0], "bob")).toEqual([]);
    expect(items(s[2], "bob")).toEqual(["pub", "sec", "lock"]);
    expect(items(s[3], "alice")).not.toContain("sec");
    expect(items(s[4], "alice")).toContain("sec");
  });

  it("the private key never travels", () => {
    s.forEach((x) => x.packets.forEach((p) => expect(p.item).not.toBe("priv")));
    s.forEach((x) => expect(items(x, "alice")[0]).toBe("priv"));
  });

  it("the received public key pops in after the packet lands", () => {
    expect(s[1].bob[0]).toMatchObject({ item: "pub", isNew: "received", extra: "from Alice" });
  });
});

describe("X25519 lane", () => {
  const s = all(makeFakeResult("X25519", MSG));

  it("both sides swap 32 B keys and nothing is sent at steps 4 and 5", () => {
    expect(s[1].packets.map((p) => `${p.dir}:${p.bytes}`)).toEqual(["right:32", "left:32"]);
    expect(s[3].packets).toEqual([]);
    expect(s[4].packets).toEqual([]);
    expect(s[3].quiet && s[4].quiet).toBe(true);
  });

  it("both sides hold the same secret from step 3", () => {
    expect(items(s[2], "bob")).toContain("sec");
    expect(items(s[2], "alice")).toContain("sec");
    expect(items(s[1], "bob")).not.toContain("sec");
  });
});

describe("Eve listens", () => {
  it("copies every packet: the running total ends at the whole run's bytes", () => {
    (["ML-KEM-512", "ML-KEM-768", "X25519"] as const).forEach((m) => {
      const r = makeFakeResult(m, MSG);
      expect(sceneFor(r, LAST_STEP, MSG).eveCopied).toBe(r.totalBytes);
      expect(sceneFor(r, 0, MSG).eveCopied).toBe(0);
    });
  });

  it("can't open ML-KEM; X25519 is kept for a future quantum computer", () => {
    expect(sceneFor(makeFakeResult("ML-KEM-512", MSG), LAST_STEP, MSG).eveBubble?.ok).toBe(true);
    expect(sceneFor(makeFakeResult("X25519", MSG), LAST_STEP, MSG).eveBubble?.ok).toBe(false);
  });
});

describe("Alice's result comes from the run", () => {
  it("reads the message when it was delivered", () => {
    expect(sceneFor(makeFakeResult("X25519", MSG), LAST_STEP, MSG).aliceBubble).toEqual({ text: `Reads “${shortMessage(MSG)}” ✓`, ok: true });
  });

  it("rejects it when the tag check failed", () => {
    const r = makeFakeResult("ML-KEM-768", MSG);
    r.correct.tagValid = false;
    expect(delivered(r)).toBe(false);
    expect(sceneFor(r, LAST_STEP, MSG).aliceBubble?.ok).toBe(false);
  });

  it("marks Alice's secret when the secrets differ", () => {
    const r = makeFakeResult("ML-KEM-768", MSG);
    r.correct.secretsMatch = false;
    expect(sceneFor(r, 4, MSG).alice.find((h) => h.item === "sec")?.extra).toBe("≠ Bob's");
    expect(sceneFor(r, 3, MSG).alice.find((h) => h.item === "sec")).toBeUndefined();
  });

  it("a changed result changes the lane (nothing is hard-coded)", () => {
    const r = makeFakeResult("ML-KEM-768", MSG);
    r.transmitted[0].bytes = 999;
    expect(sceneFor(r, 1, MSG).packets[0].bytes).toBe(999);
  });
});

describe("works with the real runExchange output", () => {
  it.each(["ML-KEM-512", "ML-KEM-768", "X25519"] as const)("%s: sizes and raw bytes are real", async (method) => {
    const real = await runExchange(method, MSG);
    const size = EXPECTED_SIZES[method];
    const kem = method !== "X25519";

    expect(sceneFor(real, 1, MSG).packets.reduce((a, p) => a + p.bytes, 0)).toBe(kem ? size.pk : size.pk * 2);
    if (kem) expect(sceneFor(real, 3, MSG).packets[0].bytes).toBe(size.ct);
    expect(sceneFor(real, LAST_STEP, MSG).packets[0].bytes).toBe(SEALED);

    const pub = rawValue(real, "pub", MSG);
    expect(pub.parts.map((p) => p.who)).toEqual(kem ? ["Alice"] : ["Bob", "Alice"]);
    expect(pub.bytes).toBe(kem ? size.pk : size.pk * 2);
    expect(rawValue(real, "mail", MSG).bytes).toBe(SEALED);
    if (kem) expect(rawValue(real, "lock", MSG).parts[0].hex).toHaveLength(size.ct! * 2);
  });
});

describe("raw values", () => {
  const r = makeFakeResult("ML-KEM-768", MSG);

  it("never shows bytes for the private key or the shared secret (they are not sent)", () => {
    expect(rawValue(r, "priv", MSG)).toMatchObject({ bytes: 2400, parts: [] });
    expect(rawValue(r, "sec", MSG)).toMatchObject({ bytes: 32, parts: [] });
  });

  it("previews long values as first 12 … last 4 bytes", () => {
    const hex = Array.from({ length: 40 }, (_, i) => i.toString(16).padStart(2, "0")).join("");
    expect(hexPreview(hex)).toEqual({ head: "00 01 02 03 04 05 06 07 08 09 0a 0b", skipped: 24, tail: "24 25 26 27" });
    expect(hexPreview("a1b2")).toEqual({ head: "a1 b2", skipped: 0, tail: "" });
  });
});

describe("helpers", () => {
  it("packets grow with their size", () => {
    expect(packetWidth(0)).toBe(150);
    expect(packetWidth(1184)).toBe(260);
    expect(packetWidth(32)).toBeLessThan(packetWidth(800));
  });

  it("cuts long messages for the bubbles", () => {
    expect(shortMessage("Hello Alice!")).toBe("Hello Alice!");
    expect(shortMessage(MSG)).toHaveLength(22);
  });
});
