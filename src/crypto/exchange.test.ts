import { describe, it, expect } from "vitest";
import { runExchange, runExchangeWithTamperCheck } from "./exchange";
import { EXPECTED_SIZES, METHODS } from "../shared/constants";

const messages = [
  { name: "empty", text: "" },
  { name: "ASCII", text: "Hello from Bob to Alice!" },
  { name: "Unicode", text: "Hello" },
];

function holdsBinaryOrKey(value: unknown): boolean {
  if (value instanceof Uint8Array || value instanceof ArrayBuffer) return true;
  if (typeof CryptoKey !== "undefined" && value instanceof CryptoKey) return true;
  if (value && typeof value === "object") {
    return Object.values(value).some(holdsBinaryOrKey);
  }
  return false;
}

describe.each(METHODS)("runExchange: %s", (method) => {
  it.each(messages)("round-trips an $name message", async ({ text }) => {
    const result = await runExchange(method, text);

    expect(result.method).toBe(method);
    expect(result.correct).toEqual({
      secretsMatch: true,
      tagValid: true,
      plaintextMatches: true,
    });
    expect(result.decryptedMessage).toBe(text);
  });

  it("sends from Bob to Alice with real sizes", async () => {
    const message = "Hello";
    const result = await runExchange(method, message);
    const byLabel = (label: string) =>
      result.transmitted.find((item) => item.label === label);

    expect(byLabel("Alice public key")?.from).toBe("Alice");
    expect(byLabel("Alice public key")?.bytes).toBe(EXPECTED_SIZES[method].pk);

    if (method === "X25519") {
      expect(byLabel("Bob public key")?.from).toBe("Bob");
      expect(byLabel("Bob public key")?.bytes).toBe(32);
    } else {
      expect(byLabel("ML-KEM ciphertext")?.from).toBe("Bob");
      expect(byLabel("ML-KEM ciphertext")?.bytes).toBe(EXPECTED_SIZES[method].ct);
    }

    expect(byLabel("AES-GCM IV")?.from).toBe("Bob");
    expect(byLabel("AES-GCM IV")?.bytes).toBe(12);
    expect(byLabel("AES-GCM ciphertext + tag")?.from).toBe("Bob");
    expect(byLabel("AES-GCM ciphertext + tag")?.bytes).toBe(message.length + 16);

    expect(result.totalBytes).toBe(
      result.transmitted.reduce((total, item) => total + item.bytes, 0),
    );
  });

  it("reports timings as not measured", async () => {
    const result = await runExchange(method, "Hello");

    expect(result.timings).toEqual({});
    expect(result.totalUs).toBe(0);
  });

  it("returns no keys or secrets", async () => {
    const result = await runExchange(method, "Hello");

    expect(holdsBinaryOrKey(result)).toBe(false);
    expect(Object.keys(result).sort()).toEqual(
      [
        "correct",
        "decryptedMessage",
        "method",
        "timings",
        "totalBytes",
        "totalUs",
        "transmitted",
      ].sort(),
    );
    expect(result.transmitted.every((item) => typeof item.hex === "string")).toBe(true);
  });

  it("succeeds on repeated runs", async () => {
    for (let i = 0; i < 5; i++) {
      const result = await runExchange(method, "repeat");
      expect(result.correct.secretsMatch).toBe(true);
      expect(result.correct.tagValid).toBe(true);
      expect(result.correct.plaintextMatches).toBe(true);
    }
  });
});

describe.each(METHODS)("runExchangeWithTamperCheck: %s", (method) => {
  it.each(messages)("rejects a tampered tag for an $name message", async ({ text }) => {
    const { result, tamper } = await runExchangeWithTamperCheck(method, text);

    expect(result.correct.tagValid).toBe(true);
    expect(result.correct.plaintextMatches).toBe(true);
    expect(tamper).toEqual({
      attempted: true,
      rejected: true,
      originalStillDecrypts: true,
    });
  });

  it("returns no keys or secrets", async () => {
    const outcome = await runExchangeWithTamperCheck(method, "Hello");

    expect(holdsBinaryOrKey(outcome)).toBe(false);
    expect(Object.keys(outcome).sort()).toEqual(["result", "tamper"]);
  });
});